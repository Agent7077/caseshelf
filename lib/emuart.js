// Cover art for PS2 and GameCube games. Sources, best first:
//   1. an image next to the game file, or in the emulator's own covers folder (never overwritten, never cached)
//   2. GameTDB, looked up by the disc's exact ID (PS2 serial or GameCube game ID)
//   3. the libretro thumbnail library, looked up by the file name (works for Redump-style names)
//   4. SteamGridDB by title, if you added a key (handled in art.js)
const fs = require('fs'), path = require('path'), os = require('os');
const HOME = os.homedir();
const exists = p => { try { fs.accessSync(p); return true; } catch { return false; } };
const IMG = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };
const stem = f => path.basename(f, path.extname(f));

function firstImage(dirs, names) {
  for (const d of dirs) for (const n of names) for (const e of Object.keys(IMG)) { const p = path.join(d, n + e); if (exists(p)) return p; }
  return null;
}
// covers PCSX2 and Dolphin may already have downloaded (best effort, these vary by version and install)
function emulatorCoverDirs(g) {
  const docs = path.join(HOME, 'Documents'), appdata = process.env.APPDATA || path.join(HOME, 'AppData', 'Roaming');
  if (g.platform === 'ps2') return [path.join(docs, 'PCSX2', 'covers'), path.join(appdata, 'PCSX2', 'covers')];
  if (g.platform === 'gc') return [path.join(appdata, 'Dolphin Emulator', 'Cache', 'GameCovers'), path.join(docs, 'Dolphin Emulator', 'Cache', 'GameCovers')];
  return [];
}
function localArt(g) {
  const s = stem(g.file);
  let f = firstImage([path.dirname(g.file)], [s, s + '-cover', s + '_cover', s + '.cover']);
  if (!f) f = firstImage(emulatorCoverDirs(g), [g.serial, g.gameId, g.gameId && g.gameId.slice(0, 4), g.title, s].filter(Boolean));
  if (!f) return null;
  try { return { buf: fs.readFileSync(f), mime: IMG[path.extname(f).toLowerCase()] }; } catch { return null; }
}

// GameTDB region folders, in the order worth trying
const PS2_REGION = { SLUS: ['US'], SCUS: ['US'], SLES: ['EN', 'DE', 'FR', 'ES', 'IT'], SCES: ['EN', 'DE', 'FR', 'ES', 'IT'], SLED: ['EN'], SCED: ['EN'],
  SLPM: ['JA'], SLPS: ['JA'], SCPS: ['JA'], SCAJ: ['JA'], SLAJ: ['JA'], SLKA: ['KO'], SCKA: ['KO'] };
const GC_REGION = { E: ['US'], P: ['EN', 'DE', 'FR', 'ES', 'IT'], J: ['JA'], K: ['KO'], D: ['DE', 'EN'], F: ['FR', 'EN'], S: ['ES', 'EN'], I: ['IT', 'EN'], U: ['AU', 'EN'], X: ['EN'], Y: ['EN'], Z: ['EN'] };
const uniq = a => [...new Set(a)];
function gametdbUrls(g) {
  if (g.platform === 'ps2' && g.serial) {
    const regions = uniq([...(PS2_REGION[g.serial.slice(0, 4)] || []), 'US', 'EN', 'JA']).slice(0, 5);
    return regions.map(r => `https://art.gametdb.com/ps2/cover/${r}/${g.serial}.jpg`);
  }
  if (g.platform === 'gc' && g.gameId) {   // GameCube discs live in GameTDB's Wii database
    const regions = uniq([...(GC_REGION[g.gameId[3]] || []), 'US', 'EN', 'JA']).slice(0, 5);
    return regions.map(r => `https://art.gametdb.com/wii/cover/${r}/${g.gameId}.png`);
  }
  return [];
}
const LIBRETRO = { ps2: 'Sony - PlayStation 2', gc: 'Nintendo - GameCube' };
function libretroUrls(g) {
  const base = stem(g.file).replace(/[&*\/:`<>?\\|]/g, '_');   // libretro swaps these characters for underscores
  const names = /[(\[]/.test(base) ? [base] : [base + ' (USA)', base + ' (Europe)', base + ' (Japan)'];
  return names.map(n => `https://thumbnails.libretro.com/${encodeURIComponent(LIBRETRO[g.platform])}/Named_Boxarts/${encodeURIComponent(n)}.png`);
}
module.exports = { localArt, gametdbUrls, libretroUrls, firstImage, IMG, stem };
