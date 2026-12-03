/**
 * Ask Cloudinary for an image at the width it's shown at, in the best format the browser
 * takes (f_auto) — a phone shouldn't download a 4000px original for a card. Other URLs
 * (local dev uploads, /media) pass through unchanged.
 */
export function sizedImage(url: string | null | undefined, width: number): string | null {
  if (!url) return null;
  const marker = '/image/upload/';
  const at = url.indexOf(marker);
  if (!url.includes('res.cloudinary.com') || at === -1) return url;
  const head = url.slice(0, at + marker.length);
  const rest = url.slice(at + marker.length);
  return `${head}f_auto,q_auto,c_limit,w_${width}/${rest}`;
}

/**
 * A small, already blurred copy of a Cloudinary image, for the soft background beside a
 * photo: the phone shows it as it is instead of blurring a large picture with CSS while the
 * photo slides (2026-12-03). Null for other URLs, which keep the CSS blur.
 */
export function blurredImage(url: string | null | undefined): string | null {
  if (!url) return null;
  const marker = '/image/upload/';
  const at = url.indexOf(marker);
  if (!url.includes('res.cloudinary.com') || at === -1) return null;
  const head = url.slice(0, at + marker.length);
  const rest = url.slice(at + marker.length);
  return `${head}f_auto,q_auto,c_limit,w_160,e_blur:800/${rest}`;
}
