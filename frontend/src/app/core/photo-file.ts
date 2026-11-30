/**
 * Gets a photo ready for upload. Photographers send what the camera gave them: 25–30 MB files,
 * 6000–9500px on the long side (Beka, 2026-11-30: most businesses' photos were refused by the
 * API's 8 MB limit, and he was running them through an online compressor by hand). The site
 * never shows a photo wider than a screen, so a large one is drawn smaller here, in the browser,
 * before it is sent: 2560px on the long side, JPEG at 0.92. A photo that already fits goes up
 * untouched, byte for byte.
 *
 * Used by the business's photos, the couple's invitation photos and the admin's article images.
 * (A floor plan has its own rules: `floor-plan-file.ts`.)
 */

/** Longest side of a stored photo: more than the lightbox shows on any common screen. */
export const PHOTO_MAX_SIDE = 2560;

/** The API's limit for a stored image. */
export const PHOTO_MAX_BYTES = 8 * 1024 * 1024;

/** A file this big is not a photo from a camera (a 100-megapixel JPEG is about 60 MB). */
const SOURCE_MAX_BYTES = 80 * 1024 * 1024;

/** The largest canvas a phone's browser draws (iOS Safari: 16.7 million pixels). */
const CANVAS_MAX_AREA = 16_000_000;

// Cloudinary re-encodes what it stores (q_auto), so this copy is kept close to the camera file.
const JPEG_QUALITY = 0.92;

export type PhotoErrorCode = 'type' | 'tooBig';

export class PhotoError extends Error {
  constructor(readonly code: PhotoErrorCode) {
    super(`photo: ${code}`);
  }
}

/** The key of the message for a failed upload: ours for a refused file, `fallback` for the rest. */
export function photoErrorKey(err: unknown, fallback: string): string {
  if (!(err instanceof PhotoError)) return fallback;
  return err.code === 'tooBig' ? 'photoFile.tooBig' : 'photoFile.type';
}

/** The file to upload: the same one, or a smaller JPEG of it. */
export async function preparePhoto(file: File): Promise<File> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new PhotoError('type');
  if (file.size > SOURCE_MAX_BYTES) throw new PhotoError('tooBig');

  let bitmap: ImageBitmap;
  try {
    // No options: every current browser turns the photo the way its EXIF says by default, and an
    // older one throws on an option value it does not know.
    bitmap = await createImageBitmap(file);
  } catch {
    // This browser cannot open it (or it is not an image at all). A small file goes to the API,
    // which decides by the file's first bytes; a large one could only be refused there.
    if (file.size <= PHOTO_MAX_BYTES) return file;
    throw new PhotoError('tooBig');
  }

  try {
    const [width, height] = fitWithin(bitmap.width, bitmap.height, PHOTO_MAX_SIDE);
    const fits = width === bitmap.width && height === bitmap.height;
    if (fits && file.size <= PHOTO_MAX_BYTES) return file;

    const canvas = drawSmaller(bitmap, width, height);
    let blob = await encode(canvas, JPEG_QUALITY);
    if (blob.size > PHOTO_MAX_BYTES) blob = await encode(canvas, 0.8); // never seen at this size
    if (blob.size > PHOTO_MAX_BYTES) throw new PhotoError('tooBig');
    return new File([blob], file.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' });
  } finally {
    bitmap.close();
  }
}

/** The size that fits `max` on the longer side, keeping the proportions; never larger than the photo. */
export function fitWithin(width: number, height: number, max: number): [number, number] {
  const scale = Math.min(1, max / Math.max(width, height));
  return [Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale))];
}

/**
 * The sizes to draw one after another on the way down to the target. Halving keeps fine detail
 * clean (one big jump skips pixels in browsers that only blend neighbours, and a photographer
 * would see it in hair and lace); the first step also brings a very large photo under the
 * largest canvas a phone can draw.
 */
export function downscaleSteps(width: number, height: number, targetWidth: number, targetHeight: number): [number, number][] {
  const steps: [number, number][] = [];
  let w = width;
  let h = height;
  while (w / 2 > targetWidth) {
    const scale = Math.min(0.5, Math.sqrt(CANVAS_MAX_AREA / (w * h)));
    const nextW = Math.floor(w * scale); // floor, so the step stays under the limit
    if (nextW <= targetWidth) break;
    w = nextW;
    h = Math.floor(h * scale);
    steps.push([w, h]);
  }
  steps.push([targetWidth, targetHeight]);
  return steps;
}

function drawSmaller(bitmap: ImageBitmap, targetWidth: number, targetHeight: number): HTMLCanvasElement {
  let source: ImageBitmap | HTMLCanvasElement = bitmap;
  let canvas!: HTMLCanvasElement;
  for (const [w, h] of downscaleSteps(bitmap.width, bitmap.height, targetWidth, targetHeight)) {
    canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new PhotoError('tooBig');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.fillStyle = '#fff'; // a see-through PNG becomes a JPEG: white, not black, behind it
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(source, 0, 0, w, h);
    if (source instanceof HTMLCanvasElement) source.width = source.height = 0; // free the step before
    source = canvas;
  }
  return canvas;
}

function encode(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new PhotoError('tooBig'))), 'image/jpeg', quality),
  );
}
