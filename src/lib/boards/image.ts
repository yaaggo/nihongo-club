/** Limite do tamanho de cada imagem depois de comprimida (data URL), para o quadro continuar leve e sincronizar rápido. */
export const IMAGE_BUDGET = 140_000;
const MAX_SIDE = 1600;
const MIN_SIDE = 480;

export interface CompressedImage { src: string; w: number; h: number }

const load = (file: Blob) => new Promise<HTMLImageElement>((resolve, reject) => {
  const url = URL.createObjectURL(file);
  const image = new Image();
  image.onload = () => { URL.revokeObjectURL(url); resolve(image); };
  image.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Não foi possível abrir a imagem.')); };
  image.src = url;
});

/**
 * Reduz a imagem (lado maior até 1600 px) e a guarda em WebP — ou PNG se tiver transparência —, baixando a qualidade e depois o tamanho
 * até caber no orçamento. Mantém a nitidez o quanto der: só mexe mais quando a foto é pesada.
 */
export async function compressImage(file: Blob): Promise<CompressedImage> {
  if (!file.type.startsWith('image/')) throw new Error('Esse arquivo não é uma imagem.');
  const image = await load(file);
  let side = Math.min(MAX_SIDE, Math.max(image.naturalWidth, image.naturalHeight));
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d')!;
  for (;;) {
    const scale = Math.min(1, side / Math.max(image.naturalWidth, image.naturalHeight));
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.9, 0.8, 0.7, 0.58, 0.46]) {
      const src = canvas.toDataURL('image/webp', quality);
      if (src.length <= IMAGE_BUDGET) return { src, w: canvas.width, h: canvas.height };
    }
    if (side <= MIN_SIDE) { return { src: canvas.toDataURL('image/webp', 0.4), w: canvas.width, h: canvas.height }; }
    side = Math.round(side * 0.8);
  }
}
