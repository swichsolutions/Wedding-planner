/**
 * A photo that opens over the page grows out of the place it was tapped, and goes back into it
 * when closed (2026-12-11; the reel Beka sent calls it "expand the same element").
 *
 * The picture that moves is the opened one. It is drawn where it belongs, and for the length of
 * the flight a transform makes it look as if it were at the other place. Both places must show
 * the whole photo (`object-fit: contain`, or a box of the photo's own shape): then they are the
 * same picture at two sizes, and nothing is cut or stretched on the way.
 *
 * Nothing here asks about "reduce motion". Whoever calls does: the switch in styles/_base.scss
 * does not reach a movement started from script.
 */
export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface FlightTiming {
  duration: number;
  easing: string;
}

/**
 * A CSS time ("420ms", ".42s") in milliseconds; null for anything else. A time read from the
 * styles is never taken by its digits alone: the live build writes the tokens its own way
 * (`420ms` in the source is `.42s` there), and the first release of this flew for 0.42 ms.
 */
export function cssTimeMs(value: string): number | null {
  const m = /^\s*(\d*\.?\d+)(ms|s)\s*$/i.exec(value);
  if (!m) return null;
  const n = parseFloat(m[1]);
  return m[2].toLowerCase() === 'ms' ? n : n * 1000;
}

/** Where a whole photo sits inside a frame that shows it uncropped, in the frame's middle. */
export function shownBox(frame: Box, naturalWidth: number, naturalHeight: number): Box | null {
  if (!(frame.width > 0 && frame.height > 0 && naturalWidth > 0 && naturalHeight > 0)) return null;
  const scale = Math.min(frame.width / naturalWidth, frame.height / naturalHeight);
  const width = naturalWidth * scale;
  const height = naturalHeight * scale;
  return {
    left: frame.left + (frame.width - width) / 2,
    top: frame.top + (frame.height - height) / 2,
    width,
    height,
  };
}

/** The photo an `<img>` is showing, on the screen. Null until the browser has the picture. */
export function photoBox(img: HTMLImageElement): Box | null {
  if (!img.complete) return null;
  return shownBox(img.getBoundingClientRect(), img.naturalWidth, img.naturalHeight);
}

/** Whether any part of the box is on a screen of this size. */
export function onScreen(box: Box, viewWidth: number, viewHeight: number): boolean {
  return box.left < viewWidth && box.left + box.width > 0 && box.top < viewHeight && box.top + box.height > 0;
}

/** The transform that draws something whose own place is `own` over `place` (from its top left corner). */
export function flightTransform(own: Box, place: Box): string {
  const x = place.left - own.left;
  const y = place.top - own.top;
  return `translate(${x}px, ${y}px) scale(${place.width / own.width}, ${place.height / own.height})`;
}

function frames(own: Box, place: Box): [Keyframe, Keyframe] {
  return [
    { transformOrigin: '0 0', transform: flightTransform(own, place) },
    { transformOrigin: '0 0', transform: 'none' },
  ];
}

/** `el`, whose own place is `own`, starts out looking as if it were at `place` and comes home. */
export function flyFrom(el: HTMLElement, own: Box, place: Box, timing: FlightTiming): Animation | null {
  if (typeof el.animate !== 'function') return null;
  return el.animate(frames(own, place), { ...timing, fill: 'backwards' });
}

/** `el` leaves its own place for `place` and stays there (it is about to be taken away). */
export function flyTo(el: HTMLElement, own: Box, place: Box, timing: FlightTiming): Animation | null {
  if (typeof el.animate !== 'function') return null;
  return el.animate(frames(own, place).reverse(), { ...timing, fill: 'forwards' });
}
