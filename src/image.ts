import type { Mark } from './measure';
export type Snapshot = {
  canvas: HTMLCanvasElement;
  pixels: ImageData;
  name: string;
  demo: boolean;
  marks: Mark[];
};
export async function readImage(file: File): Promise<Snapshot> {
  if (!['image/png', 'image/webp', 'image/jpeg'].includes(file.type))
    throw Error('type');
  if (file.size > 25 * 1024 * 1024) throw Error('size');
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const w = img.naturalWidth,
      h = img.naturalHeight;
    if (!w || !h || w * h > 16000000 || Math.max(w, h) > 16384)
      throw Error('size');
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    ctx.drawImage(img, 0, 0);
    return {
      name: file.name || 'Screenshot',
      demo: false,
      canvas,
      pixels: ctx.getImageData(0, 0, w, h),
      marks: [],
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}
