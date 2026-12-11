const fs = require('fs'), path = require('path');
const { execFile } = require('child_process');
const { scanEmulated } = require('./emulators');
const { scanRetro } = require('./retroarch');

const ok = p => { try { fs.accessSync(p); return true; } catch { return false; } };
const json = p => { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return null; } };
const text = p => { try { return fs.readFileSync(p, 'utf8'); } catch { return ''; } };
const ls = (d, re) => { try { return fs.readdirSync(d).filter(f => re.test(f)).map(f => path.join(d, f)); } catch { return []; } };
const run = (c, a) => new Promise(r => execFile(c, a, { windowsHide: true }, (e, o) => r(e ? '' : o)));
const vdf = (s, k) => (s.match(new RegExp('"' + k + '"\\s+"([^"]*)"', 'i')) || [])[1];

async function steam() {
  const roots = ['C:\\Program Files (x86)\\Steam'];
  const m = (await run('reg', ['query', 'HKCU\\Software\\Valve\\Steam', '/v', 'SteamPath'])).match(/SteamPath\s+REG_SZ\s+(.+)/);
  if (m) roots.unshift(m[1].trim().replace(/\//g, '\\'));
  const libs = new Set();
  for (const r of roots.filter(ok)) {
    libs.add(r);
    for (const m of text(path.join(r, 'steamapps', 'libraryfolders.vdf')).matchAll(/"path"\s+"([^"]+)"/g)) libs.add(m[1].replace(/\\\\/g, '\\'));
  }
  const out = [], seen = new Set();
  for (const l of libs) for (const f of ls(path.join(l, 'steamapps'), /^appmanifest_\d+\.acf$/)) {
    const s = text(f), id = vdf(s, 'appid'), name = vdf(s, 'name');
    if (!id || !name || seen.has(id) || /steamworks common/i.test(name)) continue;
    seen.add(id);
    out.push({ id: 'steam:' + id, store: 'steam', appid: id, title: name, installed: true, launch: { type: 'uri', uri: 'steam://rungameid/' + id } });
  }
  return out;
}

// Whole Steam account (needs a Web API key + SteamID64). Games not installed here open
// their Steam page, where Steam offers Install or Stream if another PC on your network has them.
async function steamOwned(cfg, have) {
  const none = { list: [], stats: {} };
  if (!cfg.steamApiKey || !cfg.steamId) return none;
  try {
    const r = await fetch(`https://api.steampowered.com/IPlayerService/GetOwnedGames/v1/?key=${cfg.steamApiKey}&steamid=${cfg.steamId}&include_appinfo=1&include_played_free_games=1&format=json`);
    const games = (await r.json()).response.games || [], stats = {};
    for (const g of games) stats[g.appid] = { playtime: g.playtime_forever || 0, lastPlayed: (g.rtime_last_played || 0) * 1000 };
    return { stats, list: games.filter(g => !have.has(String(g.appid))).map(g => ({
      id: 'steam:' + g.appid, store: 'steam', appid: String(g.appid), title: g.name, installed: false,
      playtime: stats[g.appid].playtime, lastPlayed: stats[g.appid].lastPlayed,
      launch: { type: 'uri', uri: 'steam://nav/games/details/' + g.appid } })) };
  } catch { return none; }
}

async function epic() {
  const out = [];
  for (const f of ls('C:\\ProgramData\\Epic\\EpicGamesLauncher\\Data\\Manifests', /\.item$/)) {
    const j = json(f);
    if (!j || !j.DisplayName || j.bIsIncompleteInstall) continue;
    if (j.AppCategories && !j.AppCategories.includes('games')) continue;
    out.push({ id: 'epic:' + j.AppName, store: 'epic', title: j.DisplayName, installed: true,
      launch: { type: 'uri', uri: `com.epicgames.launcher://apps/${j.CatalogNamespace}%3A${j.CatalogItemId}%3A${j.AppName}?action=launch&silent=true` } });
  }
  return out;
}

async function gog() {
  const o = await run('reg', ['query', 'HKLM\\SOFTWARE\\WOW6432Node\\GOG.com\\Games', '/s']);
  const out = []; let cur = null;
  const push = () => { if (cur && cur.gameName && cur.exe) out.push({ id: 'gog:' + cur.gameID, store: 'gog', title: cur.gameName, installed: true,
    launch: { type: 'exe', path: cur.exe, cwd: cur.path } }); };
  for (const line of o.split(/\r?\n/)) {
    if (line.startsWith('HKEY_')) { push(); cur = {}; continue; }
    const m = line.match(/^\s+(\w+)\s+REG_\w+\s+(.*)$/);
    if (m && cur) cur[m[1]] = m[2].trim();
  }
  push();
  return out;
}

async function amazon() {
  const f = path.join(process.env.LOCALAPPDATA || '', 'Amazon Games', 'Data', 'Games', 'Sql', 'GameInstallInfo.sqlite');
  if (!ok(f)) return [];
  try {
    const SQL = await require('sql.js')();
    const db = new SQL.Database(fs.readFileSync(f));
    const r = db.exec('SELECT Id, ProductTitle FROM DbSet WHERE Installed = 1');
    return (r[0] ? r[0].values : []).map(([id, t]) => ({ id: 'amazon:' + id, store: 'amazon', title: t, installed: true,
      launch: { type: 'uri', uri: 'amazon-games://play/' + id } }));
  } catch { return []; }
}

const norm = t => t.toLowerCase().replace(/[™®©]/g, '').replace(/[^a-z0-9]/g, '');
// One case per title: an installed copy wins over an owned-but-not-installed one.
function dedupe(list) {
  const m = new Map();
  for (const g of list) {
    const k = (g.platform || 'pc') + ':' + (g.system || '') + ':' + norm(g.title), e = m.get(k);   // a PS2 game never merges with a PC game of the same name
    if (!e) { m.set(k, { ...g, alsoOn: [] }); continue; }
    if (!e.installed && g.installed) {
      const also = new Set(e.alsoOn); if (e.store !== g.store) also.add(e.store); also.delete(g.store);
      m.set(k, { ...g, alsoOn: [...also], genres: g.genres || e.genres, playtime: g.playtime ?? e.playtime, lastPlayed: g.lastPlayed ?? e.lastPlayed });
    } else {
      if (g.store !== e.store && !e.alsoOn.includes(g.store)) e.alsoOn.push(g.store);
      if (e.playtime == null && g.playtime != null) { e.playtime = g.playtime; e.lastPlayed = g.lastPlayed; }
    }
  }
  return [...m.values()].sort((a, b) => a.title.localeCompare(b.title));
}

async function scanAll(cfg) {
  const [s, e, g, a] = await Promise.all([steam(), epic(), gog(), amazon()]);
  const installed = [...s, ...e, ...g, ...a];
  const owned = await steamOwned(cfg, new Set(installed.filter(x => x.appid).map(x => x.appid)));
  for (const g of installed) { const st = g.appid && owned.stats[g.appid]; if (st) { g.playtime = st.playtime; g.lastPlayed = st.lastPlayed; } }
  return dedupe([...installed, ...scanEmulated(cfg), ...scanRetro(cfg), ...owned.list]);
}
module.exports = { scanAll, dedupe };
