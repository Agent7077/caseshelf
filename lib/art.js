const fs = require('fs'), path = require('path');
const emuart = require('./emuart');
const retro = require('./retroarch');
const EXT = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };
const MIME = { '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };

async function grab(url, headers) {
  const r = await fetch(url, { headers, signal: AbortSignal.timeout(8000) });
  if (!r.ok) return null;
  const ext = EXT[(r.headers.get('content-type') || '').split(';')[0]];
  return ext ? { buf: Buffer.from(await r.arrayBuffer()), ext } : null;
}

async function sgdb(g, key) {
  const h = { Authorization: 'Bearer ' + key };
  const s = await (await fetch('https://www.steamgriddb.com/api/v2/search/autocomplete/' + encodeURIComponent(g.title), { headers: h })).json();
  const id = s.data && s.data[0] && s.data[0].id; if (!id) return null;
  const r = await (await fetch(`https://www.steamgriddb.com/api/v2/grids/game/${id}?dimensions=600x900&types=static`, { headers: h })).json();
  const u = r.data && r.data[0] && r.data[0].url;
  return u ? grab(u) : null;
}

const toData = f => 'data:' + MIME[path.extname(f)] + ';base64,' + fs.readFileSync(f).toString('base64');

// Returns a data: URL for the portrait cover, or null (the renderer then draws a generated cover).
async function fetchArt(g, cfg, dir) {
  if (g.platform && g.file) {   // art you placed yourself always wins and is read fresh each time
    const l = g.platform === 'retro' ? retro.localArt(g, cfg) : emuart.localArt(g);
    if (l) return 'data:' + l.mime + ';base64,' + l.buf.toString('base64');
  }
  fs.mkdirSync(dir, { recursive: true });
  const base = g.id.replace(/[^\w.-]/g, '_');
  for (const e of Object.values(EXT)) { const f = path.join(dir, base + e); if (fs.existsSync(f)) return toData(f); }
  const tries = [];
  if (g.appid) for (const host of ['cdn.cloudflare.steamstatic.com', 'cdn.akamai.steamstatic.com'])
    for (const n of ['library_600x900_2x.jpg', 'library_600x900.jpg']) tries.push(() => grab(`https://${host}/steam/apps/${g.appid}/${n}`));
  if (g.platform === 'retro' && g.file) for (const u of retro.thumbUrls(g)) tries.push(() => grab(u));
  else if (g.platform && g.file) for (const u of [...emuart.gametdbUrls(g), ...emuart.libretroUrls(g)]) tries.push(() => grab(u));
  if (cfg.steamGridDbKey) tries.push(() => sgdb(g, cfg.steamGridDbKey));
  for (const t of tries) {
    try { const r = await t(); if (r) { const f = path.join(dir, base + r.ext); fs.writeFileSync(f, r.buf); return toData(f); } } catch {}
  }
  return null;
}
module.exports = { fetchArt };
