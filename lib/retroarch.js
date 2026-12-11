// RetroArch support. Two ways to get games onto the shelf:
//   1. RetroArch's own playlists (the lists it builds when you scan content), read automatically
//   2. ROM folders you choose in Settings, sorted into systems by file type and folder name
// Each game is started with  retroarch [-f] -L <core> <game>, using the core RetroArch's playlist names,
// or a sensible default core for that system, or one you pick in Settings.
const fs = require('fs'), path = require('path'), os = require('os');
const E = require('./emulators');
const art = require('./emuart');
const { exists, tidy, walk, splitDirs, hash, size } = E;
const HOME = os.homedir();
const LIB_EXT = '.dll';

// id is what you use in the "core overrides" setting. thumb is the libretro database name (also the thumbnail folder).
const S = (id, short, thumb, exts, folders, cores) => ({ id, short, thumb, exts, folders, cores });
const SYSTEMS = [
  S('nes', 'NES', 'Nintendo - Nintendo Entertainment System', ['.nes', '.unf', '.unif'], /^(nes|famicom|fc|nintendo entertainment system)$/i, ['mesen', 'nestopia', 'fceumm']),
  S('fds', 'Famicom Disk System', 'Nintendo - Family Computer Disk System', ['.fds', '.qd'], /^(fds|famicom disk system)$/i, ['mesen', 'nestopia', 'fceumm']),
  S('snes', 'SNES', 'Nintendo - Super Nintendo Entertainment System', ['.sfc', '.smc', '.swc', '.fig', '.bs'], /^(snes|sfc|super famicom|super nintendo.*)$/i, ['snes9x', 'bsnes', 'bsnes_hd_beta', 'mesen-s']),
  S('n64', 'Nintendo 64', 'Nintendo - Nintendo 64', ['.n64', '.z64', '.v64', '.ndd'], /^(n64|nintendo ?64)$/i, ['mupen64plus_next', 'parallel_n64']),
  S('gb', 'Game Boy', 'Nintendo - Game Boy', ['.gb'], /^(gb|game ?boy)$/i, ['gambatte', 'sameboy', 'mgba', 'tgbdual']),
  S('gbc', 'Game Boy Color', 'Nintendo - Game Boy Color', ['.gbc'], /^(gbc|game ?boy ?color)$/i, ['gambatte', 'sameboy', 'mgba', 'tgbdual']),
  S('gba', 'Game Boy Advance', 'Nintendo - Game Boy Advance', ['.gba'], /^(gba|game ?boy ?advance)$/i, ['mgba', 'vba_next', 'vbam', 'gpsp']),
  S('nds', 'Nintendo DS', 'Nintendo - Nintendo DS', ['.nds', '.dsi'], /^(nds|ds|nintendo ?ds)$/i, ['melonds', 'desmume', 'melondsds']),
  S('genesis', 'Genesis / Mega Drive', 'Sega - Mega Drive - Genesis', ['.gen', '.smd'], /^(genesis|mega ?drive|megadrive|md|gen)$/i, ['genesis_plus_gx', 'picodrive', 'blastem']),
  S('sms', 'Master System', 'Sega - Master System - Mark III', ['.sms'], /^(sms|master ?system|mark ?iii)$/i, ['genesis_plus_gx', 'smsplus', 'picodrive']),
  S('gg', 'Game Gear', 'Sega - Game Gear', ['.gg'], /^(gg|game ?gear)$/i, ['genesis_plus_gx', 'smsplus']),
  S('segacd', 'Sega CD', 'Sega - Mega-CD - Sega CD', [], /^(sega ?cd|mega ?cd|segacd|megacd)$/i, ['genesis_plus_gx', 'picodrive']),
  S('saturn', 'Saturn', 'Sega - Saturn', [], /^(saturn|sega ?saturn)$/i, ['mednafen_saturn', 'yabasanshiro', 'kronos', 'yabause']),
  S('dreamcast', 'Dreamcast', 'Sega - Dreamcast', ['.gdi', '.cdi'], /^(dreamcast|dc)$/i, ['flycast']),
  S('psx', 'PlayStation', 'Sony - PlayStation', ['.pbp', '.ecm'], /^(psx|ps1|psone|playstation|sony playstation)$/i, ['swanstation', 'pcsx_rearmed', 'mednafen_psx_hw', 'mednafen_psx']),
  S('psp', 'PSP', 'Sony - PlayStation Portable', [], /^(psp|playstation portable)$/i, ['ppsspp']),
  S('pce', 'PC Engine', 'NEC - PC Engine - TurboGrafx 16', ['.pce', '.sgx'], /^(pce|pc ?engine|turbografx.*|tg16)$/i, ['mednafen_pce_fast', 'mednafen_pce', 'mednafen_supergrafx']),
  // PS2 and GameCube games come from their own folders (see emulators.js) but run in these cores
  S('ps2', 'PS2', 'Sony - PlayStation 2', [], /^(ps2|playstation ?2)$/i, ['pcsx2', 'play']),
  S('gc', 'GameCube', 'Nintendo - GameCube', [], /^(gc|gamecube|game ?cube)$/i, ['dolphin']),
  S('a2600', 'Atari 2600', 'Atari - 2600', ['.a26'], /^(atari ?2600|a2600|2600)$/i, ['stella', 'stella2014']),
  S('a7800', 'Atari 7800', 'Atari - 7800', ['.a78'], /^(atari ?7800|a7800|7800)$/i, ['prosystem']),
  S('lynx', 'Atari Lynx', 'Atari - Lynx', ['.lnx'], /^(lynx|atari ?lynx)$/i, ['handy', 'mednafen_lynx']),
  S('ngp', 'Neo Geo Pocket', 'SNK - Neo Geo Pocket Color', ['.ngp', '.ngc'], /^(ngp|ngpc|neo ?geo ?pocket.*)$/i, ['mednafen_ngp', 'race']),
  S('ws', 'WonderSwan', 'Bandai - WonderSwan', ['.ws', '.wsc'], /^(ws|wsc|wonderswan.*)$/i, ['mednafen_wswan'])
];
const BY_ID = new Map(SYSTEMS.map(s => [s.id, s])), BY_THUMB = new Map(SYSTEMS.map(s => [s.thumb, s]));
const BY_EXT = new Map(); for (const s of SYSTEMS) for (const e of s.exts) BY_EXT.set(e, s);
// file types that could belong to several systems: these only count when the folder name says which one
const AMBIG = new Set(['.zip', '.7z', '.bin', '.cue', '.chd', '.iso', '.m3u', '.cso', '.md']);
// folders for the PS2 and GameCube settings, which are scanned separately (see emulators.js)
const OTHER = /^(ps2|playstation ?2|gc|gamecube|game ?cube|wii)$/i;

// ---------- finding RetroArch and reading its settings ----------
const tok = (v, exeDir) => {   // RetroArch writes ":" for "the program's own folder" and "~" for home
  v = String(v || '').trim().replace(/^"|"$/g, '');
  if (!v || v === 'default') return '';
  if (v[0] === ':' && exeDir) v = path.join(exeDir, v.slice(1));
  else if (v[0] === '~') v = path.join(HOME, v.slice(1));
  return v;
};
function parseCfg(file) {
  const out = {};
  let t = ''; try { t = fs.readFileSync(file, 'utf8'); } catch { return out; }
  for (const line of t.split(/\r?\n/)) { const m = line.match(/^\s*([a-z0-9_]+)\s*=\s*"?(.*?)"?\s*$/i); if (m) out[m[1]] = m[2]; }
  return out;
}
function detect() {
  const pf = [process.env.ProgramFiles, process.env['ProgramFiles(x86)']].filter(Boolean), la = process.env.LOCALAPPDATA, ad = process.env.APPDATA;
  const dirs = [...pf.flatMap(b => [path.join(b, 'RetroArch'), path.join(b, 'RetroArch-Win64'), path.join(b, 'Steam/steamapps/common/RetroArch')]),
    'C:\\RetroArch-Win64', 'C:\\RetroArch', ad && path.join(ad, 'RetroArch'), la && path.join(la, 'Programs', 'RetroArch'), path.join(HOME, 'RetroArch'), path.join(HOME, 'RetroArch-Win64')].filter(Boolean);
  for (const d of dirs) { const f = path.join(d, 'retroarch.exe'); if (exists(f)) return { cmd: f, pre: [], label: f }; }
  return null;
}
let memo = { key: '', at: 0, val: null };
function resolveRetro(cfg, fresh) {
  const set = (cfg.retroarchPath || '').trim();
  if (!fresh && memo.val && memo.key === set && Date.now() - memo.at < 15000) return memo.val;
  let base;
  if (set) base = exists(set) ? { cmd: set, pre: [], label: set } : { error: `RetroArch was not found at ${set}. Check its path in Settings.` };
  else base = detect() || { error: 'CaseShelf could not find RetroArch. Set its program in Settings.' };
  if (!base.error) {
    const exeDir = path.isAbsolute(base.cmd) ? path.dirname(base.cmd) : '';
    const cfgFiles = [exeDir && path.join(exeDir, 'retroarch.cfg'), process.env.APPDATA && path.join(process.env.APPDATA, 'RetroArch', 'retroarch.cfg')].filter(Boolean);
    const cfgFile = cfgFiles.find(exists), conf = cfgFile ? parseCfg(cfgFile) : {};
    const configDir = cfgFile ? path.dirname(cfgFile) : exeDir || path.join(process.env.APPDATA || HOME, 'RetroArch');
    base.exeDir = exeDir; base.configDir = configDir;
    base.playlistDir = tok(conf.playlist_directory, exeDir) || path.join(configDir, 'playlists');
    base.thumbDir = tok(conf.thumbnails_directory, exeDir) || path.join(configDir, 'thumbnails');
    base.coreDirs = [...new Set([tok(conf.libretro_directory, exeDir), path.join(configDir, 'cores'), exeDir && path.join(exeDir, 'cores')].filter(Boolean))].filter(exists);
  }
  memo = { key: set, at: Date.now(), val: base };
  return base;
}

// ---------- reading playlists ----------
function playlistGames(ra, cfg) {
  const out = [];
  let names; try { names = fs.readdirSync(ra.playlistDir); } catch { return out; }
  const skipPs2 = splitDirs(cfg.ps2Dirs).length > 0, skipGc = splitDirs(cfg.gcDirs).length > 0;
  for (const n of names) {
    if (!/\.lpl$/i.test(n) || /^content_.*(history|favorites)\.lpl$/i.test(n)) continue;   // history and favorites repeat other playlists
    let j; try { j = JSON.parse(fs.readFileSync(path.join(ra.playlistDir, n), 'utf8')); } catch { continue; }   // very old text playlists are skipped
    if (!j || !Array.isArray(j.items)) continue;
    for (const it of j.items.slice(0, 20000)) {
      if (!it || !it.path) continue;
      const db = String(it.db_name || n).replace(/\.lpl$/i, '');
      if ((skipPs2 && /^Sony - PlayStation 2$/i.test(db)) || (skipGc && /^Nintendo - GameCube$/i.test(db))) continue;
      const rom = tok(it.path, ra.exeDir), file = rom.split('#')[0];   // "game.zip#game.nes" points inside an archive
      if (!exists(file)) continue;
      const sys = BY_THUMB.get(db) || null, label = it.label || path.basename(file, path.extname(file));
      const coreHint = it.core_path && it.core_path !== 'DETECT' ? it.core_path : j.default_core_path && j.default_core_path !== 'DETECT' ? j.default_core_path : '';
      out.push(game({ rom, file, title: tidy(label), sys, sysName: sys ? sys.short : db, thumbSys: db, thumbName: label, coreHint }));
    }
  }
  return out;
}
function game({ rom, file, title, sys, sysName, thumbSys, thumbName, coreHint }) {
  let st = null; try { st = fs.statSync(file); } catch {}
  return {
    id: 'retro:' + hash(rom + '|' + thumbSys), store: 'retro', platform: 'retro', system: sysName, title, installed: true, where: 'local', alsoOn: [],
    genres: [sysName],   // systems share the genre filter, so G (or X on a gamepad) steps through them
    file, thumbSys, thumbName, desc: `${sysName}. Plays in RetroArch. File: ${path.basename(file)}${st ? ` (${size(st.size)})` : ''}.`,
    launch: { type: 'retro', rom, sysId: sys ? sys.id : '', sysName, coreHint: coreHint || '' }
  };
}

// ---------- scanning ROM folders ----------
function folderSystem(file, root) {
  let d = path.dirname(file);
  for (;;) {
    const name = path.basename(d);
    if (OTHER.test(name)) return 'skip';
    const s = SYSTEMS.find(x => x.folders.test(name) && x.id !== 'ps2' && x.id !== 'gc'); if (s) return s;
    if (d === root || path.dirname(d) === d) return null;
    d = path.dirname(d);
  }
}
function folderGames(cfg) {
  const out = [], seen = new Set();
  for (const root of splitDirs(cfg.retroDirs)) {
    const files = []; walk(root, 5, files);
    for (const f of files) {
      if (seen.has(f)) continue;
      const ext = path.extname(f).toLowerCase(), fsys = folderSystem(f, root);
      if (fsys === 'skip') continue;
      const sys = BY_EXT.get(ext) || (AMBIG.has(ext) ? fsys : null);
      if (!sys) continue;
      if (ext === '.bin' && exists(f.slice(0, -4) + '.cue')) continue;   // that is the data track of a CD image, not a game
      seen.add(f);
      const stem = path.basename(f, path.extname(f));
      out.push(game({ rom: f, file: f, title: tidy(stem), sys, sysName: sys.short, thumbSys: sys.thumb, thumbName: stem, coreHint: '' }));
    }
  }
  return out;
}
function scanRetro(cfg) {
  const ra = resolveRetro(cfg, true);
  const lists = ra.error ? [] : playlistGames(ra, cfg), have = new Set(lists.map(g => g.file));
  return [...lists, ...folderGames(cfg).filter(g => !have.has(g.file))];   // a game in both places shows once, with the playlist's name
}

// ---------- cores and launching ----------
const coreName = n => { n = String(n).trim().replace(/\.(dll|so|dylib)$/i, ''); return /_libretro$/i.test(n) ? n : n + '_libretro'; };
function overrides(cfg) {
  const m = {};
  for (const part of String(cfg.retroCores || '').split(/[,;\n]+/)) { const [k, v] = part.split('='); if (k && v && k.trim() && v.trim()) m[k.trim().toLowerCase()] = v.trim(); }
  return m;
}
function findCore(names, ra) {
  for (const n of names) for (const d of ra.coreDirs) { const f = path.join(d, coreName(n) + LIB_EXT); if (exists(f)) return f; }
  return null;
}
function pickCore(l, cfg, ra) {
  const sys = BY_ID.get(l.sysId), want = overrides(cfg)[l.sysId];
  if (want) { const p = findCore([want], ra); if (p) return { path: p, name: coreName(want) }; }
  if (l.coreHint) { const p = tok(l.coreHint, ra.exeDir); if (exists(p)) return { path: p, name: path.basename(p) }; }
  if (sys) {
    const p = findCore(sys.cores, ra); if (p) return { path: p, name: path.basename(p) };
  }
  return null;
}
async function launchRetro(l, cfg) {
  const ra = resolveRetro(cfg, true);
  if (ra.error) return { msg: ra.error };
  if (!exists(String(l.rom).split('#')[0])) return { msg: 'That game file is gone. Press R to rescan.' };
  const core = pickCore(l, cfg, ra);
  const args = [...ra.pre, ...(cfg.emuFullscreen !== false ? ['-f'] : []), ...(core ? ['-L', core.path] : []), l.rom];
  const r = await E.runDetached(ra.cmd, args, 'RetroArch');
  if (!r.msg && !core) r.note = l.sysId ? `No ${l.sysName} core found, so RetroArch will ask which one to use.` : 'RetroArch will pick a core for this game.';
  return r;
}
// Is there a core for a console that has its own folder setting (ps2, gc)?
function coreStatus(sysId, cfg) {
  const ra = resolveRetro(cfg);
  if (ra.error) return { ok: false, text: 'Needs RetroArch. ' + ra.error };
  const c = pickCore({ sysId }, cfg, ra), sys = BY_ID.get(sysId);
  if (c) return { ok: true, text: 'Plays in RetroArch with ' + c.name };
  return { ok: false, text: `No ${sys.short} core found. In RetroArch use Online Updater > Core Downloader (${sys.cores.join(' or ')}), or name one under Core choices.` };
}
function retroStatus(cfg) {
  const ra = resolveRetro(cfg, true);
  if (ra.error) return { ok: false, text: ra.error };
  let lists = 0; try { lists = fs.readdirSync(ra.playlistDir).filter(n => /\.lpl$/i.test(n) && !/^content_.*(history|favorites)\.lpl$/i.test(n)).length; } catch {}
  let cores = 0; for (const d of ra.coreDirs) { try { cores += fs.readdirSync(d).filter(n => n.endsWith(LIB_EXT)).length; } catch {} }
  return { ok: true, text: `Found: ${ra.label}. ${lists} playlist${lists === 1 ? '' : 's'}, ${cores} core${cores === 1 ? '' : 's'}.` };
}

// ---------- cover art ----------
const safe = n => String(n).replace(/[&*\/:`<>?\\|]/g, '_');   // libretro swaps these characters for underscores
function localArt(g, cfg) {
  const s = art.stem(g.file);
  let f = art.firstImage([path.dirname(g.file)], [s, s + '-cover', s + '_cover', s + '.cover']);
  if (!f) {   // thumbnails RetroArch has already downloaded (Online Updater > Thumbnails Updater)
    const ra = resolveRetro(cfg);
    if (!ra.error) f = art.firstImage([path.join(ra.thumbDir, safe(g.thumbSys), 'Named_Boxarts')], [safe(g.thumbName), safe(s)]);
  }
  if (!f) return null;
  try { return { buf: fs.readFileSync(f), mime: art.IMG[path.extname(f).toLowerCase()] }; } catch { return null; }
}
function thumbUrls(g) {
  const base = safe(g.thumbName);
  const names = /[(\[]/.test(base) ? [base] : [base + ' (USA)', base + ' (Europe)', base + ' (Japan)', base + ' (World)'];
  return names.map(n => `https://thumbnails.libretro.com/${encodeURIComponent(g.thumbSys)}/Named_Boxarts/${encodeURIComponent(n)}.png`);
}
module.exports = { coreStatus, SYSTEMS, scanRetro, launchRetro, retroStatus, resolveRetro, pickCore, localArt, thumbUrls };
