/**
 * Utilitário de compressão de imagens no navegador utilizando HTML5 Canvas.
 * Permite que fotos de alta resolução (ex: 8MB a 20MB tiradas em celulares)
 * sejam redimensionadas e comprimidas antes do upload, respeitando o limite
 * de 2MB e evitando o erro 413 Payload Too Large da Vercel.
 */

export async function compressImageToFitLimit(
  file: File,
  maxSizeBytes = 2 * 1024 * 1024, // 2MB
  maxDimension = 1200
): Promise<File> {
  // Se o arquivo for SVG ou não for imagem padrão rasterizada, retorna direto
  if (!file.type.startsWith('image/') || file.type === 'image/svg+xml') {
    return file;
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = (readerEvent) => {
      const img = new Image();

      img.onload = () => {
        let width = img.width;
        let height = img.height;

        // Se o arquivo já é menor que 1.8MB e a dimensão já é razoável, mantém
        if (file.size <= maxSizeBytes && width <= maxDimension && height <= maxDimension) {
          resolve(file);
          return;
        }

        // Redimensiona proporcionalmente para não exceder maxDimension
        if (width > maxDimension || height > maxDimension) {
          if (width > height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(file);
          return;
        }

        // Fundo escuro harmonizado com o tema caso a imagem tenha transparência ao converter para JPEG
        ctx.fillStyle = '#151619';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        let quality = 0.85;

        function tryCompress() {
          canvas.toBlob(
            (blob) => {
              if (!blob) {
                resolve(file);
                return;
              }

              // Se coube no limite ou se a qualidade já chegou ao piso mínimo
              if (blob.size <= maxSizeBytes || quality <= 0.3) {
                const baseName = file.name.replace(/\.[^/.]+$/, '');
                const compressedFile = new File([blob], `${baseName}.jpg`, {
                  type: 'image/jpeg',
                  lastModified: Date.now(),
                });
                resolve(compressedFile);
              } else {
                quality -= 0.15;
                tryCompress();
              }
            },
            'image/jpeg',
            quality
          );
        }

        tryCompress();
      };

      img.onerror = () => {
        reject(new Error('Não foi possível processar o arquivo de imagem selecionado.'));
      };

      img.src = readerEvent.target?.result as string;
    };

    reader.onerror = () => {
      reject(new Error('Erro ao ler o arquivo de imagem.'));
    };

    reader.readAsDataURL(file);
  });
}
