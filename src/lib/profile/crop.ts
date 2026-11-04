export interface CropPosition { x: number; y: number; zoom: number }
export function cropRectangle(width: number, height: number, aspect: number, position: CropPosition) {
  const zoom = Math.max(1, Math.min(3, position.zoom));
  const cropWidth = Math.min(width, height * aspect) / zoom;
  const cropHeight = cropWidth / aspect;
  return { x: (width - cropWidth) * Math.max(0, Math.min(100, position.x)) / 100,
    y: (height - cropHeight) * Math.max(0, Math.min(100, position.y)) / 100, width: cropWidth, height: cropHeight };
}
export async function encodeProfileCrop(image: HTMLImageElement, aspect: number, position: CropPosition, banner: boolean): Promise<File> {
  const crop = cropRectangle(image.naturalWidth, image.naturalHeight, aspect, position);
  let width = Math.min(banner ? 1600 : 512, Math.round(crop.width));
  const maxBytes = (banner ? 400 : 200) * 1024;
  for (let pass = 0; pass < 5; pass++) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, width); canvas.height = Math.max(1, Math.round(width / aspect));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Este navegador não consegue processar imagens.');
    context.drawImage(image, crop.x, crop.y, crop.width, crop.height, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((value) => value ? resolve(value) : reject(new Error('Erro ao comprimir a imagem.')), 'image/webp', pass === 0 ? .87 : .8));
    if (blob.size <= maxBytes) return new File([blob], `profile-${banner ? 'banner' : 'avatar'}.${blob.type === 'image/webp' ? 'webp' : 'png'}`, { type: blob.type });
    width = Math.round(width * .84);
  }
  throw new Error('A imagem ainda está muito grande. Escolha uma imagem menor.');
}
