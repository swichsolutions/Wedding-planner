// What keeps server-rendered pages cheap and up on the Cloudflare Worker. A render costs 45–120 ms of
// CPU, more than the Workers free plan allows per request: Cloudflare tolerates that now and then, but a
// burst (a crawler, a shared link) gets requests killed with error 1102. So a public page is rendered
// once and served from the edge: as it is for a few minutes, and for a day after that while a new
// copy is rendered behind the visitor's back. A copy whose page has changed since (a business saved
// its profile, an article was edited) is not served at all: the API says which pages those are
// (changeMarks below). Pure, so server.edge.spec.ts can test it.

/** How long a rendered page is served without rendering it again. */
export const EDGE_CACHE_SECONDS = 300;

/**
 * How long a rendered page is kept. Past the fresh window above it is still what the visitor
 * gets, at once, and a new copy is rendered after the answer has gone out and stored for the
 * next visitor (stale-while-revalidate). Until 2026-11-13 the page was dropped after the fresh
 * window and the next visitor waited for the render: about three seconds on the home page.
 * The price was that an edit showed to the second visitor after it, not the first; since
 * 2026-12-11 a page whose data changed is told apart (changeMarks) and rendered for the first.
 */
export const EDGE_KEEP_SECONDS = 86_400;

/** On a stored page: when it was rendered (ms since 1970). Never sent to a visitor. */
const RENDERED_AT = 'x-edge-rendered-at';

/**
 * On a stored page: the Worker version that rendered it. Never sent to a visitor. A page from
 * an earlier deploy names script and style files that are gone (every build renames them), so
 * it is never served, however young: without this a page kept for a day would come up without
 * its scripts for the first visitor after a deploy.
 */
const RENDERED_BY = 'x-edge-build';

/**
 * On a stored page: the mark the API gave the page's data when the copy was rendered (see
 * changeMarks), or nothing when the API had not answered. Never sent to a visitor.
 */
const DATA_MARK = 'x-edge-data';

/** How long this Worker goes by what it last heard from the API about changed pages. */
export const CHANGES_TRUST_SECONDS = 5;

/** How long a page waits for that answer. Past it the page is served by its age alone, as before. */
export const CHANGES_WAIT_MS = 1000;

/** After an answer that did not come: how long before the API is asked again. */
export const CHANGES_RETRY_SECONDS = 30;

/** A page's mark by its path; null when it is not known (the API did not answer). */
export type MarkOf = (pathname: string) => Promise<string | null>;

/**
 * Which pages have changed, as the API tells it (GET /api/changes, PageChanges.cs): every page
 * has a mark that changes whenever its data does: a business saves its profile, a review
 * arrives, the admin edits an article. A stored copy carries the mark it was rendered under,
 * and withEdgeCache renders the page again when the mark has moved on, so an edit shows to the
 * first visitor after it (Beka, 2026-12-11; before, that visitor got yesterday's copy).
 *
 * The answer is one small list for the whole site, kept in this isolate for a few seconds, so
 * the question costs a round trip to the API (about 0.08 s) on a visit that comes after a
 * quiet moment and nothing on the visits right behind it. Only the answer is shared between
 * requests, never the request itself: a Worker may not wait for another request's fetch.
 * When the API does not answer in time, or answers something else (an API from before this),
 * the mark is unknown and pages are served by their age, as they always were; the API is then
 * left alone for half a minute.
 */
export function changeMarks(
  apiOrigin: string,
  fetcher: (url: string, init: { signal: AbortSignal }) => Promise<Response> = (url, init) => fetch(url, init),
  now: () => number = Date.now,
): MarkOf {
  let heard: { at: number; since: string; paths: Record<string, unknown> } | { at: number; since: null } | undefined;

  async function ask(): Promise<{ since: string; paths: Record<string, unknown> } | null> {
    const giveUp = new AbortController();
    const timer = setTimeout(() => giveUp.abort(), CHANGES_WAIT_MS);
    try {
      const res = await fetcher(`${apiOrigin}/api/changes`, { signal: giveUp.signal });
      if (!res.ok) return null;
      const said = (await res.json()) as { since?: unknown; paths?: unknown } | null;
      const since = typeof said?.since === 'number' || typeof said?.since === 'string' ? String(said.since) : '';
      if (!since || typeof said?.paths !== 'object' || said.paths === null) return null;
      return { since, paths: said.paths as Record<string, unknown> };
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  return async (pathname) => {
    if (!apiOrigin) return null;
    const at = now();
    const age = heard ? (at - heard.at) / 1000 : Infinity;
    // (an age below zero means a clock that moved: ask again rather than trust it)
    if (!heard || age < 0 || age > (heard.since === null ? CHANGES_RETRY_SECONDS : CHANGES_TRUST_SECONDS)) {
      const said = await ask();
      heard = said ? { at, ...said } : { at, since: null };
    }
    if (heard.since === null) return null;
    // the address as the API writes it: no slash at the end
    const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
    const own = Object.hasOwn(heard.paths, path) ? heard.paths[path] : undefined;
    return typeof own === 'number' || typeof own === 'string' ? String(own) : heard.since;
  };
}

/**
 * What to do with a stored page of the given age: serve it as it is, serve it and render a
 * new copy in the background, or not use it at all. A copy with no readable time (stored by
 * an older version of this code, which kept pages for the fresh window only) counts as stale.
 */
export function storedPageState(renderedAt: string | null, now: number): 'fresh' | 'stale' | 'expired' {
  const at = renderedAt === null || renderedAt.trim() === '' ? NaN : Number(renderedAt);
  if (!Number.isFinite(at)) return 'stale';
  const age = (now - at) / 1000;
  // (a time in the future means a clock that moved: render again rather than trust it)
  if (age < 0) return 'stale';
  if (age <= EDGE_CACHE_SECONDS) return 'fresh';
  return age <= EDGE_KEEP_SECONDS ? 'stale' : 'expired';
}

/** Pages that must stay per-visitor or fresh: personal invitation links and one-time token links. */
const NEVER_CACHED = [/^\/w(\/|$)/, /^\/partner(\/|$)/, /^\/join(\/|$)/, /^\/reset-password(\/|$)/, /^\/confirm-email(\/|$)/];

/**
 * The query parameters a page can read (grep the app for queryParamMap): the catalog's filters,
 * the topic picker, the budget's view, and the sign-in pages' returnUrl / expired
 * (they change the words on the page). Nothing else can change what is rendered, so nothing
 * else is part of the cache key: a link shared on Facebook or Instagram arrives with its own
 * ?fbclid=… / ?igsh=… / utm_* on every click, and each one used to be rendered again.
 * (uid and token belong to /reset-password, which is never cached.) A page that starts reading
 * a new parameter must add it here, or its variants will share one stored copy.
 */
const PAGE_PARAMS = new Set([
  'group', 'category', 'city', 'region', 'maxPrice', 'styles', 'guests', 'setting', 'venueType',
  // the catalog (/vendors, /<group>, /<category>). A group and a category are in the path since
  // 2026-11-13 and a known ?group= / ?category= is redirected there, but the page still reads
  // the two for values that name nothing, so they stay in the key. (/schedules?s= is gone: each
  // schedule has its own path.)
  'features', 'q', 'sort', 'vip',
  'topic', // /rchevebi/…
  'view', // /budget
  'returnUrl', 'expired', // /login, /signup, /planning/start
  'tab', 'use', 'step', // dashboard, admin and organizer pages (rendered signed-out on the server)
]);

/** Where a page is stored: its address with only the parameters it reads, in a fixed order. */
export function edgeCacheKey(url: string): string {
  const { origin, pathname, searchParams } = new URL(url);
  const kept = [...searchParams].filter(([name]) => PAGE_PARAMS.has(name));
  kept.sort(([a, x], [b, y]) => (a === b ? (x < y ? -1 : x > y ? 1 : 0) : a < b ? -1 : 1));
  const query = new URLSearchParams(kept).toString();
  return origin + pathname + (query ? `?${query}` : '');
}

export interface EdgeCache {
  match(key: string): Promise<Response | undefined>;
  put(key: string, res: Response): Promise<void>;
}

export interface EdgeContext {
  waitUntil(p: Promise<unknown>): void;
}

export function isCacheablePage(req: Request): boolean {
  if (req.method !== 'GET' || req.headers.has('authorization')) return false;
  const { pathname } = new URL(req.url);
  return !NEVER_CACHED.some((re) => re.test(pathname));
}

/** Pages being rendered again in the background by this isolate: one render per page at a time. */
const refreshing = new Set<string>();

/**
 * Serves `req` from the edge, or renders it and stores a successful page for next time. A stored
 * page past its fresh window is served all the same (x-edge-cache: STALE) and rendered again once
 * the answer is on its way; if that render fails, the stored copy stays for the next visitor.
 * `build` names the running deploy (the Worker's version id): a page stored by another one is
 * rendered again while the visitor waits. Without it (wrangler dev, tests) age alone decides.
 * `markOf` says what mark the page's data has now (changeMarks): a stored page with another
 * mark shows the data as it was, and is rendered again while the visitor waits, however young.
 * Without it, or while the mark is not known, age alone decides.
 */
export async function withEdgeCache(
  req: Request,
  cache: EdgeCache,
  ctx: EdgeContext,
  render: () => Promise<Response>,
  now: () => number = Date.now,
  build?: string,
  markOf?: MarkOf,
): Promise<Response> {
  if (!isCacheablePage(req)) return render();

  const key = edgeCacheKey(req.url);
  // Asked before the render, never after: a change that lands while the page is being rendered
  // then leaves the copy with the older mark, and the page is rendered once more, not once too few.
  const [hit, mark] = await Promise.all([
    cache.match(key).catch(() => undefined),
    markOf ? markOf(new URL(req.url).pathname).catch(() => null) : null,
  ]);
  const store = (res: Response) => {
    const stored = new Response(res.body, res);
    stored.headers.set('cache-control', `public, max-age=${EDGE_KEEP_SECONDS}`);
    stored.headers.set(RENDERED_AT, String(now()));
    if (build) stored.headers.set(RENDERED_BY, build);
    if (mark !== null) stored.headers.set(DATA_MARK, mark);
    return cache.put(key, stored).catch(() => undefined);
  };

  const otherBuild = !!hit && !!build && hit.headers.get(RENDERED_BY) !== build;
  // (a copy stored while the mark was not known has none: rendered again once it is)
  const changed = !!hit && mark !== null && hit.headers.get(DATA_MARK) !== mark;
  const state = hit && !otherBuild && !changed ? storedPageState(hit.headers.get(RENDERED_AT), now()) : 'expired';
  if (hit && state === 'fresh') return forVisitor(hit, 'HIT');
  if (hit && state === 'stale') {
    if (!refreshing.has(key)) {
      refreshing.add(key);
      ctx.waitUntil(
        render()
          .then((res) => (canStore(res) ? store(res) : undefined))
          .catch(() => undefined)
          .finally(() => refreshing.delete(key)),
      );
    }
    return forVisitor(hit, 'STALE');
  }

  const res = await render();
  if (!canStore(res)) return res;

  ctx.waitUntil(store(res.clone()));
  return forVisitor(res, 'MISS');
}

function canStore(res: Response): boolean {
  return (
    res.status === 200 &&
    (res.headers.get('content-type') ?? '').includes('text/html') &&
    !res.headers.has('set-cookie') &&
    !res.headers.has('x-rendered-by-browser')
  );
}

/** The browser always asks again, so only the edge holds on to a page. */
function forVisitor(res: Response, state: 'HIT' | 'STALE' | 'MISS'): Response {
  const out = new Response(res.body, res);
  out.headers.set('cache-control', 'no-cache');
  out.headers.set('x-edge-cache', state);
  out.headers.delete(RENDERED_AT);
  out.headers.delete(RENDERED_BY);
  out.headers.delete(DATA_MARK);
  return out;
}

/** How long the sitemap is reused: the API builds it from the database on every request. */
export const SITEMAP_CACHE_SECONDS = 600;

/**
 * /sitemap.xml on the site's own domain (robots.txt points here). The API generates it
 * (SitemapController, with weddingplanner.ge addresses), but search engines expect a site's
 * sitemap on the site itself. Fetched from the API and kept at the edge for a few minutes. When
 * the API can't be reached the answer is a 503, which tells a crawler to come back later; never
 * an empty sitemap, which would tell it the pages are gone.
 */
export async function sitemapFromApi(
  req: Request,
  apiOrigin: string,
  cache: EdgeCache,
  ctx: EdgeContext,
  fetcher: (url: string) => Promise<Response> = (url) => fetch(url),
): Promise<Response> {
  const key = new URL('/sitemap.xml', req.url).toString();
  const hit = await cache.match(key).catch(() => undefined);
  if (hit) return hit;

  try {
    const res = await fetcher(`${apiOrigin}/sitemap.xml`);
    if (!res.ok) throw new Error(`the API answered ${res.status}`);
    const out = new Response(await res.text(), {
      headers: {
        'content-type': 'application/xml; charset=utf-8',
        'cache-control': `public, max-age=${SITEMAP_CACHE_SECONDS}`,
      },
    });
    ctx.waitUntil(cache.put(key, out.clone()).catch(() => undefined));
    return out;
  } catch (err) {
    console.error('The sitemap could not be fetched from the API.', err);
    return new Response('Sitemap temporarily unavailable', {
      status: 503,
      headers: { 'retry-after': '300', 'cache-control': 'no-store' },
    });
  }
}

/**
 * The fallback when a server render fails: the app's empty shell, which then renders in the browser.
 * A visitor gets a working page instead of an error, and it's never stored at the edge.
 */
export async function browserRenderedShell(req: Request, assets: { fetch(req: Request): Promise<Response> }): Promise<Response> {
  const res = await assets.fetch(new Request(new URL('/index.csr', req.url)));
  const out = new Response(res.body, { status: res.ok ? 200 : 503, headers: res.headers });
  out.headers.set('cache-control', 'no-store');
  out.headers.set('x-rendered-by-browser', '1');
  return out;
}
