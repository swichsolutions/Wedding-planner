import { cssTimeMs, flightTransform, onScreen, shownBox } from './photo-flight';

describe('photo-flight', () => {
  const frame = { left: 100, top: 50, width: 800, height: 600 };

  it('reads a time token as the source writes it and as the live build rewrites it', () => {
    expect(cssTimeMs('420ms')).toBe(420);
    expect(cssTimeMs(' .42s')).toBe(420);
    expect(cssTimeMs('0.24s ')).toBe(240);
    expect(cssTimeMs('1s')).toBe(1000);
  });

  it('has no time for an empty or unknown token', () => {
    expect(cssTimeMs('')).toBeNull();
    expect(cssTimeMs('420')).toBeNull();
    expect(cssTimeMs('fast')).toBeNull();
  });

  it('finds a wide photo inside a 4:3 frame: full width, bars above and below', () => {
    expect(shownBox(frame, 1600, 800)).toEqual({ left: 100, top: 150, width: 800, height: 400 });
  });

  it('finds a tall photo: full height, bars at the sides', () => {
    expect(shownBox(frame, 600, 1200)).toEqual({ left: 350, top: 50, width: 300, height: 600 });
  });

  it('grows a small photo to the frame, as object-fit: contain does', () => {
    expect(shownBox(frame, 400, 300)).toEqual(frame);
  });

  it('has no answer before the photo or the frame has a size', () => {
    expect(shownBox(frame, 0, 0)).toBeNull();
    expect(shownBox({ ...frame, width: 0 }, 1600, 800)).toBeNull();
  });

  it('writes the transform that draws one box over another, from the top left corner', () => {
    const own = { left: 200, top: 100, width: 1000, height: 500 };
    const place = { left: 100, top: 150, width: 800, height: 400 };
    expect(flightTransform(own, place)).toBe('translate(-100px, 50px) scale(0.8, 0.8)');
  });

  it('knows a box that has left the screen', () => {
    expect(onScreen(frame, 1280, 720)).toBe(true);
    expect(onScreen({ ...frame, left: 1270 }, 1280, 720)).toBe(true); // an edge still shows
    expect(onScreen({ ...frame, top: -700 }, 1280, 720)).toBe(false);
    expect(onScreen({ ...frame, left: 1280 }, 1280, 720)).toBe(false);
  });
});
