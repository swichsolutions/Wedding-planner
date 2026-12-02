import { describe, expect, it } from 'vitest';

import { parseVideoLink, videosOf } from './video-links';

describe('parseVideoLink', () => {
  it('reads the ways a YouTube video is linked, to one canonical address', () => {
    const want = 'https://www.youtube.com/watch?v=aqz-KE-bpKQ';
    for (const raw of [
      'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
      'https://youtube.com/watch?v=aqz-KE-bpKQ&t=30s&list=PLx',
      'https://m.youtube.com/watch?v=aqz-KE-bpKQ',
      'https://youtu.be/aqz-KE-bpKQ?si=abc',
      'youtu.be/aqz-KE-bpKQ',
      '  https://www.youtube.com/embed/aqz-KE-bpKQ  ',
      'https://www.youtube.com/live/aqz-KE-bpKQ',
    ]) {
      expect(parseVideoLink(raw)?.url, raw).toBe(want);
    }
  });

  it('plays YouTube from an address built from the id alone, with a still picture', () => {
    const v = parseVideoLink('https://youtu.be/aqz-KE-bpKQ?si=x"onload="alert(1)')!;
    expect(v.provider).toBe('youtube');
    expect(v.embedUrl).toBe('https://www.youtube-nocookie.com/embed/aqz-KE-bpKQ?autoplay=1&rel=0');
    expect(v.poster).toBe('https://i.ytimg.com/vi/aqz-KE-bpKQ/hqdefault.jpg');
    expect(v.vertical).toBe(false);
  });

  it('keeps a YouTube Short as a Short: it is taller than wide', () => {
    const v = parseVideoLink('https://www.youtube.com/shorts/aqz-KE-bpKQ?feature=share')!;
    expect(v.url).toBe('https://www.youtube.com/shorts/aqz-KE-bpKQ');
    expect(v.vertical).toBe(true);
  });

  it('reads Instagram reels and posts, also behind a user name', () => {
    expect(parseVideoLink('https://www.instagram.com/reel/Cabc123_-x/?igsh=zzz')?.url).toBe('https://www.instagram.com/reel/Cabc123_-x/');
    expect(parseVideoLink('https://instagram.com/reels/Cabc123_-x')?.url).toBe('https://www.instagram.com/reel/Cabc123_-x/');
    expect(parseVideoLink('https://www.instagram.com/some.studio/p/Cabc123_-x/')?.url).toBe('https://www.instagram.com/p/Cabc123_-x/');
    const reel = parseVideoLink('https://www.instagram.com/reel/Cabc123_-x/')!;
    expect(reel.embedUrl).toBe('https://www.instagram.com/reel/Cabc123_-x/embed/');
    expect(reel.vertical).toBe(true);
  });

  it('refuses links that only look like a video', () => {
    // a whole playlist, embedded: "videoseries" is shaped like an id
    expect(parseVideoLink('https://www.youtube.com/embed/videoseries?list=PLabc')).toBeNull();
    expect(parseVideoLink('https://www.youtube.com/playlist?list=PLabc')).toBeNull();
    expect(parseVideoLink('https://www.youtube.com/@studio/videos')).toBeNull();
    expect(parseVideoLink('https://www.youtube.com/watch')).toBeNull();
    // Instagram's forwarding links carry another code, not the reel's
    expect(parseVideoLink('https://www.instagram.com/share/reel/BAbc123xyz')).toBeNull();
    expect(parseVideoLink('https://www.instagram.com/share/p/BAbc123xyz')).toBeNull();
    expect(parseVideoLink('https://www.instagram.com/stories/some.studio/1234567890/')).toBeNull();
    expect(parseVideoLink('https://www.instagram.com/explore/tags/reel/')).toBeNull();
  });

  it('reads a link however it was pasted', () => {
    expect(parseVideoLink('HTTPS://WWW.YOUTUBE.COM/watch?v=aqz-KE-bpKQ')?.url).toBe('https://www.youtube.com/watch?v=aqz-KE-bpKQ');
    expect(parseVideoLink('http://youtube.com/watch?feature=share&v=aqz-KE-bpKQ')?.url).toBe('https://www.youtube.com/watch?v=aqz-KE-bpKQ');
    expect(parseVideoLink('https://youtu.be/aqz-KE-bpKQ#t=30')?.url).toBe('https://www.youtube.com/watch?v=aqz-KE-bpKQ');
    expect(parseVideoLink('https://www.instagram.com/reel/Cabc123_-x')?.url).toBe('https://www.instagram.com/reel/Cabc123_-x/');
    // the odd ones the API's reader and this one once disagreed on (2026-12-02)
    expect(parseVideoLink('https://youtu.be/aqz%2DKE-bpKQ')?.url).toBe('https://www.youtube.com/watch?v=aqz-KE-bpKQ');
    expect(parseVideoLink('//youtu.be/aqz-KE-bpKQ')?.url).toBe('https://www.youtube.com/watch?v=aqz-KE-bpKQ');
    expect(parseVideoLink('https://youtu.be\\aqz-KE-bpKQ')?.url).toBe('https://www.youtube.com/watch?v=aqz-KE-bpKQ');
    expect(parseVideoLink('https://www.youtube.com/watch?v=aqz-KE-bpKQ&v=jNQXAC9IVRw')?.url).toBe('https://www.youtube.com/watch?v=aqz-KE-bpKQ');
    expect(parseVideoLink('https://www.youtube.com/watch?V=aqz-KE-bpKQ')).toBeNull();
  });

  it('refuses what is not a video we can play', () => {
    for (const raw of [
      '',
      '   ',
      null,
      'not a link',
      'https://www.youtube.com/@somechannel',
      'https://www.youtube.com/watch?v=short',
      'https://www.instagram.com/some.studio/',
      // Vimeo was read at first and taken out the same day (2026-12-02): nobody here uses it
      'https://vimeo.com/1084537',
      'https://player.vimeo.com/video/1084537',
      'https://example.com/watch?v=aqz-KE-bpKQ',
      'https://youtube.com.evil.example/watch?v=aqz-KE-bpKQ',
      'javascript:alert(1)',
      'ftp://youtu.be/aqz-KE-bpKQ',
      'https://youtu.be/' + 'a'.repeat(400),
    ]) {
      expect(parseVideoLink(raw), String(raw)).toBeNull();
    }
  });
});

describe('videosOf', () => {
  it('leaves out unreadable lines and repeats, and stops at six', () => {
    const many = Array.from({ length: 9 }, (_, i) => `https://www.instagram.com/reel/Cabc12${i}_-x/`);
    expect(videosOf(null)).toEqual([]);
    expect(videosOf(['https://youtu.be/aqz-KE-bpKQ', 'junk', 'https://www.youtube.com/watch?v=aqz-KE-bpKQ']).length).toBe(1);
    expect(videosOf(many).length).toBe(6);
  });
});
