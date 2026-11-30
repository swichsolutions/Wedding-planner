import { PHOTO_MAX_SIDE, PhotoError, downscaleSteps, fitWithin, photoErrorKey, preparePhoto } from './photo-file';

describe('photo-file', () => {
  describe('fitWithin', () => {
    it('brings the longer side to the limit and keeps the proportions', () => {
      expect(fitWithin(8256, 5504, PHOTO_MAX_SIDE)).toEqual([2560, 1707]);
      expect(fitWithin(5504, 8256, PHOTO_MAX_SIDE)).toEqual([1707, 2560]);
    });

    it('never enlarges a photo', () => {
      expect(fitWithin(1600, 1067, PHOTO_MAX_SIDE)).toEqual([1600, 1067]);
      expect(fitWithin(2560, 1440, PHOTO_MAX_SIDE)).toEqual([2560, 1440]);
    });
  });

  describe('downscaleSteps', () => {
    it('halves on the way down and ends on the target', () => {
      expect(downscaleSteps(8256, 5504, 2560, 1707)).toEqual([
        [4128, 2752],
        [2560, 1707],
      ]);
    });

    it('goes straight to the target when it is less than half away', () => {
      expect(downscaleSteps(4000, 3000, 2560, 1920)).toEqual([[2560, 1920]]);
    });

    it('keeps every step under the largest canvas a phone draws', () => {
      // 100 megapixels: half of it would be 25 million pixels, over the limit
      const steps = downscaleSteps(11648, 8736, 2560, 1920);
      for (const [w, h] of steps) expect(w * h).toBeLessThanOrEqual(16_000_000);
      expect(steps.at(-1)).toEqual([2560, 1920]);
    });
  });

  describe('preparePhoto', () => {
    it('refuses a file that is not a JPG, PNG or WebP', async () => {
      const gif = new File([new Uint8Array(10)], 'a.gif', { type: 'image/gif' });
      await expect(preparePhoto(gif)).rejects.toMatchObject({ code: 'type' });
    });
  });

  describe('photoErrorKey', () => {
    it('names our own refusals and leaves the rest to the caller', () => {
      expect(photoErrorKey(new PhotoError('tooBig'), 'x.failed')).toBe('photoFile.tooBig');
      expect(photoErrorKey(new PhotoError('type'), 'x.failed')).toBe('photoFile.type');
      expect(photoErrorKey(new Error('network'), 'x.failed')).toBe('x.failed');
    });
  });
});
