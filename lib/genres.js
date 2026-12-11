// Genres come from the Steam store (appdetails). Non-Steam games are matched to a Steam
// store page by exact title. Results are cached on disk, so each game is looked up once.
const fs = require('fs'), path = require('path');
const norm = t => t.toLowerCase().replace(/[™®©]/g, '').replace(/[^a-z0-9]/g, '');
const keyOf = g => g.appid ? 'steam:' + g.appid : 't:' + norm(g.title);
const sleep = ms => new Promise(r => setTimeout(r, ms));
let file, cache = {}, queue = [], running = false, notify = () => {};

function init(dir, cb) {
  file = path.join(dir, 'genres.json');
  try { cache = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { cache = {}; }
  notify = cb;
}
async function getJson(url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (r.status === 429 || r.status === 403) throw new Error('rate');
  if (!r.ok) throw new Error('http');
  const j = await r.json();
  if (j === null) throw new Error('rate');
  return j;
}
const clean = t => (t || '').replace(/<[^>]*>/g, '').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();
const entry = v => Array.isArray(v) ? { g: v, d: '' } : v;   // older caches stored a bare genre list
async function lookup(g) {
  let id = g.appid;
  if (!id) {
    const r = await getJson('https://store.steampowered.com/api/storesearch/?cc=us&l=en&term=' + encodeURIComponent(g.title));
    const hit = (r.items || []).find(i => norm(i.name) === norm(g.title));
    id = hit && hit.id;
  }
  if (!id) return { g: [], d: '' };
  const r = await getJson(`https://store.steampowered.com/api/appdetails?appids=${id}&filters=genres,short_description&l=english`);
  const d = r[id] && r[id].success && r[id].data;
  return { g: d && d.genres ? d.genres.map(x => x.description) : [], d: d ? clean(d.short_description) : '' };
}
function attach(games) {
  const byKey = new Map();
  for (const g of games) {
    if (g.platform) { g.genres = g.genres || []; continue; }   // emulated games have no Steam store page
    const k = keyOf(g);
    if (!byKey.has(k)) byKey.set(k, { game: g, ids: [] });
    byKey.get(k).ids.push(g.id);
    if (cache[k]) { const e = entry(cache[k]); g.genres = e.g; if (e.d) g.desc = e.d; }
  }
  // look up anything new, plus older entries that have genres but no description yet
  queue = [...byKey].filter(([k]) => !(k in cache) || (Array.isArray(cache[k]) && cache[k].length)).map(([k, v]) => ({ k, game: v.game, ids: v.ids }));
  run();
  return games;
}
async function run() {
  if (running) return; running = true;
  while (queue.length) {
    const it = queue.shift();
    try {
      const r = await lookup(it.game);
      cache[it.k] = r;
      try { fs.writeFileSync(file, JSON.stringify(cache)); } catch {}
      if (r.g.length || r.d) notify(it.ids, r.g, r.d);
    } catch (e) {
      if (e.message === 'rate') { queue.unshift(it); await sleep(65000); continue; }   // Steam allows roughly 200 calls per 5 minutes
    }
    await sleep(1600);
  }
  running = false;
}
module.exports = { init, attach };
