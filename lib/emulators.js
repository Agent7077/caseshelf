// PS2 and GameCube support: finds game files in the folders you choose,
// and reads each disc's ID. The games themselves are started by RetroArch (see retroarch.js).
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { spawn } = require('child_process');
const exists = p => { try { fs.accessSync(p); return true; } catch { return false; } };

const PLATFORMS = {
  ps2: { name: 'PS2', dirsKey: 'ps2Dirs',
    exts: new Set(['.iso', '.chd', '.cso', '.zso', '.gz', '.mdf', '.nrg', '.isz']) },
  gc: { name: 'GameCube', dirsKey: 'gcDirs',
    exts: new Set(['.iso', '.gcm', '.gcz', '.ciso', '.rvz', '.wia']) }
};
const MAX_FILES = 6000, MAX_DEPTH = 4;
const splitDirs = v => String(v || '').split(/[;\n]+/).map(s => s.trim()).filter(Boolean);

function walk(dir, depth, out) {
  if (depth < 0 || out.length > MAX_FILES) return;
  let ents; try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
  for (const e of ents) {
    if (e.name.startsWith('.')) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, depth - 1, out); else if (e.isFile()) out.push(p);
  }
}
function readAt(fd, pos, len) {
  const b = Buffer.alloc(len), n = fs.readSync(fd, b, 0, len, pos);
  return b.subarray(0, n);
}
function withFile(file, fn) {
  let fd; try { fd = fs.openSync(file, 'r'); return fn(fd); } catch { return null; } finally { if (fd !== undefined) try { fs.closeSync(fd); } catch {} }
}

// ---------- PS2: the serial lives in SYSTEM.CNF inside the ISO9660 image ----------
const SERIAL_RE = /\b((?:SL|SC|PB|PA|TC|CF|PS)[A-Z]{2})[-_ ]?(\d{3})[._]?(\d{2})\b/i;
const serialFromName = n => { const m = path.basename(n).match(SERIAL_RE); return m ? `${m[1].toUpperCase()}-${m[2]}${m[3]}` : ''; };
const isGcMagic = h => h.length >= 0x20 && h.readUInt32BE(0x1c) === 0xc2339f3d;
const isWiiMagic = h => h.length >= 0x20 && h.readUInt32BE(0x18) === 0x5d1c9ea3;

function ps2IsoSerial(fd) {
  const pvd = readAt(fd, 16 * 2048, 2048);
  if (pvd.length < 2048 || pvd.toString('latin1', 1, 6) !== 'CD001') return '';
  const lba = pvd.readUInt32LE(158), len = Math.min(pvd.readUInt32LE(166), 65536);
  const dir = readAt(fd, lba * 2048, len);
  for (let off = 0; off < dir.length;) {
    const rl = dir[off];
    if (!rl) { off = (Math.floor(off / 2048) + 1) * 2048; continue; }   // records never straddle a sector
    const nl = dir[off + 32], name = dir.toString('latin1', off + 33, off + 33 + nl);
    if (/^SYSTEM\.CNF/i.test(name)) {
      const cnf = readAt(fd, dir.readUInt32LE(off + 2) * 2048, 2048).toString('latin1');
      const m = cnf.match(/BOOT2\s*=\s*cdrom0?:\\?([A-Z]{4})[_-](\d{3})\.(\d{2})/i);
      return m ? `${m[1].toUpperCase()}-${m[2]}${m[3]}` : '';
    }
    off += rl;
  }
  return '';
}
function ps2Info(file, ext) {
  if (ext === '.iso') {
    const r = withFile(file, fd => {
      const h = readAt(fd, 0, 0x40);
      if (isGcMagic(h) || isWiiMagic(h)) return { skip: true };   // a Nintendo disc in the PS2 folder
      return { serial: ps2IsoSerial(fd) };
    });
    if (r && r.skip) return null;
    return { serial: (r && r.serial) || serialFromName(file) };
  }
  return { serial: serialFromName(file) };   // compressed images cannot be read here, so use the file name
}

// ---------- GameCube: the disc header holds the game ID, magic number and internal name ----------
function gcInfo(file, ext) {
  const base = ext === '.ciso' ? 0x8000 : ext === '.rvz' || ext === '.wia' ? 0x58 : 0;
  const h = ext === '.gcz' ? null : withFile(file, fd => readAt(fd, base, 0x60));
  if (!h || h.length < 0x40) return ext === '.iso' || ext === '.gcm' ? null : { gameId: '', name: '' };
  const wii = isWiiMagic(h), gc = isGcMagic(h);
  if (wii) return null;
  if (!gc) return ext === '.iso' || ext === '.gcm' ? null : { gameId: '', name: '' };   // compressed formats: keep, but no ID
  const id = h.toString('latin1', 0, 6);
  return { gameId: /^[A-Z0-9]{6}$/.test(id) ? id : '', name: h.toString('latin1', 0x20, 0x60).split('\0')[0].trim() };
}

function tidy(raw) {
  const disc = (raw.match(/\((?:Disc|Disk|CD)\s*(\d+)(?:\s*of\s*\d+)?\)/i) || [])[1];
  let t = raw.replace(/\s*[\(\[][^\)\]]*[\)\]]/g, '').replace(/_+/g, ' ').replace(/\s+/g, ' ').trim();
  t = t.replace(/^(.+), (The|A|An)\b/i, '$2 $1');   // "Legend of Zelda, The" -> "The Legend of Zelda"
  if (disc) t += ` (Disc ${disc})`;
  return t || raw;
}
const cleanTitle = file => tidy(path.basename(file, path.extname(file)));
const size = n => n >= 2 ** 30 ? (n / 2 ** 30).toFixed(1) + ' GB' : Math.max(1, Math.round(n / 2 ** 20)) + ' MB';
const hash = s => crypto.createHash('sha1').update(s).digest('hex').slice(0, 12);

const cache = new Map();   // path+size+mtime -> info, so a rescan does not re-read every disc
function scanEmulated(cfg) {
  const out = [];
  for (const [plat, P] of Object.entries(PLATFORMS)) {
    const seen = new Set();
    for (const dir of splitDirs(cfg[P.dirsKey])) {
      const files = []; walk(dir, MAX_DEPTH, files);
      for (const f of files) {
        const ext = path.extname(f).toLowerCase();
        if (!P.exts.has(ext) || seen.has(f)) continue;
        seen.add(f);
        let st; try { st = fs.statSync(f); } catch { continue; }
        const key = `${plat}|${f}|${st.size}|${st.mtimeMs}`;
        let info = cache.get(key);
        if (info === undefined) { info = plat === 'ps2' ? ps2Info(f, ext) : gcInfo(f, ext); cache.set(key, info); }
        if (!info) continue;
        let title = cleanTitle(f);
        if (plat === 'gc' && info.name && /^[A-Z0-9]{6}$/.test(title)) title = info.name;   // file named after its ID
        out.push({
          id: plat + ':' + hash(f), store: plat, platform: plat, title, installed: true, where: 'local', alsoOn: [], genres: [],
          serial: info.serial || '', gameId: info.gameId || '', file: f,
          desc: `Plays in ${P.emu}. File: ${path.basename(f)} (${size(st.size)}).`,
          launch: { type: 'emu', platform: plat, rom: f }
        });
      }
    }
  }
  return out;
}

// ---------- helpers shared with the RetroArch launcher (all emulators run through RetroArch) ----------
function runDetached(cmd, args, name) {
  return new Promise(res => {
    let c;
    try { c = spawn(cmd, args, { detached: true, stdio: 'ignore', cwd: path.isAbsolute(cmd) ? path.dirname(cmd) : undefined }); }
    catch (e) { return res({ msg: `Could not start ${name}: ${e.message}` }); }
    c.once('error', e => res({ msg: `Could not start ${name} (${e.code || e.message}).` }));
    setTimeout(() => { c.unref(); res({}); }, 600);
  });
}
module.exports = { PLATFORMS, scanEmulated, ps2Info, gcInfo, cleanTitle, serialFromName,
  tidy, walk, splitDirs, hash, size, exists, runDetached };
