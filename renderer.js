import * as THREE from './node_modules/three/build/three.module.js';
import { Sound } from './sound.js';
const $ = s => document.querySelector(s);
const STORES = {
  steam: ['Steam', '#1b2838', '#66c0f4'], epic: ['Epic', '#2b2b30', '#f0f0f0'],
  gog: ['GOG', '#46286b', '#c58bff'], amazon: ['Amazon', '#0f3d5e', '#ff9900'],
  ps2: ['PS2', '#10214d', '#7aa7ff'], gc: ['GameCube', '#2a2250', '#b79cff'], retro: ['RetroArch', '#1d2b1d', '#7fdc6a']
};
const EMU_NAME = { ps2: 'RetroArch', gc: 'RetroArch', retro: 'RetroArch' };
const STORE_IDS = ['all', 'steam', 'epic', 'gog', 'amazon', 'retro'], STORE_LABEL = { all: 'All', steam: 'Steam', epic: 'Epic', gog: 'GOG', amazon: 'Amazon', retro: 'RetroArch' };
const STATUS = [['installed', 'Installed'], ['missing', 'Not installed'], ['favs', 'Favorites'], ['hidden', 'Hidden']];
const STATUS_IDS = ['all', ...STATUS.map(x => x[0])], HIDE_GENRES = new Set(['Free To Play', 'Early Access']);
const COLS = 22, ROWS = 3, PER = COLS * ROWS, PITCH = 0.17, ROWH = 1.75, FLOOR = -0.22;
const SHELF_W = COLS * PITCH + 0.3, TOP = ROWS * ROWH + 0.12, MID = (ROWS * ROWH) / 2;
let lib = { favs: {}, hidden: {}, stats: {} }, sort = 'az', flipped = false, lastSel = -1;
try { sort = localStorage.getItem('caseshelf.sort') || 'az'; } catch {}
let all = [], view = [], sel = 0, filter = 'all', status = 'all', genre = 'all', q = '', bp = false, curPage = -1;
const mouse = { x: 0, y: 0 }, artCache = new Map(), live = new Map();

// ---------- procedural textures ----------
function canvasTex(w, h, draw, repeat, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (repeat) t.repeat.set(...repeat); return t;
}
const rnd = (a, b) => a + Math.random() * (b - a);
const woodTex = canvasTex(512, 512, (x, w, h) => {
  x.fillStyle = '#7a5333'; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 280; i++) {
    const y = Math.random() * h, dark = Math.random() < 0.55;
    x.strokeStyle = `rgba(${dark ? '40,22,10' : '170,125,80'},${rnd(0.06, 0.22)})`; x.lineWidth = rnd(0.6, 2.8);
    x.beginPath();
    for (let px = 0; px <= w; px += 16) { const yy = y + Math.sin(px / w * Math.PI * 6 + i) * 3; px ? x.lineTo(px, yy) : x.moveTo(px, yy); }
    x.stroke();
  }
  for (let k = 0; k < 3; k++) { const kx = rnd(60, 450), ky = rnd(40, 470); x.strokeStyle = 'rgba(35,18,8,.35)'; for (let r = 3; r < 16; r += 3) { x.beginPath(); x.ellipse(kx, ky, r * 2.2, r, 0, 0, 7); x.stroke(); } }
}, [2, 1]);
const woodSide = woodTex.clone(); woodSide.rotation = Math.PI / 2; woodSide.center.set(0.5, 0.5); woodSide.repeat.set(1, 1); woodSide.needsUpdate = true;
const carpetTex = canvasTex(512, 512, (x, w, h) => {
  x.fillStyle = '#3d5160'; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 26000; i++) { x.fillStyle = `hsl(202,${rnd(12, 26)}%,${rnd(20, 42)}%)`; x.fillRect(rnd(0, w), rnd(0, h), 2, rnd(2, 5)); }
  x.strokeStyle = 'rgba(255,255,255,.07)'; x.lineWidth = 2;
  for (let a = 0; a < w; a += 64) for (let b = 0; b < h; b += 64) { x.beginPath(); x.moveTo(a + 32, b); x.lineTo(a + 64, b + 32); x.lineTo(a + 32, b + 64); x.lineTo(a, b + 32); x.closePath(); x.stroke(); }
}, [7, 5]);
const wallTex = canvasTex(256, 256, (x, w, h) => {
  x.fillStyle = '#3f5258'; x.fillRect(0, 0, w, h);
  for (let a = 0; a < w; a += 64) { x.fillStyle = 'rgba(255,255,255,.055)'; x.fillRect(a, 0, 32, h); }
  for (let i = 0; i < 5000; i++) { x.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,255,255'},.04)`; x.fillRect(rnd(0, w), rnd(0, h), 2, 2); }
  x.fillStyle = 'rgba(20,30,34,.35)'; for (let a = 16; a < w; a += 64) { for (let b = 8; b < h; b += 32) x.fillRect(a - 1, b, 2, 8); }
}, [12, 5]);
const nightTex = canvasTex(256, 384, (x, w, h) => {
  const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#08102a'); g.addColorStop(1, '#27386b'); x.fillStyle = g; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 70; i++) { x.fillStyle = `rgba(255,255,255,${rnd(0.3, 0.9)})`; x.fillRect(rnd(0, w), rnd(0, h * 0.7), 1.5, 1.5); }
  const m = x.createRadialGradient(180, 80, 4, 180, 80, 50); m.addColorStop(0, '#fffbe8'); m.addColorStop(0.25, '#f4efd2'); m.addColorStop(1, 'rgba(160,190,255,0)');
  x.fillStyle = m; x.beginPath(); x.arc(180, 80, 50, 0, 7); x.fill();
  x.fillStyle = '#05080f'; for (let a = 0; a < w; a += 22) { const bh = rnd(40, 120); x.fillRect(a, h - bh, 20, bh); }
  for (let i = 0; i < 90; i++) { x.fillStyle = Math.random() < 0.7 ? '#ffd27a' : '#9fd0ff'; x.fillRect(rnd(0, w), rnd(h - 110, h - 6), 2, 3); }
}, null);
const dayTex = canvasTex(256, 384, (x, w, h) => {
  const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#5aaeea'); g.addColorStop(0.7, '#bfe4fa'); g.addColorStop(1, '#e8f6ff'); x.fillStyle = g; x.fillRect(0, 0, w, h);
  const sun = x.createRadialGradient(190, 70, 4, 190, 70, 70); sun.addColorStop(0, '#fffef0'); sun.addColorStop(0.2, 'rgba(255,248,200,.9)'); sun.addColorStop(1, 'rgba(255,240,180,0)');
  x.fillStyle = sun; x.beginPath(); x.arc(190, 70, 70, 0, 7); x.fill();
  for (let i = 0; i < 6; i++) { const cx = rnd(10, 240), cy = rnd(40, 190); x.fillStyle = 'rgba(255,255,255,.88)'; for (let k = 0; k < 4; k++) { x.beginPath(); x.arc(cx + k * 14, cy + (k % 2) * -6, rnd(10, 17), 0, 7); x.fill(); } }
  x.fillStyle = '#7bb872'; x.beginPath(); x.moveTo(0, h); for (let px = 0; px <= w; px += 8) x.lineTo(px, h - 120 + Math.sin(px / 38) * 14); x.lineTo(w, h); x.fill();
  for (let a = 10; a < w; a += 58) { const hy = h - rnd(70, 100); x.fillStyle = ['#e9d8bd', '#d9a79a', '#b9cfe0'][Math.floor(rnd(0, 3))]; x.fillRect(a, hy, 34, 30); x.fillStyle = '#9a4b3c'; x.beginPath(); x.moveTo(a - 4, hy); x.lineTo(a + 17, hy - 18); x.lineTo(a + 38, hy); x.fill(); }
  x.fillStyle = '#4f9556'; x.beginPath(); x.moveTo(0, h); for (let px = 0; px <= w; px += 8) x.lineTo(px, h - 48 + Math.sin(px / 24 + 2) * 8); x.lineTo(w, h); x.fill();
  for (let a = 8; a < w; a += 30) { x.fillStyle = '#2f6e3b'; x.beginPath(); x.arc(a + rnd(-4, 4), h - rnd(40, 56), rnd(9, 14), 0, 7); x.fill(); }
}, null);
const curtainTex = canvasTex(128, 64, (x, w, h) => {
  for (let px = 0; px < w; px++) { const l = 0.5 + 0.5 * Math.sin(px / w * Math.PI * 2 * 4); x.fillStyle = `hsl(14,38%,${20 + l * 16}%)`; x.fillRect(px, 0, 1, h); }
}, null);
nightTex.wrapS = nightTex.wrapT = dayTex.wrapS = dayTex.wrapT = THREE.ClampToEdgeWrapping;

// ---------- scene ----------
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0a0f12);
const camera = new THREE.PerspectiveCamera(48, 1, 0.1, 60);
const gl = new THREE.WebGLRenderer({ canvas: $('#c'), antialias: true });
gl.setPixelRatio(Math.min(devicePixelRatio, 2));
gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap;
function resize() { gl.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

const amb = new THREE.AmbientLight(0xffffff, 0.8); scene.add(amb);
const key = new THREE.DirectionalLight(0xffe2b8, 1.8);
key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02;
Object.assign(key.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 0.5, far: 25 });
scene.add(key, key.target);
const moon = new THREE.PointLight(0x8fb0ff, 22, 14, 2); moon.position.set(3.6, 2.8, 0.8); scene.add(moon);
const spot = new THREE.PointLight(0xfff1d6, 10, 7, 2); scene.add(spot);
const acc2 = new THREE.PointLight(0xff3ea5, 0, 10, 2), acc3 = new THREE.PointLight(0x8c5cff, 0, 10, 2); scene.add(acc2, acc3);

let dayMat;
const mat = (o) => new THREE.MeshStandardMaterial(o);
const memo = {}, M = (k, f) => memo[k] || (memo[k] = f());
let room = null, roomTex = [], ctx = {};
function box(w, h, d, m, x, y, z, cast = false) {
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z);
  b.castShadow = cast; b.receiveShadow = true; room.add(b); return b;
}
function plane(w, h, m, x, y, z, ry = 0, rx = 0) {
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); p.position.set(x, y, z); p.rotation.set(rx, ry, 0); p.receiveShadow = true; room.add(p); return p;
}
// textured material with its own repeat (the texture clone is disposed when the place changes)
function tmat(base, rx, ry, { glow, ...o } = {}) {
  const t = base.clone(); t.repeat.set(rx, ry); t.needsUpdate = true; roomTex.push(t);
  const m = mat({ map: t, ...o });
  if (glow) { m.emissive.set(0xffffff); m.emissiveMap = t; m.emissiveIntensity = glow; }
  return m;
}
const BOARD_Y = [...Array(ROWS + 1)].map((_, k) => k * ROWH - 0.04 + (k === ROWS ? 0.12 : 0));
// The bookcase itself: same size in every place, different materials and trim.
function buildShelf(S) {
  const H = TOP - FLOOR, W = SHELF_W, sw = S.sideW || 0.1;
  if (S.back) box(W, H, 0.04, S.back, 0, FLOOR + H / 2, -0.6);
  box(sw, H, 1.2, S.side, -W / 2 + sw / 2, FLOOR + H / 2, 0, true);
  box(sw, H, 1.2, S.side, W / 2 - sw / 2, FLOOR + H / 2, 0, true);
  BOARD_Y.forEach(y => box(W - 0.2, S.boardT || 0.08, 1.15, S.board, 0, y, 0, true));
  box(W - 0.2, 0.18, 1.0, S.kick, 0, FLOOR + 0.09, -0.05);
  if (S.extra) S.extra();
}
function mkWood(base, dk, lt) {
  return canvasTex(512, 512, (x, w, h) => {
    x.fillStyle = base; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) {
      const y = Math.random() * h; x.strokeStyle = `rgba(${Math.random() < 0.55 ? dk : lt},${rnd(0.05, 0.2)})`; x.lineWidth = rnd(0.6, 2.6);
      x.beginPath();
      for (let px = 0; px <= w; px += 16) { const yy = y + Math.sin(px / w * Math.PI * 6 + i) * 3; px ? x.lineTo(px, yy) : x.moveTo(px, yy); }
      x.stroke();
    }
  }, null);
}
function labelTex(text, w, h, bg, fg, font, glow) {
  return canvasTex(w, h, (x, W, H) => {
    if (bg) { x.fillStyle = bg; x.beginPath(); x.roundRect(4, 4, W - 8, H - 8, 18); x.fill(); }
    x.font = font; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = fg;
    let size = parseInt(font.match(/(\d+)px/)[1]);   // shrink the text until it fits the sign
    while (x.measureText(text).width > W - 56 && size > 12) { size -= 4; x.font = font.replace(/\d+px/, size + 'px'); }
    if (glow) { x.shadowColor = glow; x.shadowBlur = 28; x.fillText(text, W / 2, H / 2 + 4); x.fillText(text, W / 2, H / 2 + 4); x.shadowBlur = 0; }
    x.fillText(text, W / 2, H / 2 + 4);
  }, null);
}
function tube(w, h, color, x, y, z, d = 0.04) {   // glowing neon tube with a soft additive halo
  box(w, h, d, new THREE.MeshBasicMaterial({ color }), x, y, z);
  box(w + 0.14, h + 0.14, d + 0.04, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false }), x, y, z);
}
const FONT = 'Bahnschrift, Ubuntu, "Segoe UI", sans-serif';

// ===== Bedroom (the original, with day / night) =====
function buildBedroom() {
  plane(40, 20, mat({ map: wallTex, roughness: 0.95 }), 0, 8, -0.62);
  plane(40, 30, mat({ map: carpetTex, roughness: 1 }), 0, FLOOR, 14, 0, -Math.PI / 2);
  box(40, 0.28, 0.06, mat({ color: 0xe6e0d2, roughness: 0.6 }), 0, FLOOR + 0.14, -0.59);   // baseboard
  buildShelf({ back: mat({ map: woodTex, color: 0x8a7a70, roughness: 0.85 }), side: mat({ map: woodSide, roughness: 0.7 }),
    board: mat({ map: woodTex, roughness: 0.7 }), kick: mat({ color: 0x3a2818, roughness: 0.8 }) });
  // window on the right
  const wx = 3.6, wy = 2.7, frame = mat({ color: 0xefe9dc, roughness: 0.5 });
  const out = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 2.5), new THREE.MeshBasicMaterial({ map: nightTex }));
  out.position.set(wx, wy, -0.605); room.add(out);
  dayMat = new THREE.MeshBasicMaterial({ map: dayTex, transparent: true, opacity: 0, depthWrite: false });
  const dayPlane = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 2.5), dayMat); dayPlane.position.set(wx, wy, -0.603); room.add(dayPlane);
  box(2.0, 0.12, 0.12, frame, wx, wy + 1.31, -0.56); box(2.0, 0.12, 0.12, frame, wx, wy - 1.31, -0.56);
  box(0.12, 2.74, 0.12, frame, wx - 0.94, wy, -0.56); box(0.12, 2.74, 0.12, frame, wx + 0.94, wy, -0.56);
  box(0.06, 2.5, 0.08, frame, wx, wy, -0.57); box(1.7, 0.06, 0.08, frame, wx, wy + 0.1, -0.57);
  box(2.3, 0.08, 0.34, frame, wx, wy - 1.4, -0.45, true);
  const cm = mat({ map: curtainTex, roughness: 1 });
  for (const dx of [-1.35, 1.35]) { const c = plane(0.62, 3.3, cm, wx + dx, wy + 0.1, -0.5); c.castShadow = true; }
  box(3.4, 0.05, 0.05, mat({ color: 0x2a2a2a, metalness: 0.6, roughness: 0.4 }), wx, wy + 1.8, -0.45);
}

// ===== Old video store: fluorescent tubes, laminate shelving, posters, rental signs =====
const POSTER_PAL = [['#e4572e', '#2a1a3a'], ['#2e86de', '#0b1f3a'], ['#f2c230', '#5a1a1a'], ['#1abc9c', '#10242b'], ['#9b59b6', '#1a1033'], ['#e74c3c', '#fbd46d']];
function posterTex(i) {
  return canvasTex(120, 180, (x, w, h) => {
    const [a, b] = POSTER_PAL[i % POSTER_PAL.length], g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, a); g.addColorStop(1, b);
    x.fillStyle = g; x.fillRect(0, 0, w, h); x.fillStyle = 'rgba(255,255,255,.85)';
    if (i % 3 === 0) { x.beginPath(); x.arc(60, 70, 28, 0, 7); x.fill(); }
    else if (i % 3 === 1) { x.beginPath(); x.moveTo(60, 30); x.lineTo(95, 110); x.lineTo(25, 110); x.fill(); }
    else x.fillRect(30, 40, 60, 60);
    x.fillStyle = 'rgba(0,0,0,.55)'; x.fillRect(0, 128, w, 52); x.fillStyle = 'rgba(255,255,255,.8)'; x.fillRect(14, 140, 92, 8); x.fillRect(30, 156, 60, 5);
  }, null);
}
function buildVideo() {
  const CH = 5.9, W = SHELF_W, H = TOP - FLOOR;
  const grain = M('grain', () => canvasTex(128, 128, (x, w, h) => { x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); for (let i = 0; i < 2500; i++) { x.fillStyle = `rgba(0,0,0,${rnd(0.02, 0.07)})`; x.fillRect(rnd(0, w), rnd(0, h), 2, 2); } }, null));
  const oak = M('oak', () => mkWood('#c9a577', '70,45,20', '240,210,160'));
  const slat = M('slat', () => canvasTex(64, 64, (x, w, h) => { x.fillStyle = '#8f98a3'; x.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 16) { x.fillStyle = '#4c545e'; x.fillRect(0, y, w, 3); x.fillStyle = '#b4bcc6'; x.fillRect(0, y + 3, w, 1); } }, null));
  const carpet = M('vCarpet', () => canvasTex(256, 256, (x, w, h) => {
    x.fillStyle = '#2b3d57'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { x.fillStyle = ['#3f6a8f', '#7a3f66', '#2f8f87', '#d8d3c4', '#1c2940'][Math.floor(rnd(0, 5))]; x.fillRect(rnd(0, w), rnd(0, h), rnd(2, 5), rnd(2, 5)); }
  }, null));
  const ceil = M('ceil', () => canvasTex(128, 128, (x, w, h) => {
    x.fillStyle = '#e8e6dc'; x.fillRect(0, 0, w, h); for (let i = 0; i < 400; i++) { x.fillStyle = 'rgba(90,90,80,.25)'; x.fillRect(rnd(0, w), rnd(0, h), 2, 1); }
    x.strokeStyle = '#8c8a80'; x.lineWidth = 4; x.strokeRect(0, 0, w, h);
  }, null));
  // walls: navy wainscot, red and yellow stripes, cream above
  plane(40, 1.42, mat({ color: 0x1f3a5f, roughness: 0.9 }), 0, (FLOOR + 1.2) / 2, -0.62);
  plane(40, 0.18, mat({ color: 0xc4272f, roughness: 0.7 }), 0, 1.29, -0.62);
  plane(40, 0.1, mat({ color: 0xf2c230, roughness: 0.7 }), 0, 1.43, -0.62);
  plane(40, CH - 1.48, tmat(grain, 20, 3, { color: 0xd9d4c4, roughness: 0.95, glow: 0.12 }), 0, (CH + 1.48) / 2, -0.62);
  plane(40, 32, tmat(carpet, 13, 11, { roughness: 1 }), 0, FLOOR, 0.5, 0, -Math.PI / 2);
  plane(40, 24, tmat(ceil, 33, 20, { roughness: 1, glow: 0.5 }), 0, CH, 11.4, 0, Math.PI / 2);
  box(40, 0.2, 0.05, mat({ color: 0x2b2f36 }), 0, FLOOR + 0.1, -0.595);
  const tubeMat = new THREE.MeshBasicMaterial({ color: 0xf2faff });
  for (const x of [-6, -3.6, -1.2, 1.2, 3.6, 6]) for (const z of [1.2, 4.2, 7.2]) box(1.2, 0.04, 0.6, tubeMat, x, CH - 0.02, z);
  buildShelf({
    back: tmat(slat, 1, H * 4, { roughness: 0.8 }), side: tmat(oak, 1, 1, { roughness: 0.55 }),
    board: tmat(oak, 2, 1, { roughness: 0.5 }), kick: mat({ color: 0x2b2f36, roughness: 0.8 }),
    extra() {   // yellow price-label rail on every shelf edge
      const rail = mat({ color: 0xf2c230, roughness: 0.5 });
      BOARD_Y.slice(0, ROWS).forEach(y => box(W - 0.25, 0.05, 0.02, rail, 0, y, 0.586));
    }
  });
  const sign = (text, bg, fg, w, h, x, y) => plane(w, h, mat({ map: labelTex(text, 512, Math.round(512 * h / w), bg, fg, `800 84px ${FONT}`), roughness: 0.6 }), x, y, -0.575);
  sign('NEW RELEASES', '#c4272f', '#ffd84a', 2.6, 0.75, -4.6, 3.9);
  sign('COMING SOON', '#1f3a5f', '#f3ead2', 2.0, 0.6, -4.6, 2.8);
  [3.5, 4.75, 6.0].forEach((x, i) => {
    box(1.02, 1.5, 0.04, mat({ color: 0x111111, roughness: 0.5 }), x, 3.0, -0.58);
    plane(0.92, 1.4, mat({ map: M('poster' + i, () => posterTex(i)), roughness: 0.6 }), x, 3.0, -0.555);
  });
}

// ===== Backrooms: yellow wallpaper, damp carpet, humming lights, an opening onto an endless hall =====
function mkBrWall() {
  return canvasTex(256, 256, (x, w, h) => {
    x.fillStyle = '#c3b25c'; x.fillRect(0, 0, w, h);
    for (let a = 0; a < w; a += 32) { x.fillStyle = 'rgba(110,92,30,.2)'; x.fillRect(a, 0, 3, h); for (let b = 0; b < h; b += 32) { x.fillStyle = 'rgba(110,92,30,.28)'; x.fillRect(a + 14, b + 14, 5, 5); } }
    for (let i = 0; i < 4000; i++) { x.fillStyle = `rgba(${Math.random() < 0.5 ? '60,45,10' : '255,245,170'},.05)`; x.fillRect(rnd(0, w), rnd(0, h), 2, 2); }
    for (let i = 0; i < 4; i++) { const sx = rnd(0, w), sy = rnd(0, h), g = x.createRadialGradient(sx, sy, 2, sx, sy, rnd(30, 70)); g.addColorStop(0, 'rgba(90,65,20,.28)'); g.addColorStop(1, 'rgba(90,65,20,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); }
  }, null);
}
function mkBrCarpet() {
  return canvasTex(256, 256, (x, w, h) => {
    x.fillStyle = '#8d7f4a'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 16000; i++) { x.fillStyle = `hsl(48,${rnd(18, 34)}%,${rnd(26, 42)}%)`; x.fillRect(rnd(0, w), rnd(0, h), 2, 2); }
    for (let i = 0; i < 6; i++) { const sx = rnd(0, w), sy = rnd(0, h), g = x.createRadialGradient(sx, sy, 2, sx, sy, rnd(24, 60)); g.addColorStop(0, 'rgba(50,38,10,.4)'); g.addColorStop(1, 'rgba(50,38,10,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); }
  }, null);
}
function mkBrCeil() {
  return canvasTex(128, 128, (x, w, h) => {
    x.fillStyle = '#d6cfae'; x.fillRect(0, 0, w, h); for (let i = 0; i < 500; i++) { x.fillStyle = 'rgba(100,90,50,.22)'; x.fillRect(rnd(0, w), rnd(0, h), 2, 1); }
    x.strokeStyle = '#968c60'; x.lineWidth = 4; x.strokeRect(0, 0, w, h);
    const g = x.createRadialGradient(40, 90, 2, 40, 90, 30); g.addColorStop(0, 'rgba(110,80,30,.3)'); g.addColorStop(1, 'rgba(110,80,30,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h);
  }, null);
}
function buildBackrooms() {
  const CH = 5.9, H = CH - FLOOR, cy = (CH + FLOOR) / 2, wall = M('brWall', mkBrWall);
  const wp = (w, h, extra = {}) => tmat(wall, w / 1.6, h / 1.6, { roughness: 0.95, glow: 0.22, ...extra });
  const DS = { side: THREE.DoubleSide };
  plane(22.4, H, wp(22.4, H), -8.8, cy, -0.62);                       // back wall, left of the opening
  plane(15.8, H, wp(15.8, H), 12.1, cy, -0.62);                       // right of the opening
  plane(1.8, CH - 3.6, wp(1.8, CH - 3.6), 3.3, (CH + 3.6) / 2, -0.62); // above the opening
  plane(15.4, H, wp(15.4, H, DS), 2.4, cy, -8.32, Math.PI / 2);        // the hallway beyond
  plane(15.4, H, wp(15.4, H, DS), 4.2, cy, -8.32, Math.PI / 2);
  plane(1.8, H, wp(1.8, H), 3.3, cy, -16);
  box(0.9, H, 0.9, wp(0.9, H), -5.4, cy, 0.4, true);                  // a lone pillar
  plane(40, 32, tmat(M('brCarpet', mkBrCarpet), 13, 11, { roughness: 1, glow: 0.12 }), 0, FLOOR, -0.5, 0, -Math.PI / 2);
  plane(40, 32, tmat(M('brCeil', mkBrCeil), 33, 27, { roughness: 1, glow: 0.45 }), 0, CH, -0.5, 0, Math.PI / 2);
  box(22.4, 0.18, 0.04, mat({ color: 0x4a3f22 }), -8.8, FLOOR + 0.09, -0.595); box(15.8, 0.18, 0.04, mat({ color: 0x4a3f22 }), 12.1, FLOOR + 0.09, -0.595);
  ctx.panel = new THREE.MeshBasicMaterial({ color: 0xfff6d0 });
  for (const x of [-6, -3.6, -1.2, 1.2, 6, 8.4]) for (const z of [1.5, 4.5, 7.5]) box(1.2, 0.04, 0.6, ctx.panel, x, CH - 0.02, z);
  for (const z of [-3, -7, -11, -15]) box(0.6, 0.04, 1.2, ctx.panel, 3.3, CH - 0.02, z);
  const steel = mat({ color: 0xa8a699, roughness: 0.7 });
  buildShelf({ back: null, side: steel, sideW: 0.07, board: mat({ color: 0xb9b6a5, roughness: 0.6 }), boardT: 0.05, kick: mat({ color: 0x77746a, roughness: 0.8 }) });
}

// ===== Neon arcade: dark room, geometric carpet, glowing tubes, cabinets =====
function mkNeonCarpet() {
  return canvasTex(256, 256, (x, w, h) => {
    x.fillStyle = '#0b0a1d'; x.fillRect(0, 0, w, h); x.lineWidth = 5; x.lineJoin = 'round';
    for (let i = 0; i < 14; i++) {
      x.strokeStyle = ['#39e6ff', '#ff3ea5', '#ffd23f', '#8c5cff'][i % 4]; x.globalAlpha = 0.8; x.beginPath();
      const px = rnd(20, w - 20), py = rnd(20, h - 20), t = i % 3;
      if (t === 0) { x.moveTo(px - 26, py); for (let k = 1; k < 6; k++) x.lineTo(px - 26 + k * 10, py + (k % 2 ? -10 : 10)); }
      else if (t === 1) { x.moveTo(px, py - 16); x.lineTo(px + 16, py + 14); x.lineTo(px - 16, py + 14); x.closePath(); }
      else x.arc(px, py, 13, 0, 7);
      x.stroke();
    }
    x.globalAlpha = 1;
  }, null);
}
function screenTex(i) {
  const t = canvasTex(64, 48, (x, w, h) => {
    x.fillStyle = '#05030c'; x.fillRect(0, 0, w, h);
    for (let k = 0; k < 20; k++) { x.fillStyle = '#ffffff55'; x.fillRect(rnd(0, w), rnd(0, h), 1, 1); }
    for (let r = 0; r < 3; r++) for (let c = 0; c < 6; c++) { x.fillStyle = ['#39e6ff', '#ff3ea5', '#ffd23f'][(r + i) % 3]; x.fillRect(8 + c * 9, 6 + r * 8, 6, 4); }
    x.fillStyle = '#7dff6a'; x.fillRect(28, 40, 8, 4); x.fillRect(31, 37, 2, 3);
  }, null);
  t.magFilter = THREE.NearestFilter; return t;
}
function cabinet(x, i) {
  const z = 0.15, body = mat({ color: 0x14102a, roughness: 0.4 });
  box(0.9, 2.5, 0.8, body, x, FLOOR + 1.25, z, true);
  plane(0.64, 0.5, new THREE.MeshBasicMaterial({ map: M('scr' + i, () => screenTex(i)) }), x, FLOOR + 1.75, z + 0.405, 0, -0.18);
  const word = ['PLAY', 'FIGHT', 'RACE'][i % 3];
  plane(0.86, 0.24, new THREE.MeshBasicMaterial({ map: M('mq' + i, () => labelTex(word, 256, 72, i % 2 ? '#39e6ff' : '#ff3ea5', '#ffffff', `800 46px ${FONT}`, '#ffffff')) }), x, FLOOR + 2.3, z + 0.405);
  box(0.9, 0.1, 0.46, mat({ color: 0x1d1838, roughness: 0.4 }), x, FLOOR + 1.05, z + 0.5, true).rotation.x = 0.2;
  ['#ff3ea5', '#39e6ff', '#ffd23f', '#7dff6a'].forEach((c, j) => {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.03, 12), new THREE.MeshBasicMaterial({ color: c }));
    b.position.set(x - 0.24 + j * 0.16, FLOOR + 1.12, z + 0.53); room.add(b);
  });
  tube(0.12, 0.03, 0xffd23f, x, FLOOR + 0.55, z + 0.42);
}
function buildArcade() {
  const W = SHELF_W, H = TOP - FLOOR, grid = M('nGrid', () => canvasTex(128, 128, (x, w, h) => {
    x.fillStyle = '#120d26'; x.fillRect(0, 0, w, h); x.fillStyle = '#ff2fa8'; for (let a = 0; a < w; a += 32) { x.fillRect(a, 0, 2, h); x.fillRect(0, a, w, 2); }
  }, null));
  const wallT = M('nWall', () => canvasTex(128, 128, (x, w, h) => {
    x.fillStyle = '#0c0a18'; x.fillRect(0, 0, w, h); x.fillStyle = '#1d1740'; for (let a = 0; a < w; a += 32) { x.fillRect(a, 0, 1, h); x.fillRect(0, a, w, 1); }
  }, null));
  plane(40, 20, tmat(wallT, 20, 10, { roughness: 1 }), 0, 8, -0.62);
  plane(40, 30, tmat(M('nCarpet', mkNeonCarpet), 14, 10, { roughness: 1, glow: 0.35 }), 0, FLOOR, 14, 0, -Math.PI / 2);
  box(40, 0.2, 0.05, mat({ color: 0x0a0814 }), 0, FLOOR + 0.1, -0.595);
  const gridMat = tmat(grid, 6, 12, { roughness: 0.6, glow: 0.55 });
  buildShelf({
    back: gridMat, side: mat({ color: 0x15122a, roughness: 0.35 }), board: mat({ color: 0x18142e, roughness: 0.3 }), kick: mat({ color: 0x0a0814, roughness: 0.6 }),
    extra() {
      BOARD_Y.slice(0, ROWS).forEach((y, k) => tube(W - 0.25, 0.03, k % 2 ? 0x39e6ff : 0xff3ea5, 0, y, 0.59, 0.02));
      tube(0.03, H, 0x39e6ff, -W / 2 + 0.05, FLOOR + H / 2, 0.61, 0.02); tube(0.03, H, 0x39e6ff, W / 2 - 0.05, FLOOR + H / 2, 0.61, 0.02);
    }
  });
  const fy = (FLOOR + TOP + 0.45) / 2;   // pink frame on the wall behind the bookcase
  tube(W + 0.9, 0.07, 0xff3ea5, 0, TOP + 0.45, -0.56); tube(W + 0.9, 0.07, 0xff3ea5, 0, FLOOR + 0.06, -0.56);
  tube(0.07, TOP + 0.45 - FLOOR, 0xff3ea5, -W / 2 - 0.45, fy, -0.56); tube(0.07, TOP + 0.45 - FLOOR, 0xff3ea5, W / 2 + 0.45, fy, -0.56);
  ctx.sign = new THREE.MeshBasicMaterial({ map: labelTex('ARCADE', 512, 192, null, '#ff9ad6', `italic 800 130px ${FONT}`, '#ff2fa8'), transparent: true, depthWrite: false });
  plane(2.8, 1.05, ctx.sign, -4.5, 3.7, -0.57);
  tube(2.4, 0.05, 0x39e6ff, -4.5, 3.0, -0.55);
  [3.5, 4.7, 5.9].forEach(cabinet);
}


// ===== More places: Log Cabin, Space Station, Deep Sea, Tatami Room, Haunted Mansion =====
const stars = (x, w, h, n) => { for (let i = 0; i < n; i++) { x.fillStyle = `rgba(255,255,255,${rnd(0.3, 1)})`; const s = Math.random() < 0.08 ? 2 : 1; x.fillRect(rnd(0, w), rnd(0, h), s, s); } };
// four bars of frame round a window opening centred on (wx, wy)
function winFrame(wx, wy, ww, wh, m, t = 0.1) {
  box(ww + 2 * t, t, 0.12, m, wx, wy + wh / 2 + t / 2, -0.56); box(ww + 2 * t, t, 0.12, m, wx, wy - wh / 2 - t / 2, -0.56);
  box(t, wh, 0.12, m, wx - ww / 2 - t / 2, wy, -0.56); box(t, wh, 0.12, m, wx + ww / 2 + t / 2, wy, -0.56);
}
const paneMat = tex_ => new THREE.MeshBasicMaterial({ map: tex_ });

// ---- Log cabin: log walls, plank floor, rug, a stone fireplace that flickers ----
function buildCabin() {
  const W = SHELF_W;
  const logs = M('cbLogs', () => canvasTex(256, 256, (x, w, h) => {
    for (let y = 0; y < h; y += 32) { const g = x.createLinearGradient(0, y, 0, y + 32); g.addColorStop(0, '#5a381d'); g.addColorStop(0.45, '#8c5c33'); g.addColorStop(1, '#3d2411'); x.fillStyle = g; x.fillRect(0, y, w, 32); }
    for (let i = 0; i < 600; i++) { x.fillStyle = `rgba(25,12,4,${rnd(0.05, 0.22)})`; x.fillRect(rnd(0, w), rnd(0, h), rnd(6, 34), 1); }
  }, null));
  const planks = M('cbFloor', () => mkWood('#5b3b20', '28,14,4', '170,120,70'));
  const rugT = M('cbRug', () => canvasTex(256, 256, (x, w, h) => {
    x.fillStyle = '#7b2a22'; x.fillRect(0, 0, w, h); x.strokeStyle = '#e8d3a2'; x.lineWidth = 10; x.strokeRect(14, 14, w - 28, h - 28);
    x.strokeStyle = '#2f5d50'; x.lineWidth = 6; x.strokeRect(40, 40, w - 80, h - 80);
    for (let i = 0; i < 2500; i++) { x.fillStyle = `rgba(0,0,0,${rnd(0.03, 0.1)})`; x.fillRect(rnd(0, w), rnd(0, h), 2, 2); }
  }, null));
  plane(40, 20, tmat(logs, 10, 3.2, { roughness: 0.95 }), 0, 8, -0.62);
  plane(40, 30, tmat(planks, 12, 9, { roughness: 0.75 }), 0, FLOOR, 14, 0, -Math.PI / 2);
  plane(7, 3.2, tmat(rugT, 1, 1, { roughness: 1 }), 0, FLOOR + 0.012, 2.0, 0, -Math.PI / 2);
  box(40, 0.22, 0.06, mat({ color: 0x2c1a0c }), 0, FLOOR + 0.11, -0.59);
  buildShelf({ back: tmat(planks, 2, 3, { roughness: 0.8, color: 0xb0a090 }), side: tmat(planks, 1, 3, { roughness: 0.6 }), board: tmat(planks, 2, 1, { roughness: 0.6 }), kick: mat({ color: 0x2c1a0c }) });
  const stone = tmat(M('cbStone', () => canvasTex(128, 128, (x, w, h) => {
    x.fillStyle = '#2f2c29'; x.fillRect(0, 0, w, h);
    for (let r = 0; r < 4; r++) for (let c = -1; c < 3; c++) { x.fillStyle = `hsl(30,6%,${rnd(30, 48)}%)`; x.beginPath(); x.roundRect(c * 43 + (r % 2) * 21 + 2, r * 32 + 2, 40, 28, 5); x.fill(); }
  }, null)), 3, 3, { roughness: 1 });
  box(2.4, 2.9, 0.5, stone, 4.5, FLOOR + 1.45, -0.34, true);
  box(1.3, 1.25, 0.12, mat({ color: 0x0b0604 }), 4.5, FLOOR + 0.9, -0.1);
  ctx.fire = new THREE.MeshBasicMaterial({ map: M('cbFlame', () => canvasTex(64, 64, (x, w, h) => {
    const g = x.createRadialGradient(32, 50, 2, 32, 40, 34); g.addColorStop(0, '#fff3b0'); g.addColorStop(0.35, '#ffb02e'); g.addColorStop(0.7, 'rgba(220,70,10,.7)'); g.addColorStop(1, 'rgba(120,20,0,0)');
    x.fillStyle = g; x.beginPath(); x.moveTo(8, 64); x.quadraticCurveTo(14, 20, 32, 2); x.quadraticCurveTo(50, 20, 56, 64); x.fill();
  }, null)), transparent: true, depthWrite: false });
  plane(1.0, 0.9, ctx.fire, 4.5, FLOOR + 0.78, -0.03);
  box(2.8, 0.14, 0.7, mat({ color: 0x3a2412, roughness: 0.6 }), 4.5, FLOOR + 2.98, -0.27, true);
  const forest = M('cbWin', () => canvasTex(160, 220, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#0a1230'); g.addColorStop(1, '#1d3550'); x.fillStyle = g; x.fillRect(0, 0, w, h); stars(x, w, h * 0.6, 70);
    x.fillStyle = '#e9eed8'; x.beginPath(); x.arc(112, 48, 14, 0, 7); x.fill(); x.fillStyle = '#08130f';
    for (let i = 0; i < 9; i++) { const cx = i * 20 + rnd(-4, 4), th = rnd(90, 160); for (let k = 0; k < 3; k++) { const y = h - th * (0.15 + k * 0.28), s = 22 - k * 6; x.beginPath(); x.moveTo(cx - s, y); x.lineTo(cx, y - th * 0.4); x.lineTo(cx + s, y); x.fill(); } }
  }, null));
  plane(1.6, 2.2, paneMat(forest), -4.6, 2.7, -0.6);
  winFrame(-4.6, 2.7, 1.6, 2.2, mat({ color: 0x3a2412, roughness: 0.6 })); box(0.07, 2.2, 0.08, mat({ color: 0x3a2412 }), -4.6, 2.7, -0.55); box(1.6, 0.07, 0.08, mat({ color: 0x3a2412 }), -4.6, 2.9, -0.55);
}
// ---- Space station: steel panels, a window onto a planet, cyan light strips, a blinking beacon ----
function buildStation() {
  const W = SHELF_W;
  const hull = M('spHull', () => canvasTex(256, 256, (x, w, h) => {
    x.fillStyle = '#4a5560'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 1500; i++) { x.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '0,0,0'},.04)`; x.fillRect(rnd(0, w), rnd(0, h), rnd(1, 6), 1); }
    x.strokeStyle = '#1f262d'; x.lineWidth = 4; x.strokeRect(0, 0, w, h); x.beginPath(); x.moveTo(w / 2, 0); x.lineTo(w / 2, h); x.stroke();
    x.fillStyle = '#2a323a'; for (const [a, b] of [[14, 14], [w - 14, 14], [14, h - 14], [w - 14, h - 14]]) { x.beginPath(); x.arc(a, b, 4, 0, 7); x.fill(); }
  }, null));
  const deck = M('spDeck', () => canvasTex(128, 128, (x, w, h) => {
    x.fillStyle = '#262c33'; x.fillRect(0, 0, w, h); x.strokeStyle = '#3d4752'; x.lineWidth = 3;
    for (let a = 0; a < w; a += 16) { x.beginPath(); x.moveTo(a, 0); x.lineTo(a, h); x.stroke(); x.beginPath(); x.moveTo(0, a); x.lineTo(w, a); x.stroke(); }
  }, null));
  const hazard = M('spHaz', () => canvasTex(64, 16, (x, w, h) => {
    x.fillStyle = '#e8b923'; x.fillRect(0, 0, w, h); x.fillStyle = '#16181b';
    for (let a = -16; a < w + 16; a += 32) { x.beginPath(); x.moveTo(a, h); x.lineTo(a + 16, h); x.lineTo(a + 32, 0); x.lineTo(a + 16, 0); x.fill(); }
  }, null));
  plane(40, 20, tmat(hull, 10, 5, { roughness: 0.55 }), 0, 8, -0.62);
  plane(40, 30, tmat(deck, 40, 30, { roughness: 0.6, glow: 0.12 }), 0, FLOOR, 14, 0, -Math.PI / 2);
  plane(40, 0.2, tmat(hazard, 80, 1, { roughness: 0.7 }), 0, FLOOR + 0.1, -0.6);
  tube(40, 0.05, 0x39b6ff, 0, 6.3, -0.58); tube(40, 0.05, 0x39b6ff, 0, 0.9, -0.58);
  buildShelf({
    back: tmat(deck, 6, 12, { roughness: 0.6, glow: 0.3 }), side: mat({ color: 0x59636e, roughness: 0.45 }), board: mat({ color: 0x6b7682, roughness: 0.4 }), kick: mat({ color: 0x1b2026, roughness: 0.7 }),
    extra() { BOARD_Y.slice(0, ROWS).forEach(y => tube(W - 0.25, 0.03, 0x39b6ff, 0, y, 0.59, 0.02)); }
  });
  const view = M('spView', () => canvasTex(320, 240, (x, w, h) => {
    x.fillStyle = '#02030a'; x.fillRect(0, 0, w, h); stars(x, w, h, 260);
    const g = x.createRadialGradient(210, 230, 10, 210, 230, 170); g.addColorStop(0, '#7fc4ff'); g.addColorStop(0.55, '#2a6fc4'); g.addColorStop(0.8, '#14306a'); g.addColorStop(1, 'rgba(20,48,106,0)');
    x.fillStyle = g; x.beginPath(); x.arc(210, 230, 170, 0, 7); x.fill(); x.fillStyle = 'rgba(255,255,255,.35)'; for (let i = 0; i < 14; i++) x.fillRect(rnd(110, 310), rnd(120, 230), rnd(14, 50), 3);
    const s = x.createRadialGradient(40, 40, 2, 40, 40, 50); s.addColorStop(0, '#fff'); s.addColorStop(0.3, 'rgba(255,240,200,.6)'); s.addColorStop(1, 'rgba(255,240,200,0)'); x.fillStyle = s; x.fillRect(0, 0, 120, 120);
  }, null));
  plane(2.6, 2.2, paneMat(view), 4.0, 2.9, -0.6);
  winFrame(4.0, 2.9, 2.6, 2.2, mat({ color: 0x2a323a, roughness: 0.4 }), 0.14);
  tube(2.6, 0.03, 0x39b6ff, 4.0, 4.07, -0.5, 0.02); tube(2.6, 0.03, 0x39b6ff, 4.0, 1.73, -0.5, 0.02);
  plane(2.6, 0.65, new THREE.MeshBasicMaterial({ map: labelTex('DECK 7  LIBRARY', 512, 128, '#0d2230', '#7fe8ff', `700 56px ${FONT}`, '#39b6ff') }), -4.6, 3.9, -0.58);
  ctx.beacon = new THREE.MeshBasicMaterial({ color: 0xff3b2f }); box(0.14, 0.14, 0.06, ctx.beacon, -4.6, 3.3, -0.56);
}
// ---- Deep sea: a brass-trimmed submarine library with portholes onto the dark ----
function buildDeepSea() {
  const W = SHELF_W;
  const hull = M('dsHull', () => canvasTex(256, 256, (x, w, h) => {
    x.fillStyle = '#16424b'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 1200; i++) { x.fillStyle = `rgba(${Math.random() < 0.5 ? '120,200,190' : '0,10,10'},.05)`; x.fillRect(rnd(0, w), rnd(0, h), rnd(1, 8), 1); }
    x.strokeStyle = '#0b2a30'; x.lineWidth = 6; x.strokeRect(0, 0, w, h); x.fillStyle = '#0b2a30';
    for (let a = 16; a < w; a += 32) for (const b of [14, h - 14]) { x.beginPath(); x.arc(a, b, 4, 0, 7); x.fill(); }
  }, null));
  const grate = M('dsFloor', () => canvasTex(64, 64, (x, w, h) => {
    x.fillStyle = '#0c2a31'; x.fillRect(0, 0, w, h); x.strokeStyle = '#1f5560'; x.lineWidth = 3;
    for (let a = 0; a < w; a += 16) { x.beginPath(); x.moveTo(a, 0); x.lineTo(a, h); x.stroke(); x.beginPath(); x.moveTo(0, a); x.lineTo(w, a); x.stroke(); }
  }, null));
  const brass = mat({ color: 0xb08a3a, roughness: 0.4, metalness: 0.3 });
  plane(40, 20, tmat(hull, 10, 5, { roughness: 0.7 }), 0, 8, -0.62);
  plane(40, 30, tmat(grate, 50, 38, { roughness: 0.8 }), 0, FLOOR, 14, 0, -Math.PI / 2);
  box(40, 0.2, 0.05, mat({ color: 0x0b2a30 }), 0, FLOOR + 0.1, -0.595);
  buildShelf({ back: tmat(hull, 3, 4, { roughness: 0.7 }), side: brass, board: brass, kick: mat({ color: 0x0b2a30, roughness: 0.8 }) });
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 40, 12), brass); pipe.rotation.z = Math.PI / 2; pipe.position.set(0, 6.0, -0.5); room.add(pipe);
  const sea = canvasTex(256, 256, (x, w, h) => {   // tiles sideways, so it can drift past the porthole
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#2aa6c4'); g.addColorStop(0.5, '#0d5c7c'); g.addColorStop(1, '#031a2b'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 5; i++) { const cx = i * w / 5 + 20; x.fillStyle = 'rgba(190,255,255,.09)'; x.beginPath(); x.moveTo(cx, 0); x.lineTo(cx + 30, 0); x.lineTo(cx + 90, h); x.lineTo(cx + 20, h); x.fill(); }
    for (let i = 0; i < 6; i++) { const fx = rnd(0, w), fy = rnd(70, 200), s = rnd(8, 16); x.fillStyle = 'rgba(3,26,43,.85)'; for (const o of [0, -w, w]) { x.beginPath(); x.ellipse(fx + o, fy, s, s * 0.45, 0, 0, 7); x.fill(); x.beginPath(); x.moveTo(fx + o - s, fy); x.lineTo(fx + o - s * 1.7, fy - s * 0.5); x.lineTo(fx + o - s * 1.7, fy + s * 0.5); x.fill(); } }
    for (let i = 0; i < 40; i++) { x.fillStyle = 'rgba(255,255,255,.35)'; x.beginPath(); x.arc(rnd(0, w), rnd(0, h), rnd(0.8, 2.2), 0, 7); x.fill(); }
  }, null); roomTex.push(sea); ctx.sea = sea;
  for (const [px, py, r] of [[3.9, 2.8, 1.15], [-4.6, 3.3, 0.75]]) {
    const hole = new THREE.Mesh(new THREE.CircleGeometry(r, 48), new THREE.MeshBasicMaterial({ map: sea })); hole.position.set(px, py, -0.6); room.add(hole);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r + 0.05, 0.12, 12, 48), brass); ring.position.set(px, py, -0.55); room.add(ring);
  }
}
// ---- Tatami room: woven mats, paper screens, dark beams, a paper lantern ----
function buildTatami() {
  const W = SHELF_W;
  const mats = M('ttMat', () => canvasTex(256, 128, (x, w, h) => {
    x.fillStyle = '#c8c27c'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) { x.fillStyle = `rgba(${Math.random() < 0.5 ? '90,90,40' : '255,250,170'},.14)`; x.fillRect(0, i * (h / 90), w, 1); }
    x.fillStyle = '#2f3a22'; x.fillRect(0, 0, w, 6); x.fillRect(0, h - 6, w, 6); x.fillRect(0, 0, 3, h); x.fillRect(w - 3, 0, 3, h);
  }, null));
  const plaster = M('ttWall', () => canvasTex(128, 128, (x, w, h) => {
    x.fillStyle = '#e4d8bf'; x.fillRect(0, 0, w, h); for (let i = 0; i < 1500; i++) { x.fillStyle = `rgba(${Math.random() < 0.5 ? '120,100,60' : '255,255,240'},.06)`; x.fillRect(rnd(0, w), rnd(0, h), 2, 2); }
  }, null));
  const dark = mat({ color: 0x2b1d12, roughness: 0.6 });
  plane(40, 20, tmat(plaster, 12, 6, { roughness: 1 }), 0, 8, -0.62);
  plane(40, 30, tmat(mats, 20, 30, { roughness: 1 }), 0, FLOOR, 14, 0, -Math.PI / 2);
  box(40, 0.14, 0.06, dark, 0, FLOOR + 0.07, -0.59); box(40, 0.14, 0.1, dark, 0, 0.65, -0.57); box(40, 0.18, 0.1, dark, 0, 6.2, -0.57);
  for (const x of [-6.8, -2.75, 2.75, 7.2]) box(0.2, 6.5, 0.12, dark, x, 3.0, -0.56);
  const lt = mkWood('#d9b98a', '90,60,30', '250,230,190'); roomTex.push(lt);
  buildShelf({ back: tmat(lt, 2, 3, { roughness: 0.85, color: 0xd8c8a8 }), side: tmat(lt, 1, 3, { roughness: 0.6 }), board: tmat(lt, 2, 1, { roughness: 0.6 }), kick: dark });
  const shoji = M('ttShoji', () => canvasTex(180, 200, (x, w, h) => {
    const g = x.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, 130); g.addColorStop(0, '#fff6dc'); g.addColorStop(1, '#f0dcae'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.strokeStyle = '#3a2814'; x.lineWidth = 5; for (let c = 0; c <= 3; c++) { x.beginPath(); x.moveTo(c * w / 3, 0); x.lineTo(c * w / 3, h); x.stroke(); } for (let r = 0; r <= 4; r++) { x.beginPath(); x.moveTo(0, r * h / 4); x.lineTo(w, r * h / 4); x.stroke(); }
  }, null));
  plane(2.4, 2.67, paneMat(shoji), 4.5, 2.7, -0.6); winFrame(4.5, 2.7, 2.4, 2.67, dark, 0.12);
  const scroll = M('ttScroll', () => canvasTex(90, 200, (x, w, h) => {
    x.fillStyle = '#efe4c8'; x.fillRect(0, 0, w, h); x.strokeStyle = '#1b1510'; x.lineWidth = 9; x.lineCap = 'round'; x.beginPath(); x.arc(45, 95, 26, 0.4, 5.9); x.stroke();
    x.fillStyle = '#7b2a22'; x.fillRect(66, 150, 10, 10);
  }, null));
  box(0.9, 2.1, 0.03, dark, -5.1, 3.0, -0.58); plane(0.78, 1.98, paneMat(scroll), -5.1, 3.0, -0.56);
  ctx.lantern = new THREE.MeshBasicMaterial({ color: 0xffd9a0 });
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.34, 20, 16), ctx.lantern); lamp.scale.y = 1.3; lamp.position.set(-3.5, 3.4, 0.1); room.add(lamp);
  box(0.02, 2.4, 0.02, dark, -3.5, 5.0, 0.1);
}
// ---- Haunted mansion: damask wallpaper, a candelabra, a moonlit window with the odd flash of lightning ----
function buildHaunted() {
  const W = SHELF_W;
  const paper = M('hmWall', () => canvasTex(128, 128, (x, w, h) => {
    x.fillStyle = '#2a1730'; x.fillRect(0, 0, w, h); x.fillStyle = '#3d2447';
    for (const [cx, cy] of [[32, 32], [96, 96], [96, -32], [-32, 96]]) { x.beginPath(); x.moveTo(cx, cy - 28); x.quadraticCurveTo(cx + 22, cy, cx, cy + 28); x.quadraticCurveTo(cx - 22, cy, cx, cy - 28); x.fill(); }
    x.fillStyle = '#4a2c55'; for (const [cx, cy] of [[96, 32], [32, 96]]) { x.beginPath(); x.arc(cx, cy, 8, 0, 7); x.fill(); }
  }, null));
  const tiles = M('hmFloor', () => canvasTex(128, 128, (x, w, h) => {
    x.fillStyle = '#15111a'; x.fillRect(0, 0, w, h); x.fillStyle = '#322838'; x.fillRect(0, 0, 64, 64); x.fillRect(64, 64, 64, 64);
    for (let i = 0; i < 300; i++) { x.fillStyle = 'rgba(255,255,255,.03)'; x.fillRect(rnd(0, w), rnd(0, h), 3, 1); }
  }, null));
  const ebony = mkWood('#241a1a', '0,0,0', '90,60,50'); roomTex.push(ebony);
  const trim = mat({ color: 0x1a1013, roughness: 0.5 });
  plane(40, 20, tmat(paper, 22, 11, { roughness: 0.95 }), 0, 8, -0.62);
  plane(40, 1.5, trim, 0, (FLOOR + 1.28) / 2, -0.615); box(40, 0.1, 0.1, trim, 0, 1.3, -0.57);
  plane(40, 30, tmat(tiles, 28, 21, { roughness: 0.35 }), 0, FLOOR, 14, 0, -Math.PI / 2);
  buildShelf({ back: tmat(ebony, 2, 3, { roughness: 0.8, color: 0x8a7a80 }), side: tmat(ebony, 1, 3, { roughness: 0.5 }), board: tmat(ebony, 2, 1, { roughness: 0.5 }), kick: trim });
  const web = M('hmWeb', () => canvasTex(128, 128, (x, w, h) => {
    x.strokeStyle = 'rgba(235,235,245,.55)'; x.lineWidth = 1.2;
    for (let a = 0; a <= 5; a++) { const t = 0.1 + a / 5 * (Math.PI / 2 - 0.2); x.beginPath(); x.moveTo(2, 2); x.lineTo(2 + Math.cos(t) * 124, 2 + Math.sin(t) * 124); x.stroke(); }
    for (let r = 20; r < 120; r += 18) { x.beginPath(); for (let a = 0; a <= 5; a++) { const t = 0.1 + a / 5 * (Math.PI / 2 - 0.2), rr = r - (a % 2) * 3; x.lineTo(2 + Math.cos(t) * rr, 2 + Math.sin(t) * rr); } x.stroke(); }
  }, null));
  const wm = new THREE.MeshBasicMaterial({ map: web, transparent: true, depthWrite: false }), wl = plane(0.75, 0.75, wm, -W / 2 + 0.4, TOP - 0.4, 0.62); wl.receiveShadow = false;
  const wr = plane(0.75, 0.75, wm, W / 2 - 0.4, TOP - 0.4, 0.62); wr.scale.x = -1; wr.receiveShadow = false;
  const gothic = M('hmWin', () => canvasTex(180, 300, (x, w, h) => {
    x.clearRect(0, 0, w, h); x.save(); x.beginPath(); x.moveTo(10, h); x.lineTo(10, 110); x.quadraticCurveTo(10, 20, 90, 6); x.quadraticCurveTo(170, 20, 170, 110); x.lineTo(170, h); x.closePath(); x.clip();
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#0b1030'); g.addColorStop(1, '#27304f'); x.fillStyle = g; x.fillRect(0, 0, w, h); stars(x, w, h, 50);
    const m = x.createRadialGradient(120, 90, 8, 120, 90, 60); m.addColorStop(0, '#fffbe8'); m.addColorStop(0.35, 'rgba(240,245,255,.8)'); m.addColorStop(1, 'rgba(160,190,255,0)'); x.fillStyle = m; x.fillRect(0, 0, w, h);
    x.fillStyle = '#e9eef8'; x.beginPath(); x.arc(120, 90, 22, 0, 7); x.fill();
    x.strokeStyle = '#05050a'; x.lineWidth = 5; x.lineCap = 'round'; for (const [bx, by, ex, ey] of [[40, h, 40, 130], [40, 200, 75, 160], [40, 170, 10, 140], [75, 160, 100, 140], [140, h, 140, 190], [140, 220, 165, 190]]) { x.beginPath(); x.moveTo(bx, by); x.lineTo(ex, ey); x.stroke(); }
    x.restore(); x.strokeStyle = '#150c10'; x.lineWidth = 9; x.beginPath(); x.moveTo(10, h); x.lineTo(10, 110); x.quadraticCurveTo(10, 20, 90, 6); x.quadraticCurveTo(170, 20, 170, 110); x.lineTo(170, h); x.stroke();
    x.lineWidth = 6; x.beginPath(); x.moveTo(90, 8); x.lineTo(90, h); x.moveTo(10, 150); x.lineTo(170, 150); x.stroke();
  }, null));
  ctx.winGlass = new THREE.MeshBasicMaterial({ map: gothic, transparent: true });
  plane(1.8, 3.0, ctx.winGlass, 4.3, 3.0, -0.6);
  const portrait = i => M('hmPort' + i, () => canvasTex(120, 160, (x, w, h) => {
    x.fillStyle = '#1a1210'; x.fillRect(0, 0, w, h); x.fillStyle = '#2e2224'; x.fillRect(8, 8, w - 16, h - 16);
    x.fillStyle = i ? '#4a3c5a' : '#3c4a44'; x.beginPath(); x.ellipse(60, 150, 42, 34, 0, Math.PI, 0); x.fill();
    x.fillStyle = '#cdbfae'; x.beginPath(); x.ellipse(60, 70, 24, 32, 0, 0, 7); x.fill();
    x.fillStyle = '#120c0c'; x.beginPath(); x.ellipse(50, 66, 4, 6, 0, 0, 7); x.ellipse(70, 66, 4, 6, 0, 0, 7); x.fill(); x.fillRect(52, 90, 16, 2);
    x.strokeStyle = '#8a6a2a'; x.lineWidth = 6; x.strokeRect(3, 3, w - 6, h - 6);
  }, null));
  plane(0.95, 1.27, paneMat(portrait(0)), -6.3, 3.4, -0.58); plane(0.95, 1.27, paneMat(portrait(1)), 6.5, 4.2, -0.58);
  box(0.4, 0.05, 0.4, trim, -4.4, FLOOR + 0.03, 0.1); box(0.07, 1.8, 0.07, trim, -4.4, FLOOR + 0.9, 0.1); box(1.0, 0.05, 0.05, trim, -4.4, FLOOR + 1.8, 0.1);
  ctx.flames = new THREE.MeshBasicMaterial({ color: 0xffc060 });
  for (const dx of [-0.48, 0, 0.48]) {
    const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.34, 10), mat({ color: 0xe8dcc0, roughness: 0.8 })); candle.position.set(-4.4 + dx, FLOOR + 2.0, 0.1); room.add(candle);
    const fl = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), ctx.flames); fl.scale.y = 1.8; fl.position.set(-4.4 + dx, FLOOR + 2.24, 0.1); room.add(fl);
  }
}

// ---------- cases ----------
const hash = s => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h); };
const tex = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
function wrap(x, t, maxW) {
  const L = []; let l = '';
  for (const a of t.split(' ')) { const n = l ? l + ' ' + a : a; if (x.measureText(n).width > maxW && l) { L.push(l); l = a; } else l = n; }
  L.push(l); return L;
}
function coverCanvas(g) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 768; const x = c.getContext('2d');
  const gr = x.createLinearGradient(0, 0, 0, 768); gr.addColorStop(0, STORES[g.store][1]); gr.addColorStop(1, '#0b0f11');
  x.fillStyle = gr; x.fillRect(0, 0, 512, 768); x.fillStyle = STORES[g.store][2]; x.fillRect(0, 0, 512, 12);
  x.fillStyle = '#e9e4d8'; x.font = '700 54px Ubuntu,"Segoe UI",sans-serif'; x.textAlign = 'center';
  wrap(x, g.title, 430).slice(0, 5).forEach((l, i) => x.fillText(l, 256, 430 + i * 64));
  return c;
}
function spineCanvas(g) {
  const c = document.createElement('canvas'); c.width = 64; c.height = 768; const x = c.getContext('2d');
  const h = hash(g.title) % 40;
  x.fillStyle = STORES[g.store][1]; x.fillRect(0, 0, 64, 768);
  x.fillStyle = `rgba(255,255,255,${0.02 + h / 700})`; x.fillRect(0, 0, 64, 768);
  x.fillStyle = STORES[g.store][2]; x.fillRect(0, 0, 64, 56); x.fillRect(0, 760, 64, 8);
  x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(0, 56, 64, 3);
  x.translate(32, 410); x.rotate(Math.PI / 2);
  x.fillStyle = '#e9e4d8'; x.font = '700 29px Ubuntu,"Segoe UI",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  const maxW = lib.favs[g.id] ? 590 : 640;
  let t = g.title; while (x.measureText(t).width > maxW && t.length > 4) t = t.slice(0, -2);
  x.fillText(t === g.title ? t : t + '…', 0, 0);
  if (lib.favs[g.id]) {   // a gold star at the foot of favorites
    x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#f2b134'; x.beginPath();
    for (let i = 0; i < 10; i++) { const r = i % 2 ? 7 : 16, a = -Math.PI / 2 + i * Math.PI / 5; x.lineTo(32 + Math.cos(a) * r, 736 + Math.sin(a) * r); }
    x.closePath(); x.fill();
  }
  return c;
}
function refreshSpine(m) {
  if (!m) return; const u = m.userData;
  u.spine.map && u.spine.map.dispose(); u.spine.map = tex(spineCanvas(view[u.index])); u.spine.needsUpdate = true;
}
// the back of the case: description, genres and your play history
const hours = m => m < 60 ? `${m} min` : `${(m / 60).toFixed(m < 600 ? 1 : 0)} h`;
function ago(ms) { const d = Math.floor((Date.now() - ms) / 86400000); if (d <= 0) return 'today'; if (d === 1) return 'yesterday'; if (d < 60) return `${d} days ago`; return `${Math.round(d / 30)} months ago`; }
const isFav = g => !!lib.favs[g.id], isHidden = g => !!lib.hidden[g.id], stat = g => lib.stats[g.id] || { count: 0, last: 0 };
const lastPlayed = g => Math.max(stat(g).last || 0, g.lastPlayed || 0);
const FONT_UI = 'Ubuntu,"Segoe UI",sans-serif';
function backCanvas(g) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 768; const x = c.getContext('2d');
  const gr = x.createLinearGradient(0, 0, 0, 768); gr.addColorStop(0, STORES[g.store][1]); gr.addColorStop(1, '#0b0f11');
  x.fillStyle = gr; x.fillRect(0, 0, 512, 768); x.fillStyle = STORES[g.store][2]; x.fillRect(0, 0, 512, 12);
  x.textAlign = 'left'; x.textBaseline = 'alphabetic';
  x.fillStyle = '#e9e4d8'; x.font = `700 40px ${FONT_UI}`;
  let y = 80; for (const l of wrap(x, g.title, 440).slice(0, 3)) { x.fillText(l, 36, y); y += 48; }
  x.fillStyle = STORES[g.store][2]; x.font = `600 22px ${FONT_UI}`;
  x.fillText(`${STORES[g.store][0]}  -  ${g.platform ? 'Plays in ' + EMU_NAME[g.platform] : g.installed ? 'Installed' : 'Not installed'}${isFav(g) ? '  -  Favorite' : ''}`, 36, y); y += 38;
  x.fillStyle = '#9fb0b6'; x.font = `26px ${FONT_UI}`;
  if (g.genres && g.genres.length) { x.fillText(g.genres.slice(0, 4).join(', '), 36, y); y += 38; }
  x.fillStyle = '#d3cfc4'; x.font = `27px ${FONT_UI}`;
  const lines = wrap(x, g.desc || 'No description yet. Descriptions come from the Steam store and load in the background.', 440), max = 8;
  lines.slice(0, max).forEach((l, i) => x.fillText(i === max - 1 && lines.length > max ? l.replace(/\s*\S*$/, '') + '...' : l, 36, y + i * 36));
  const st = stat(g), rows = [];
  if (g.playtime) rows.push(['Playtime', hours(g.playtime)]);
  if (st.count) rows.push(['Launched', `${st.count} time${st.count > 1 ? 's' : ''} from here`]);
  if (lastPlayed(g)) rows.push(['Last played', ago(lastPlayed(g))]);
  if (!rows.length) rows.push(['Not played yet', '']);
  x.fillStyle = 'rgba(255,255,255,.12)'; x.fillRect(36, 618, 440, 2);
  rows.forEach(([k, v], i) => { x.fillStyle = '#9fb0b6'; x.font = `24px ${FONT_UI}`; x.fillText(k, 36, 656 + i * 34); x.fillStyle = '#e9e4d8'; x.font = `600 24px ${FONT_UI}`; x.fillText(v, 210, 656 + i * 34); });
  x.fillStyle = '#5d6d74'; x.font = `18px ${FONT_UI}`; x.fillText('Space flips it back', 36, 744);
  return c;
}
function buildBack(m) {
  if (!m) return; const u = m.userData;
  if (!u.back) { u.back = mat({ roughness: 0.5 }); m.material[5] = u.back; }
  u.back.map && u.back.map.dispose(); u.back.map = tex(backCanvas(view[u.index])); u.back.needsUpdate = true;
}
function toggleFlip() {
  const m = live.get(sel); if (!m) return;
  flipped = !flipped; if (flipped) buildBack(m); Sound.blip('flip');
}
const geo = new THREE.BoxGeometry(1, 1.5, 0.15);
function makeCase(g, i) {
  const local = i % PER, row = Math.floor(local / COLS), col = local % COLS;
  const front = mat({ color: 0x1b2024, roughness: 0.4 });
  const side = mat({ color: 0x14181b, roughness: 0.6 });
  const spine = mat({ map: tex(spineCanvas(g)), roughness: 0.5 });
  const m = new THREE.Mesh(geo, [side, spine, side, side, front, side]);   // +x -x +y -y +z -z
  m.castShadow = true; m.receiveShadow = true;
  m.userData = { index: i, front, spine, side, out: 0, flip: 0, back: null, hasFront: false,
    sx: (col - (COLS - 1) / 2) * PITCH, sy: (ROWS - 1 - row) * ROWH + 0.78 };
  m.position.set(m.userData.sx, m.userData.sy, 0); m.rotation.y = Math.PI / 2;
  return m;
}
function ensureFront(m) {
  const u = m.userData; if (u.hasFront) return; u.hasFront = true;
  const g = view[u.index]; u.front.color.set(0xffffff); u.front.map = tex(coverCanvas(g)); u.front.needsUpdate = true;
  if (!artCache.has(g.id)) artCache.set(g.id, window.api.art(g).catch(() => null));
  artCache.get(g.id).then(url => {
    if (!url || u.dead) return;
    new THREE.TextureLoader().load(url, t => {
      if (u.dead) return t.dispose();
      t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; u.front.map.dispose(); u.front.map = t; u.front.needsUpdate = true;
    });
  });
}
function drop(m) {
  m.userData.dead = true; scene.remove(m);
  for (const k of ['front', 'spine']) { m.userData[k].map && m.userData[k].map.dispose(); m.userData[k].dispose(); }
  m.userData.side.dispose();
  if (m.userData.back) { m.userData.back.map && m.userData.back.map.dispose(); m.userData.back.dispose(); }
}
function clearLive() { for (const m of live.values()) drop(m); live.clear(); curPage = -1; }
function sync() {
  const page = Math.floor(sel / PER);
  if (page !== curPage) {
    for (const m of live.values()) drop(m); live.clear(); curPage = page;
    for (let i = page * PER; i < Math.min(view.length, (page + 1) * PER); i++) { const m = makeCase(view[i], i); scene.add(m); live.set(i, m); }
  }
  for (const [i, m] of live) if (Math.abs(i - sel) <= 3) ensureFront(m);
}

// ---------- day / night ----------
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function autoDay() { const d = new Date(), h = d.getHours() + d.getMinutes() / 60; return ss(5.5, 7.5, h) * (1 - ss(18, 20, h)); }   // sunrise 5:30-7:30, sunset 18:00-20:00
let mode = 'auto'; try { mode = localStorage.getItem('caseshelf.mode') || 'auto'; } catch {}
const dayTarget = () => mode === 'auto' ? autoDay() : mode === 'day' ? 1 : 0;
let dayK = dayTarget(), lastDay = dayK > 0.5;
const C = { nKey: new THREE.Color(0xffe2b8), dKey: new THREE.Color(0xfff6e6), dusk: new THREE.Color(0xffa766), nWin: new THREE.Color(0x8fb0ff), dWin: new THREE.Color(0xffeec0), tmp: new THREE.Color(), nBg: new THREE.Color(0x0a0f12), dBg: new THREE.Color(0xcfe3ef) };
const lerp = (a, b, k) => a + (b - a) * k;
function updateTheme() {
  dayK += (dayTarget() - dayK) * 0.03;
  const k = dayK;
  amb.intensity = lerp(0.8, 1.15, k);
  key.intensity = lerp(1.8, 2.4, k);
  key.color.copy(C.nKey).lerp(C.dKey, k).lerp(C.dusk, Math.sin(k * Math.PI) * 0.35);
  moon.color.copy(C.nWin).lerp(C.dWin, k); moon.intensity = lerp(22, 34, k);
  scene.background.copy(C.nBg).lerp(C.dBg, k);
  dayMat.opacity = k; dayMat.visible = k > 0.01;
}
function themeLabel() { $('#theme').textContent = 'Time: ' + (mode === 'auto' ? 'Auto' : mode === 'day' ? 'Day' : 'Night'); }
function cycleTheme() { mode = mode === 'auto' ? 'day' : mode === 'day' ? 'night' : 'auto'; try { localStorage.setItem('caseshelf.mode', mode); } catch {} themeLabel(); toast(mode === 'auto' ? 'Time follows your clock' : mode === 'day' ? 'Daytime' : 'Nighttime'); }

// ---------- animation ----------
const ZMIN = 4.4, ZMAX = 10.5, ZDEF = 7.6;
const cam = { x: 0, y: 2.2, look: 2.1, z: ZDEF, zt: ZDEF };
const zoom = d => { cam.zt = Math.max(ZMIN, Math.min(ZMAX, cam.zt + d)); };
function place(m, t, dispX, dispY, dispZ) {
  const u = m.userData, e0 = u.index === sel ? 1 : 0;
  u.out += (e0 - u.out) * 0.13;
  const e = u.out, e2 = Math.min(1, Math.max(0, (e - 0.4) / 0.6)), s = e2 * e2 * (3 - 2 * e2);
  // slide straight out of the shelf first, then swing to the front and turn to face you
  const z = e < 0.4 ? e * 3 : 1.2 + (dispZ - 1.2) * s;
  m.position.set(u.sx + (dispX - u.sx) * s, u.sy + (dispY - u.sy) * s + Math.sin(t / 1100) * 0.02 * s, z);
  u.flip += ((u.index === sel && flipped ? 1 : 0) - u.flip) * 0.14;
  const fl = u.flip * u.flip * (3 - 2 * u.flip);
  m.rotation.set(-mouse.y * 0.2 * s, Math.PI / 2 * (1 - s) + mouse.x * 0.5 * s + Math.PI * fl * s, 0);
  m.scale.setScalar(1 + 0.12 * s);
}
function frame(t) {
  if (sel !== lastSel) { flipped = false; if (lastSel !== -1) Sound.blip('move'); lastSel = sel; }
  const dayNow = dayK > 0.5; if (dayNow !== lastDay) { lastDay = dayNow; if (themeId === 'bedroom') Sound.setPlace('bedroom', dayNow); }
  sync(); THEMES[themeId].update(t);
  cam.z += (cam.zt - cam.z) * 0.1;
  const zin = Math.max(0, Math.min(1, (ZDEF - cam.z) / (ZDEF - ZMIN)));   // 0 = default view, 1 = fully zoomed in
  const local = sel % PER, row = Math.floor(local / COLS), col = local % COLS;
  const slotX = (col - (COLS - 1) / 2) * PITCH, rowY = (ROWS - 1 - row) * ROWH + 0.78;
  const tx = slotX * (0.15 + 0.5 * zin), tl = MID + (rowY - MID) * (0.3 + 0.55 * zin);
  cam.x += (tx - cam.x) * 0.08; cam.look += (tl - cam.look) * 0.08;
  camera.position.set(cam.x, cam.look + 0.1, cam.z); camera.lookAt(cam.x, cam.look - 0.1, 0);
  key.position.set(cam.x + 2.5, 6.5, 7); key.target.position.set(cam.x, 2, 0);
  const dispX = cam.x, dispY = cam.look - 0.1, dispZ = Math.max(1.5, cam.z - 4.4);
  for (const m of live.values()) place(m, t, dispX, dispY, dispZ);
  spot.position.set(dispX, dispY + 1, dispZ + 2);
  gl.render(scene, camera);
  pollPad(t);
  requestAnimationFrame(frame);
}

// ---------- library ----------
const SORTS = {
  az: () => 0,
  recent: (a, b) => lastPlayed(b) - lastPlayed(a),
  played: (a, b) => (b.playtime || 0) - (a.playtime || 0) || stat(b).count - stat(a).count,
  favs: (a, b) => Number(isFav(b)) - Number(isFav(a))
};
function matches(g) {
  if (isHidden(g) !== (status === 'hidden')) return false;   // hidden games only show under the Hidden chip
  if (status === 'favs' && !isFav(g)) return false;
  if (filter !== 'all' && inChip(g) !== filter) return false;
  if (status === 'installed' && !g.installed) return false;
  if (status === 'missing' && g.installed) return false;
  if (genre !== 'all' && !(g.genres || []).includes(genre)) return false;
  return g.title.toLowerCase().includes(q);
}
function applyFilter(keep) {
  const id = keep && view[sel] && view[sel].id;
  view = all.filter(matches).sort(SORTS[sort]);
  flipped = false;
  clearLive();
  const i = id ? view.findIndex(g => g.id === id) : -1;
  sel = i >= 0 ? i : Math.max(0, Math.min(sel, view.length - 1));
  renderChips(); info();
}
function chip(label, on, fn) {
  const b = document.createElement('button');
  b.className = 'chip'; b.textContent = label; b.setAttribute('aria-pressed', on); b.onclick = fn; return b;
}
const statusCount = id => id === 'favs' ? all.filter(g => isFav(g) && !isHidden(g)).length : id === 'hidden' ? all.filter(isHidden).length
  : all.filter(g => !isHidden(g) && (id === 'installed' ? g.installed : !g.installed)).length;
// every emulated console (PS2 and GameCube too) lives under the RetroArch chip, which only shows once there are games for it
const inChip = g => g.platform ? 'retro' : g.store;
const storeIds = () => STORE_IDS.filter(id => !EMU_NAME[id] || filter === id || all.some(g => inChip(g) === id));
function renderChips() {
  const vis = all.filter(g => !isHidden(g));
  const stores = id => id === 'all' ? vis.length : vis.filter(g => inChip(g) === id).length;
  $('#chips').innerHTML = '';
  for (const id of storeIds()) $('#chips').append(chip(`${STORE_LABEL[id]} ${stores(id)}`, filter === id, () => { filter = id; sel = 0; applyFilter(); }));
  const count = { installed: statusCount('installed'), missing: statusCount('missing'), favs: statusCount('favs'), hidden: statusCount('hidden') };
  $('#schips').innerHTML = '';
  for (const [id, label] of STATUS) {
    if ((id === 'favs' || id === 'hidden') && !count[id] && status !== id) continue;
    $('#schips').append(chip(`${label} ${count[id]}`, status === id, () => { status = status === id ? 'all' : id; sel = 0; applyFilter(); }));
  }
  const gc = new Map();
  for (const g of all) for (const x of g.genres || []) if (!HIDE_GENRES.has(x)) gc.set(x, (gc.get(x) || 0) + 1);
  if (genre !== 'all' && !gc.has(genre)) genre = 'all';
  const pending = all.filter(g => !g.genres).length, gs = $('#genre');
  gs.innerHTML = '';
  gs.append(new Option(pending ? `All genres (${pending} still loading)` : 'All genres', 'all'));
  for (const [name, n] of [...gc].sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0]))) gs.append(new Option(`${name} (${n})`, name));
  gs.value = genre;
}
function info() {
  const g = view[sel];
  if (!g) { $('#title').textContent = all.length ? 'No games match' : 'No games found'; $('#sub').textContent = all.length ? 'Clear the search or change the filters.' : 'Install a game in Steam, Epic, GOG or Amazon Games, then press Rescan.'; $('#hint').textContent = ''; return; }
  $('#title').textContent = g.title;
  const where = g.platform ? 'Plays in ' + EMU_NAME[g.platform] + '.' : g.installed ? 'Installed.' : 'Not installed. Enter opens its Steam page to install it.';
  const also = g.alsoOn && g.alsoOn.length ? ' Also on ' + g.alsoOn.map(s => STORES[s][0]).join(', ') + '.' : '';
  const gen = g.genres && g.genres.length ? g.genres.slice(0, 3).join(', ') + '. ' : '';
  const pages = Math.ceil(view.length / PER), shelf = pages > 1 ? ` Shelf ${Math.floor(sel / PER) + 1} of ${pages}.` : '';
  const st = stat(g), bits = [];
  if (isFav(g)) bits.push('Favorite.');
  if (g.playtime) bits.push(`Played ${hours(g.playtime)}.`);
  if (st.count) bits.push(`Launched ${st.count} time${st.count > 1 ? 's' : ''} from here, last ${ago(st.last)}.`);
  $('#sub').textContent = `${STORES[g.store][0]}. ${gen}${where}${also}${bits.length ? ' ' + bits.join(' ') : ''}${shelf}`;
  $('#hint').textContent = bp ? (padKind === 'ps' ? 'Cross launch   Circle favorite   Square genre   Triangle exit Big Picture   L1 R1 store   L2 R2 status   Share random   Options place   Touchpad flip'
      : 'A launch   B favorite   X genre   Y exit Big Picture   LB RB store   LT RT status   Back random   R3 flip')
    : 'Arrows browse   Enter launch   Space flip   F favorite   H hide   X surprise   G genre   L place   M sound   B Big Picture   / search';
}
const cycle = (list, cur, d) => list[(list.indexOf(cur) + d + list.length) % list.length];
function cycleFilter(d) { filter = cycle(storeIds(), filter, d); sel = 0; applyFilter(); }
function cycleStatus(d) { status = cycle(STATUS_IDS.filter(id => id === 'all' || id === status || statusCount(id) > 0), status, d); sel = 0; applyFilter(); }
function cycleGenre(d) { const opts = [...$('#genre').options].map(o => o.value); genre = cycle(opts, genre, d); sel = 0; applyFilter(); }
function move(d) { if (!view.length) return; sel = Math.max(0, Math.min(view.length - 1, sel + d)); info(); }
function toast(s) { const t = $('#toast'); t.textContent = s; t.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('on'), 2200); }
let saveT; function saveLib() { clearTimeout(saveT); saveT = setTimeout(() => window.api.libSet(lib), 300); }
function toggleFav() {
  const g = view[sel]; if (!g) return;
  if (lib.favs[g.id]) delete lib.favs[g.id]; else lib.favs[g.id] = 1;
  saveLib(); Sound.blip('fav'); toast(isFav(g) ? 'Added to favorites' : 'Removed from favorites');
  if (status === 'favs' || sort === 'favs') applyFilter(true); else { refreshSpine(live.get(sel)); renderChips(); info(); }
}
function toggleHide() {
  const g = view[sel]; if (!g) return;
  if (lib.hidden[g.id]) delete lib.hidden[g.id]; else lib.hidden[g.id] = 1;
  saveLib(); Sound.blip('hide'); toast(isHidden(g) ? 'Hidden. Find it under the Hidden chip.' : 'Back on the shelf'); applyFilter(true);
}
function surprise() {
  if (!view.length) return;
  let i = Math.floor(Math.random() * view.length); if (view.length > 1 && i === sel) i = (i + 1) % view.length;
  sel = i; info(); Sound.blip('surprise'); toast('How about ' + view[i].title + '?');
}
const soundLabel = () => { $('#sound').textContent = 'Sound: ' + (Sound.on ? 'On' : 'Off'); };
function toggleSound() { const on = !Sound.on; Sound.set(on); try { localStorage.setItem('caseshelf.sound', on ? '1' : '0'); } catch {} soundLabel(); toast(on ? 'Sound on' : 'Sound off'); }
let launchedAt = 0;
async function launch() {
  const g = view[sel]; if (!g) return;
  if (Date.now() - launchedAt < 4000) return;   // a game is already starting: ignore repeated presses
  launchedAt = Date.now(); holdPad();
  Sound.blip('launch');
  toast(g.platform ? 'Starting ' + g.title + ' in ' + EMU_NAME[g.platform] : g.installed ? 'Launching ' + g.title : 'Opening ' + g.title + ' in Steam');
  const r = await window.api.launch(g);
  if (r && r.msg) { toast(r.msg); launchedAt = 0; padHold = 0; return; }   // nothing started, so give the controller back
  if (r && r.note) toast(r.note);   // the emulator is missing or would not start, so do not count it as played
  if (g.installed) { const s = lib.stats[g.id] || (lib.stats[g.id] = { count: 0, last: 0 }); s.count++; s.last = Date.now(); saveLib(); info(); }
}
async function load() {
  const id = view[sel] && view[sel].id;
  $('#title').textContent = 'Scanning libraries…';
  all = await window.api.games();
  view = id ? [{ id }] : []; sel = 0; applyFilter(true);   // keep the same game selected after a rescan
}
let genreTimer;
window.api.onGenres(({ ids, genres, desc }) => {
  const set = new Set(ids);
  for (const g of all) if (set.has(g.id)) { g.genres = genres; if (desc) g.desc = desc; }
  const cur = view[sel]; if (flipped && cur && set.has(cur.id)) buildBack(live.get(sel));
  clearTimeout(genreTimer);
  genreTimer = setTimeout(() => { genre === 'all' ? (renderChips(), info()) : applyFilter(true); }, 800);
});

// ---------- big picture ----------
let idleT;
function setBP(on) { bp = on; document.body.classList.toggle('bp', on); window.api.fullscreen(on); info(); if (on) wake(); else document.body.classList.remove('idle'); }
function wake() { document.body.classList.remove('idle'); clearTimeout(idleT); if (bp) idleT = setTimeout(() => document.body.classList.add('idle'), 3000); }

// ---------- input ----------
$('#bpbtn').onclick = () => setBP(!bp);
$('#genre').onchange = e => { genre = e.target.value; sel = 0; applyFilter(); }; $('#rescan').onclick = () => load();
$('#sort').value = sort; $('#sort').onchange = e => { sort = e.target.value; try { localStorage.setItem('caseshelf.sort', sort); } catch {} applyFilter(true); };
$('#surprise').onclick = surprise; $('#sound').onclick = toggleSound;
addEventListener('click', e => { const b = e.target.closest && e.target.closest('button'); if (b) b.blur(); }, true);   // so Enter and Space never re-click a button
$('#theme').onclick = cycleTheme; $('#zin').onclick = () => zoom(-0.9); $('#zout').onclick = () => zoom(0.9); themeLabel();
$('#q').oninput = e => { q = e.target.value.toLowerCase().trim(); sel = 0; applyFilter(); };
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') { if (e.key === 'Escape' || e.key === 'Enter') e.target.blur(); return; }
  if ($('#dlg').open) return;
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;   // so Shift+G and Caps Lock still work
  if (k === 'ArrowRight' || k === 'd') move(1); else if (k === 'ArrowLeft' || k === 'a') move(-1);
  else if (k === 'ArrowDown' || k === 's') move(COLS); else if (k === 'ArrowUp' || k === 'w') move(-COLS);
  else if (k === 'PageDown') move(PER); else if (k === 'PageUp') move(-PER);
  else if (k === 'Home') { sel = 0; info(); } else if (k === 'End') { sel = view.length - 1; info(); }
  else if (k === 'Enter') launch();
  else if (k === ' ') { e.preventDefault(); toggleFlip(); } else if (k === 'f') toggleFav(); else if (k === 'h') toggleHide(); else if (k === 'x') surprise(); else if (k === 'm') toggleSound();
  else if (k === '+' || k === '=') zoom(-0.9); else if (k === '-') zoom(0.9); else if (k === '0') cam.zt = ZDEF;
  else if (k === 't') cycleTheme(); else if (k === 'g') cycleGenre(e.shiftKey ? -1 : 1); else if (k === 'r') load(); else if (k === 'l') cyclePlace();
  else if (k === 'b' || k === 'F11') setBP(!bp); else if (k === 'Escape' && bp) setBP(false);
  else if (k === '/') { e.preventDefault(); $('#q').focus(); }
});
addEventListener('pointermove', e => { mouse.x = e.clientX / innerWidth * 2 - 1; mouse.y = e.clientY / innerHeight * 2 - 1; wake(); });
let wheelAcc = 0;
addEventListener('wheel', e => { if (e.ctrlKey) { e.preventDefault(); zoom(e.deltaY * 0.012); return; } wheelAcc += e.deltaY; if (Math.abs(wheelAcc) > 60) { move(Math.sign(wheelAcc)); wheelAcc = 0; } }, { passive: false });
const raycaster = new THREE.Raycaster();
$('#c').addEventListener('click', e => {
  raycaster.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight * 2 - 1)), camera);
  const hit = raycaster.intersectObjects([...live.values()])[0];
  if (!hit) return;
  const i = hit.object.userData.index;
  if (i === sel) launch(); else { sel = i; info(); }
});
const prev = {}; let last = 0, padKind = '';
// PlayStation pads (DualShock 4, DualSense) are recognised by their USB vendor id (054c) or name.
const isPS = p => /054c|dualshock|dualsense|wireless controller|playstation|ps4|ps5/i.test(p.id || '');
// Chromium normally reports a DualShock 4 as a "standard" gamepad. When it does not (no mapping, as with some drivers),
// this turns the raw DualShock 4 layout into the standard one, so the rest of the code only ever sees one layout.
function normPad(p) {
  if (p.mapping === 'standard' || !isPS(p)) return { btn: i => !!(p.buttons[i] && p.buttons[i].pressed), ax: i => p.axes[i] || 0 };
  const raw = i => !!(p.buttons[i] && p.buttons[i].pressed), hat = p.axes[9];
  const h = typeof hat === 'number' && hat <= 1.1 ? Math.round((hat + 1) * 3.5) : -1;   // 0 up, 1 up-right, 2 right ... 7 up-left
  const dpad = [h === 0 || h === 1 || h === 7, h >= 3 && h <= 5, h >= 5 && h <= 7, h >= 1 && h <= 3];   // up, down, left, right
  const map = { 0: raw(1), 1: raw(2), 2: raw(0), 3: raw(3), 4: raw(4), 5: raw(5), 6: raw(6) || (p.axes[3] || -1) > -0.5, 7: raw(7) || (p.axes[4] || -1) > -0.5,
    8: raw(8), 9: raw(9), 10: raw(10), 11: raw(11), 12: dpad[0], 13: dpad[1], 14: dpad[2], 15: dpad[3], 16: raw(12), 17: raw(13) };
  return { btn: i => !!map[i], ax: i => i === 0 || i === 1 ? p.axes[i] || 0 : i === 3 ? p.axes[5] || 0 : 0 };
}
function setPadKind(p) {
  const k = !p ? '' : isPS(p) ? 'ps' : 'xbox';
  if (k !== padKind) { padKind = k; info(); if (k) toast(k === 'ps' ? 'PlayStation controller connected' : 'Controller connected'); }
}
// While a game is running the controller belongs to the game. Browsers keep reporting pad input to a window that is not in front,
// so without this a press meant for the game would also launch it again here.
let padHold = 0, padWasAway = false, padRelease = false;
const holdPad = () => { padHold = performance.now() + 15000; padWasAway = false; };
function pollPad(t) {
  const raw = [...navigator.getGamepads()].find(Boolean); setPadKind(raw); if (!raw) return;
  const p = normPad(raw), b = p.btn;
  if (!document.hasFocus() || document.hidden) { padWasAway = true; padRelease = true; return; }   // not in front: ignore the controller completely
  if (padHold) {   // just launched a game: wait until the game has taken focus and come back, or give up after 15 seconds
    if (!padWasAway && t < padHold) return;
    padHold = 0; padRelease = true;
  }
  if (padRelease) {   // back in front: wait until every button is let go, so a held button is not read as a new press
    if (raw.buttons.some(x => x.pressed) || Math.abs(p.ax(0)) > 0.5 || Math.abs(p.ax(1)) > 0.5) { for (let i = 0; i < 18; i++) prev[i] = b(i); return; }
    padRelease = false;
  }
  const edge = i => { const v = b(i), r = v && !prev[i]; prev[i] = v; return r; };
  const L = p.ax(0) < -0.5 || b(14), R = p.ax(0) > 0.5 || b(15), U = p.ax(1) < -0.5 || b(12), D = p.ax(1) > 0.5 || b(13);
  if ((L || R || U || D) && t - last > 170) { move(L ? -1 : R ? 1 : U ? -COLS : COLS); last = t; wake(); }
  if (Math.abs(p.ax(3)) > 0.25) zoom(p.ax(3) * 0.12);   // right stick up/down zooms
  // standard layout: 0 A/Cross, 1 B/Circle, 2 X/Square, 3 Y/Triangle, 8 Back/Share, 9 Start/Options, 11 R3, 16 Guide/PS button, 17 touchpad
  if (edge(0)) launch(); if (edge(9)) cyclePlace(); if (edge(3) || edge(16)) setBP(!bp); if (edge(4)) cycleFilter(-1); if (edge(5)) cycleFilter(1);
  if (edge(6)) cycleStatus(-1); if (edge(7)) cycleStatus(1); if (edge(2)) cycleGenre(1);
  if (edge(1)) toggleFav(); if (edge(8)) surprise(); if (edge(11) || edge(17)) toggleFlip();
}

// ---------- settings ----------
$('#set').onclick = async () => {
  const s = await window.api.getSettings();
  $('#k1').value = s.steamGridDbKey || ''; $('#k2').value = s.steamApiKey || ''; $('#k3').value = s.steamId || '';
  $('#k4').value = s.ps2Dirs || ''; $('#k6').value = s.gcDirs || '';
  $('#k8').checked = s.emuFullscreen !== false;
  $('#k9').value = s.retroarchPath || ''; $('#k10').value = s.retroDirs || ''; $('#k11').value = s.retroCores || '';
  $('#dlg').showModal();
  window.api.emuStatus().then(st => { for (const p of ['ps2', 'gc', 'retro']) { const el = $('#s-' + p); el.textContent = st[p].text; el.className = st[p].ok ? 'ok' : ''; } });
};
// Browse buttons: folders are added to the list, programs replace the field
document.querySelectorAll('#dlg [data-pick]').forEach(b => b.onclick = async () => {
  const p = await window.api.pick(b.dataset.kind); if (!p) return;
  const f = $('#' + b.dataset.pick);
  f.value = b.dataset.kind === 'dir' && f.value.trim() ? (f.value.split(';').map(x => x.trim()).includes(p) ? f.value : f.value.trim().replace(/;?$/, '; ') + p) : p;
});
$('#cancel').onclick = () => $('#dlg').close();
$('#save').onclick = async () => {
  await window.api.setSettings({ steamGridDbKey: $('#k1').value.trim(), steamApiKey: $('#k2').value.trim(), steamId: $('#k3').value.trim(),
    ps2Dirs: $('#k4').value.trim(), gcDirs: $('#k6').value.trim(), emuFullscreen: $('#k8').checked,
    retroarchPath: $('#k9').value.trim(), retroDirs: $('#k10').value.trim(), retroCores: $('#k11').value.trim() });
  $('#dlg').close(); artCache.clear(); load();
};

// ===== switching places =====
function lights(o) {
  scene.background.set(o.bg); scene.fog = o.fog ? new THREE.Fog(o.fog, o.fogNear, o.fogFar) : null;
  amb.color.set(o.amb[0]); amb.intensity = o.amb[1]; key.color.set(o.key[0]); key.intensity = o.key[1];
  for (const [l, v] of [[moon, o.moon], [acc2, o.acc2], [acc3, o.acc3]]) {
    if (!v) { l.intensity = 0; continue; }
    l.color.set(v[0]); l.intensity = v[1]; l.position.set(v[2], v[3], v[4]); l.distance = v[5] || 14;
  }
}
const THEMES = {
  bedroom: { label: 'Bedroom', build: buildBedroom,
    setup() { scene.fog = null; amb.color.set(0xffffff); acc2.intensity = 0; acc3.intensity = 0; moon.position.set(3.6, 2.8, 0.8); moon.distance = 14; },
    update() { updateTheme(); } },
  video: { label: 'Video Store', build: buildVideo,
    setup() { lights({ bg: 0x1b2230, amb: [0xffffff, 1.0], key: [0xeaf2ff, 1.6], moon: [0xfff4d8, 14, 0, 5.2, 2] }); },
    update() {} },
  backrooms: { label: 'Backrooms', build: buildBackrooms,
    setup() { lights({ bg: 0x1b180a, fog: 0x1b180a, fogNear: 10, fogFar: 25, amb: [0xfff0b0, 0.8], key: [0xfff3c4, 1.2], moon: [0xffe9a0, 14, 3.3, 4.6, -3, 12] }); },
    update(t) {   // fluorescent tubes that now and then stutter
      const f = Math.sin(t / 190) * Math.sin(t / 731) > 0.9 ? 0.5 : 1;
      key.intensity = 1.2 * f; amb.intensity = 0.8 * (0.8 + 0.2 * f); moon.intensity = 14 * f; ctx.panel.color.setRGB(f, 0.96 * f, 0.82 * f);
    } },
  arcade: { label: 'Neon Arcade', build: buildArcade,
    setup() { lights({ bg: 0x05040c, amb: [0x8f7cff, 0.45], key: [0xcdbbff, 1.0], moon: [0x39e6ff, 16, 4.2, 2.6, 1.8, 10], acc2: [0xff3ea5, 18, -4.4, 3.4, 1.6, 10], acc3: [0x8c5cff, 10, 0, 5.0, 1.2, 10] }); },
    update(t) {
      let f = 0.88 + 0.12 * Math.sin(t / 230); if (Math.sin(t / 1700) > 0.985) f = 0.25;   // the sign buzzes and blinks
      ctx.sign.color.setScalar(f); acc2.intensity = 18 * f;
    } },
  cabin: { label: 'Log Cabin', build: buildCabin,
    setup() { lights({ bg: 0x120b07, amb: [0xffd9a8, 0.5], key: [0xffc27a, 1.1], moon: [0xffb066, 12, 3.6, 1.8, 1.0, 12], acc2: [0xff7a2a, 22, 4.5, 0.7, 0.9, 9] }); },
    update(t) { const f = 0.8 + 0.2 * Math.sin(t / 90) * Math.sin(t / 37 + 1) + 0.05 * Math.sin(t / 230); ctx.fire.color.setRGB(f, f * 0.9, f * 0.7); acc2.intensity = 22 * f; } },
  station: { label: 'Space Station', build: buildStation,
    setup() { lights({ bg: 0x03050a, amb: [0xa9c8ff, 0.55], key: [0xe0ecff, 1.0], moon: [0x4fb8ff, 14, 3.6, 3.0, 1.2, 12], acc2: [0xff3b2f, 6, -4.6, 3.3, 0.8, 6] }); },
    update(t) { const on = Math.sin(t / 420) > 0.2 ? 1 : 0.1; ctx.beacon.color.setRGB(on, 0.23 * on, 0.18 * on); acc2.intensity = 6 * on; } },
  deepsea: { label: 'Deep Sea', build: buildDeepSea,
    setup() { lights({ bg: 0x031420, fog: 0x052a3a, fogNear: 7, fogFar: 22, amb: [0x5fd0c8, 0.5], key: [0x9fe8ff, 0.9], moon: [0x44d0e0, 16, 3.6, 3.2, 1.3, 12] }); },
    update(t) { ctx.sea.offset.x = (t / 60000) % 1; moon.intensity = 16 * (0.85 + 0.15 * Math.sin(t / 700) * Math.sin(t / 1900)); } },
  tatami: { label: 'Tatami Room', build: buildTatami,
    setup() { lights({ bg: 0x120e0a, amb: [0xfff0d6, 0.8], key: [0xffe9c6, 1.1], moon: [0xffe0b0, 10, 3.6, 2.4, 1.2, 12], acc2: [0xffc27a, 10, -3.5, 3.2, 0.9, 9] }); },
    update(t) { acc2.intensity = 10 * (0.95 + 0.05 * Math.sin(t / 400)); } },
  haunted: { label: 'Haunted Mansion', build: buildHaunted,
    setup() { lights({ bg: 0x07050d, fog: 0x0b0814, fogNear: 9, fogFar: 26, amb: [0x8a7bd6, 0.4], key: [0xb7aaff, 0.8], moon: [0x9fb4ff, 12, 3.8, 3.2, 0.8, 12], acc2: [0xffa24a, 10, -4.4, 1.8, 0.8, 8] }); },
    update(t) {
      const c = t % 14000, flash = c < 90 || (c > 200 && c < 270) ? 1 : 0;   // now and then, lightning
      amb.intensity = 0.4 + flash * 1.3; ctx.winGlass.color.setScalar(0.7 + 0.5 * flash);
      const f = 0.85 + 0.15 * Math.sin(t / 70) * Math.sin(t / 53); acc2.intensity = 10 * f; ctx.flames.color.setRGB(f, 0.75 * f, 0.38 * f);
    } }
};
let themeId = 'bedroom'; try { themeId = localStorage.getItem('caseshelf.place') || 'bedroom'; } catch {}
if (!THEMES[themeId]) themeId = 'bedroom';
function applyTheme(id) {
  if (room) {
    scene.remove(room);
    room.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach(m => m.dispose()); });
    roomTex.forEach(t => t.dispose());
  }
  room = new THREE.Group(); roomTex = []; ctx = {}; scene.add(room);
  themeId = id; const T = THEMES[id];
  T.build(); T.setup();
  $('#place').textContent = 'Place: ' + T.label;
  $('#theme').style.display = id === 'bedroom' ? '' : 'none';   // day/night only matters where there is a window
  try { localStorage.setItem('caseshelf.place', id); } catch {}
  Sound.setPlace(id, dayK > 0.5);
}
function cyclePlace() { const ids = Object.keys(THEMES); applyTheme(ids[(ids.indexOf(themeId) + 1) % ids.length]); toast(THEMES[themeId].label); }
$('#place').onclick = cyclePlace;
applyTheme(themeId);

requestAnimationFrame(frame);
try { if (localStorage.getItem('caseshelf.sound') === '1') Sound.set(true); } catch {}
soundLabel();
window.api.libGet().then(l => { lib = { favs: {}, hidden: {}, stats: {}, ...(l || {}) }; }).catch(() => {}).finally(load);
