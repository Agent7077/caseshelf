const { app, BrowserWindow, ipcMain, shell, protocol, dialog } = require('electron');
const path = require('path'), fs = require('fs'), { spawn } = require('child_process');
const { scanAll } = require('./lib/scanners');
const { fetchArt } = require('./lib/art');
const genres = require('./lib/genres');
const emu = require('./lib/emulators');
const retro = require('./lib/retroarch');

protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);
app.commandLine.appendSwitch('ignore-gpu-blocklist');

const MIME = { '.svg': 'image/svg+xml', '.png': 'image/png', '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
const settingsFile = () => path.join(app.getPath('userData'), 'settings.json');
const settings = () => { try { return JSON.parse(fs.readFileSync(settingsFile(), 'utf8')); } catch { return {}; } };
let win;

function runLaunch(l) {
  if (!l) return;
  if (l.type === 'uri') return shell.openExternal(l.uri);
  const c = spawn(l.path || l.cmd, l.args || [], { cwd: l.cwd, detached: true, stdio: 'ignore' });
  c.on('error', () => {}); c.unref();
}
function create() {
  win = new BrowserWindow({
    width: 1400, height: 850, backgroundColor: '#0e1417', autoHideMenuBar: true,
    icon: path.join(__dirname, 'assets', 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, autoplayPolicy: 'no-user-gesture-required' }
  });
  win.loadURL('app://caseshelf/index.html');
}

app.whenReady().then(() => {
  protocol.handle('app', req => {
    const p = path.join(__dirname, decodeURIComponent(new URL(req.url).pathname));
    if (!p.startsWith(__dirname) || !fs.existsSync(p)) return new Response('Not found', { status: 404 });
    return new Response(fs.readFileSync(p), { headers: { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' } });
  });
  create();
  genres.init(app.getPath('userData'), (ids, g, d) => { if (win && !win.isDestroyed()) win.webContents.send('genres', { ids, genres: g, desc: d }); });
});
app.on('window-all-closed', () => app.quit());

ipcMain.handle('games', async () => genres.attach(await scanAll(settings())));
ipcMain.handle('art', (e, g) => fetchArt(g, settings(), path.join(app.getPath('userData'), 'art')));
ipcMain.handle('settings:get', () => settings());
ipcMain.handle('settings:set', (e, s) => { fs.writeFileSync(settingsFile(), JSON.stringify(s, null, 2)); return true; });
// favorites, hidden games and play history live in library.json
const libFile = () => path.join(app.getPath('userData'), 'library.json');
ipcMain.handle('lib:get', () => { try { return JSON.parse(fs.readFileSync(libFile(), 'utf8')); } catch { return {}; } });
ipcMain.handle('lib:set', (e, l) => { try { fs.writeFileSync(libFile(), JSON.stringify(l)); } catch {} return true; });
ipcMain.handle('fullscreen', (e, on) => { win.setFullScreen(!!on); });

ipcMain.handle('launch', async (e, g) => {
  const l = g.launch; if (!l) return {};
  if (l.type === 'retro') return retro.launchRetro(l, settings());   // returns { msg } when RetroArch is missing or fails to start
  if (l.type === 'emu') return retro.launchRetro({ ...l, sysId: l.platform, sysName: l.platform === 'ps2' ? 'PS2' : 'GameCube' }, settings());   // PS2 and GameCube run in RetroArch cores too
  runLaunch(l); return {};
});
ipcMain.handle('emu:status', () => ({ ps2: retro.coreStatus('ps2', settings()), gc: retro.coreStatus('gc', settings()), retro: retro.retroStatus(settings()) }));
ipcMain.handle('pick', async (e, kind) => {
  const r = await dialog.showOpenDialog(win, { properties: [kind === 'dir' ? 'openDirectory' : 'openFile'] });
  return r.canceled || !r.filePaths.length ? null : r.filePaths[0];
});
