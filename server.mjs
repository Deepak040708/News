import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('.', import.meta.url)));
const port = Number(process.env.PORT || 4173);
const host = process.env.RENDER ? '0.0.0.0' : '127.0.0.1';
const baseFeeds = [
  { category: 'World', url: 'https://feeds.bbci.co.uk/news/world/rss.xml' },
  { category: 'India', url: 'https://news.google.com/rss/search?q=India+when:1d&hl=en-IN&gl=IN&ceid=IN:en' },
  { category: 'AI & Technology', url: 'https://news.google.com/rss/search?q=artificial+intelligence+technology+when:1d&hl=en-IN&gl=IN&ceid=IN:en' },
  { category: 'Business', url: 'https://feeds.bbci.co.uk/news/business/rss.xml' },
  { category: 'Science', url: 'https://feeds.bbci.co.uk/news/science_and_environment/rss.xml' },
];

function decode(text = '') {
  let value = text.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1');
  const decodeEntities = input => input
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => {
      const point = Number(n);
      return point <= 0x10ffff && (point < 0xd800 || point > 0xdfff) ? String.fromCodePoint(point) : '�';
    })
    .replace(/&#x([\da-f]+);/gi, (_, n) => {
      const point = parseInt(n, 16);
      return point <= 0x10ffff && (point < 0xd800 || point > 0xdfff) ? String.fromCodePoint(point) : '�';
    });
  for (let pass = 0; pass < 2; pass++) value = decodeEntities(value);
  return value.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, ' ')
    .replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

function tag(xml, name) {
  const match = xml.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${name}>`, 'i'));
  return match ? decode(match[1]) : '';
}

function parseFeed(xml, category) {
  const items = [...xml.matchAll(/<(item|entry)(?:\s[^>]*)?>([\s\S]*?)<\/\1>/gi)].map(([, , block]) => {
    const linkTag = block.match(/<link\b[^>]*href=["']([^"']+)["'][^>]*\/?\s*>/i);
    const rawLink = linkTag?.[1] || tag(block, 'link') || tag(block, 'guid');
    let link = '';
    try {
      const parsed = new URL(rawLink);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') link = parsed.href;
    } catch {}
    const title = tag(block, 'title');
    const description = tag(block, 'description') || tag(block, 'summary') || tag(block, 'content:encoded');
    const published = tag(block, 'pubDate') || tag(block, 'published') || tag(block, 'updated');
    let publisher = '';
    try { publisher = new URL(link).hostname.replace(/^www\./, ''); } catch {}
    return { id: link || title, title, excerpt: description.slice(0, 420), url: link, publishedAt: published, publisher, category };
  }).filter(item => item.title && item.url);
  return items;
}

function feedsForRegion(region) {
  const editions = {
    Global: { query: 'world news', hl: 'en-US', gl: 'US', ceid: 'US:en' },
    India: { query: 'India', hl: 'en-IN', gl: 'IN', ceid: 'IN:en' },
    Asia: { query: 'Asia', hl: 'en-SG', gl: 'SG', ceid: 'SG:en' },
    Europe: { query: 'Europe', hl: 'en-GB', gl: 'GB', ceid: 'GB:en' },
    Americas: { query: 'Americas', hl: 'en-US', gl: 'US', ceid: 'US:en' },
  };
  const edition = editions[region] || editions.Global;
  const regional = new URL('https://news.google.com/rss/search');
  regional.search = new URLSearchParams({ q: `${edition.query} when:1d`, hl: edition.hl, gl: edition.gl, ceid: edition.ceid }).toString();
  const technology = new URL('https://news.google.com/rss/search');
  technology.search = new URLSearchParams({ q: 'artificial intelligence technology when:1d', hl: edition.hl, gl: edition.gl, ceid: edition.ceid }).toString();
  return [
    ...baseFeeds.filter(feed => feed.category !== 'AI & Technology'),
    { category: 'World', url: regional.href },
    { category: 'AI & Technology', url: technology.href },
  ];
}

const mime = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };

createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  if (url.pathname === '/health') {
    res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
    res.end(JSON.stringify({ status: 'ok' }));
    return;
  }
  if (url.pathname === '/api/briefing') {
    const feeds = feedsForRegion(url.searchParams.get('region'));
    const results = await Promise.allSettled(feeds.map(async feed => {
      const response = await fetch(feed.url, { headers: { 'user-agent': 'DailyBriefing/0.1 (RSS reader)', accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml' }, signal: AbortSignal.timeout(9000) });
      if (!response.ok) throw new Error(`Feed returned ${response.status}`);
      return parseFeed(await response.text(), feed.category);
    }));
    const stories = results.flatMap(result => result.status === 'fulfilled' ? result.value : []);
    const deduped = [...new Map(stories.map(item => [item.url.replace(/\/$/, '').toLowerCase(), item])).values()]
      .sort((a, b) => new Date(b.publishedAt || 0) - new Date(a.publishedAt || 0)).slice(0, 75);
    const failedFeeds = results.filter(result => result.status === 'rejected').length;
    res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'access-control-allow-origin': '*' });
    res.end(JSON.stringify({ stories: deduped, fetchedAt: new Date().toISOString(), failedFeeds, feedCount: feeds.length }));
    return;
  }
  let pathname = decodeURIComponent(url.pathname);
  if (pathname === '/') pathname = '/index.html';
  const file = resolve(root, `.${pathname}`);
  if (!file.startsWith(root + sep) && file !== resolve(root, 'index.html')) { res.writeHead(403); res.end('Forbidden'); return; }
  try {
    await stat(file);
    res.writeHead(200, { 'content-type': mime[extname(file)] || 'application/octet-stream', 'cache-control': 'no-cache' });
    res.end(await readFile(file));
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }); res.end('Not found');
  }
}).listen(port, host, () => console.log(`Daily Briefing running at http://${host === '127.0.0.1' ? '127.0.0.1' : host}:${port}`));

