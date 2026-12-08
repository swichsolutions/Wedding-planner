#!/usr/bin/env node
// Our own on-page check: reads the site's sitemap, fetches every page the way a crawler does
// (plain GET, no script run) and reports what the SEO checkers report, from the server's HTML
// alone. Run it on a local build before a release and on the live site after one, instead of
// waiting for the paid crawl:
//   node scripts/seo-check.mjs                       # http://localhost:8787 (npm run preview:cf)
//   node scripts/seo-check.mjs https://weddingplanner.ge --delay 600
//   node scripts/seo-check.mjs ... --limit 10 --json
// Never run it fast against the live site right after a deploy (Workers CPU limit, 2026-11-13).
const args = process.argv.slice(2);
const origin = (
  args.find((a) => !a.startsWith('--') && !/^\d+$/.test(a)) ?? 'http://localhost:8787'
).replace(/\/$/, '');
const opt = (name, def) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : def;
};
const delay = Number(opt('delay', 400));
const limit = Number(opt('limit', 0));
const asJson = args.includes('--json');

// Same estimate as core/page-title.ts: what Google draws before it cuts a title.
const TITLE_MAX_WIDTH_PX = 580;
const GEORGIAN = /[\u10A0-\u10FF\u2D00-\u2D2F]/;
function titleWidth(text) {
  let width = 0;
  for (const ch of text) {
    if (ch === ' ') width += 5.5;
    else if (GEORGIAN.test(ch)) width += 15.5;
    else if (/[0-9]/.test(ch)) width += 11;
    else if (/[|\u2013\u2014-]/.test(ch)) width += 8;
    else if (ch.charCodeAt(0) < 128) width += 9.5;
    else width += 12;
  }
  return Math.round(width);
}

// robots.txt's Disallow lines: a public page must not link there (Bing's "Blocked by robots.txt").
const DISALLOWED = [
  '/admin',
  '/dashboard',
  '/account',
  '/partner/',
  '/reset-password',
  '/confirm-email',
  '/kodi',
  '/planning/',
];

const attr = (tag, name) => {
  const m = tag.match(new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i'));
  return m ? (m[1] ?? m[2] ?? m[3] ?? '') : null;
};
const hasAttr = (tag, name) => new RegExp(`\\s${name}(\\s|=|>|$)`, 'i').test(tag);
const text = (html) =>
  html
    .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<!--[\s\S]*?-->/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();

function analyse(url, status, html) {
  const head = html.match(/<head[\s\S]*?<\/head>/i)?.[0] ?? '';
  const title = text(head.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? '');
  const metas = [...head.matchAll(/<meta\s[^>]*>/gi)].map((m) => m[0]);
  const meta = (n) => {
    const t = metas.find((t) => (attr(t, 'name') ?? '').toLowerCase() === n);
    return t ? (attr(t, 'content') ?? '') : null;
  };
  const description = meta('description') ?? '';
  const canonicalTag = [...head.matchAll(/<link\s[^>]*>/gi)]
    .map((m) => m[0])
    .find((t) => (attr(t, 'rel') ?? '').toLowerCase() === 'canonical');
  const main =
    html.match(/<main[\s\S]*?<\/main>/i)?.[0] ??
    html.replace(/<header[\s\S]*?<\/header>|<footer[\s\S]*?<\/footer>|<nav[\s\S]*?<\/nav>/gi, '');
  const mainText = text(main);
  const h1 = [...html.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/gi)].map((m) => text(m[1]));
  const imgs = [...html.matchAll(/<img\s[^>]*>/gi)].map((m) => m[0]);
  const types = [
    ...html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi),
  ].flatMap((m) => {
    try {
      const j = JSON.parse(m[1]);
      return (Array.isArray(j) ? j : (j['@graph'] ?? [j])).map((x) => x['@type']);
    } catch {
      return ['INVALID'];
    }
  });
  const links = [...html.matchAll(/<a\s[^>]*>/gi)].map((m) => attr(m[0], 'href') ?? '');
  return {
    url,
    status,
    title,
    titleWidth: titleWidth(title),
    description,
    descriptionLength: description.length,
    robots: meta('robots'),
    canonical: canonicalTag ? attr(canonicalTag, 'href') : null,
    h1,
    words: mainText ? mainText.split(' ').length : 0,
    imgs: imgs.length,
    imgsNoAlt: imgs.filter((t) => !hasAttr(t, 'alt')).length,
    // Bing's Site Scan counts alt="" as missing too, decorative or not
    imgsEmptyAlt: imgs.filter((t) => hasAttr(t, 'alt') && !attr(t, 'alt')).length,
    types: types.flat(),
    // the first paragraph of the main content: the same one on two pages is the checkers' "duplicate text"
    firstParagraph: text(main.match(/<p[^>]*>([\s\S]*?)<\/p>/i)?.[1] ?? '').slice(0, 120),
    // a rule ending in "/" blocks what is under it, not the page itself (/planning stays open)
    blockedLinks: [
      ...new Set(
        links.filter((h) =>
          DISALLOWED.some((d) =>
            d.endsWith('/')
              ? h.startsWith(d)
              : h === d || h.startsWith(d + '/') || h.startsWith(d + '?'),
          ),
        ),
      ),
    ],
  };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const headers = { 'user-agent': 'weddingplanner-seo-check/1', accept: 'text/html' };

const sitemap = await fetch(`${origin}/sitemap.xml`, {
  headers: { 'user-agent': headers['user-agent'] },
});
if (!sitemap.ok) {
  console.error(`sitemap: ${sitemap.status}`);
  process.exit(2);
}
let urls = [...(await sitemap.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());
urls = urls.map((u) => origin + new URL(u).pathname); // the live sitemap names the live origin
if (limit) urls = urls.slice(0, limit);

const pages = [];
for (const url of urls) {
  const res = await fetch(url, { headers, redirect: 'manual' });
  pages.push(analyse(url, res.status, res.ok ? await res.text() : ''));
  process.stderr.write(`\r${pages.length}/${urls.length}`);
  await sleep(delay);
}
process.stderr.write('\n');

if (asJson) {
  console.log(JSON.stringify(pages, null, 2));
  process.exit(0);
}

const short = (u) => u.replace(origin, '') || '/';
console.log(`${pages.length} pages from ${origin}/sitemap.xml\n`);
console.log('status  title px  h1  words  img/noalt  ld types                         page');
for (const p of pages) {
  const px = `${p.titleWidth}`.padStart(4) + (p.titleWidth > TITLE_MAX_WIDTH_PX ? '!' : ' ');
  console.log(
    `${String(p.status).padEnd(7)} ${px.padEnd(9)} ${String(p.h1.length).padEnd(3)} ${String(p.words).padStart(5)}  ${`${p.imgs}/${p.imgsNoAlt}`.padEnd(10)} ${p.types.join(',').slice(0, 32).padEnd(32)} ${short(p.url)}`,
  );
}

const issues = [];
const add = (what, list) =>
  list.length && issues.push(`${what} (${list.length}):\n  ${list.join('\n  ')}`);
add(
  'not 200',
  pages.filter((p) => p.status !== 200).map((p) => `${p.status} ${short(p.url)}`),
);
add(
  `title wider than ${TITLE_MAX_WIDTH_PX} px`,
  pages
    .filter((p) => p.titleWidth > TITLE_MAX_WIDTH_PX)
    .map((p) => `${p.titleWidth} ${short(p.url)}  ${p.title}`),
);
add(
  'not exactly one h1',
  pages.filter((p) => p.h1.length !== 1).map((p) => `${p.h1.length} ${short(p.url)}`),
);
add(
  'h1 shorter than 20 letters',
  pages.filter((p) => p.h1[0] && p.h1[0].length < 20).map((p) => `${short(p.url)}  ${p.h1[0]}`),
);
add(
  'description missing, under 50 or over 160 characters',
  pages
    .filter((p) => p.descriptionLength < 50 || p.descriptionLength > 160)
    .map((p) => `${p.descriptionLength} ${short(p.url)}`),
);
add(
  'fewer than 150 words of main content',
  pages.filter((p) => p.status === 200 && p.words < 150).map((p) => `${p.words} ${short(p.url)}`),
);
add(
  'images without an alt attribute',
  pages.filter((p) => p.imgsNoAlt).map((p) => `${p.imgsNoAlt} ${short(p.url)}`),
);
add(
  'images with an empty alt (Bing counts them as missing)',
  pages.filter((p) => p.imgsEmptyAlt).map((p) => `${p.imgsEmptyAlt} ${short(p.url)}`),
);
add(
  'links to paths robots.txt disallows',
  pages
    .filter((p) => p.blockedLinks.length)
    .map((p) => `${short(p.url)} → ${p.blockedLinks.join(' ')}`),
);
add(
  'invalid JSON-LD',
  pages.filter((p) => p.types.includes('INVALID')).map((p) => short(p.url)),
);
add(
  'indexable page with noindex',
  pages.filter((p) => p.status === 200 && p.robots?.includes('noindex')).map((p) => short(p.url)),
);
const byLead = new Map();
for (const p of pages)
  if (p.firstParagraph)
    byLead.set(p.firstParagraph, [...(byLead.get(p.firstParagraph) ?? []), short(p.url)]);
add(
  'same first paragraph on several pages',
  [...byLead.entries()]
    .filter(([, u]) => u.length > 1)
    .map(([t, u]) => `"${t.slice(0, 60)}…" on ${u.length}: ${u.join(' ')}`),
);
const byTitle = new Map();
for (const p of pages) byTitle.set(p.title, [...(byTitle.get(p.title) ?? []), short(p.url)]);
add(
  'same title on several pages',
  [...byTitle.entries()].filter(([, u]) => u.length > 1).map(([t, u]) => `"${t}": ${u.join(' ')}`),
);

console.log(issues.length ? `\n${issues.join('\n\n')}` : '\nno issues');
