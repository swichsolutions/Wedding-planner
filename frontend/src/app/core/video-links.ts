// The video links on a business profile (2026-12-02): a business pastes links to videos it already
// has on YouTube or Instagram and the profile plays them in place. We store no video.
// A link is only ever played through an address built here from its id, on the player's own host:
// nothing a business typed goes into a frame as it is. The API keeps the same rules in
// VideoLinks.cs (backend/src/WeddingPlanner.Api); change both together.

export type VideoProvider = 'youtube' | 'instagram';

export interface VideoLink {
  provider: VideoProvider;
  /** The link in its one canonical form: what is saved. */
  url: string;
  /** The player's address, for the frame. */
  embedUrl: string;
  /** A still picture to show before it plays; only YouTube gives one without asking. */
  poster: string | null;
  /** Taller than wide (YouTube Shorts, anything from Instagram). */
  vertical: boolean;
}

/** How many a profile can have. */
export const MAX_VIDEO_LINKS = 6;

const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;
const INSTAGRAM_CODE = /^[A-Za-z0-9_-]{5,40}$/;

function youtube(id: string | null | undefined, vertical: boolean): VideoLink | null {
  // "videoseries" is how a whole playlist is embedded; it happens to be shaped like a video's id
  if (!id || !YOUTUBE_ID.test(id) || id === 'videoseries') return null;
  return {
    provider: 'youtube',
    url: vertical ? `https://www.youtube.com/shorts/${id}` : `https://www.youtube.com/watch?v=${id}`,
    embedUrl: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`,
    poster: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
    vertical,
  };
}

/** What a pasted link is, or null when it is not a video we can play. */
export function parseVideoLink(raw: string | null | undefined): VideoLink | null {
  let text = (raw ?? '').trim();
  if (!text || text.length > 300) return null;
  if (!text.includes('://')) text = 'https://' + text;
  let url: URL;
  try {
    url = new URL(text);
  } catch {
    return null;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;

  const host = url.hostname.toLowerCase().replace(/^(www\.|m\.)/, '');
  // The API's copy of these rules (.NET) reads %2D in a path as "-", as it does every character
  // that never needs escaping. Do the same here, or a link the API takes would be refused at the field.
  const plain = (part: string) =>
    part.replace(/%([0-9A-Fa-f]{2})/g, (escaped, hex: string) => {
      const char = String.fromCharCode(parseInt(hex, 16));
      return /[A-Za-z0-9\-._~]/.test(char) ? char : escaped;
    });
  const parts = url.pathname.split('/').filter(Boolean).map(plain);

  switch (host) {
    case 'youtu.be':
      return youtube(parts[0], false);
    case 'youtube.com':
    case 'music.youtube.com':
    case 'youtube-nocookie.com':
      switch (parts[0]) {
        case 'watch':
          return youtube(url.searchParams.get('v'), false);
        case 'shorts':
          return youtube(parts[1], true);
        case 'embed':
        case 'live':
        case 'v':
          return youtube(parts[1], false);
        default:
          return null;
      }
    case 'instagram.com': {
      // instagram.com/reel/CODE/, /p/CODE/, /tv/CODE/, also behind a user name. Not
      // instagram.com/share/reel/…: that is a forwarding link, and what follows is not the reel's code.
      const at = parts.findIndex((p) => p === 'reel' || p === 'reels' || p === 'p' || p === 'tv');
      const code = at < 0 || at > 1 || parts[0] === 'share' ? undefined : parts[at + 1];
      if (!code || !INSTAGRAM_CODE.test(code)) return null;
      const kind = parts[at] === 'reels' ? 'reel' : parts[at];
      return {
        provider: 'instagram',
        url: `https://www.instagram.com/${kind}/${code}/`,
        embedUrl: `https://www.instagram.com/${kind}/${code}/embed/`,
        poster: null,
        vertical: true,
      };
    }
    default:
      return null;
  }
}

/** A profile's saved links as videos to show: anything unreadable is left out, nothing twice. */
export function videosOf(links: readonly string[] | null | undefined): VideoLink[] {
  const seen = new Set<string>();
  const out: VideoLink[] = [];
  for (const raw of links ?? []) {
    const link = parseVideoLink(raw);
    if (!link || seen.has(link.url)) continue;
    seen.add(link.url);
    out.push(link);
  }
  return out.slice(0, MAX_VIDEO_LINKS);
}
