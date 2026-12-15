const { app, BrowserWindow, ipcMain, shell, protocol, dialog } = require('electron');
const path = require('path'), fs = require('fs'), { spawn } = require('child_process');
const { scanAll } = require('./lib/scanners');
const { fetchArt } = require('./lib/art');
const genres = require('./lib/genres');
const emu = require('./lib/emulators');
const retro = require('./lib/retroarch');

// Portable mode: the single-file portable .exe (or a folder with a portable.txt next to CaseShelf.exe) keeps its settings,
// favorites and downloaded covers in a CaseShelf-Data folder beside it, so the whole thing can live on a USB stick.
{
  const exeDir = process.env.PORTABLE_EXECUTABLE_DIR || (fs.existsSync(path.join(path.dirname(process.execPath), 'portable.txt')) ? path.dirname(process.execPath) : '');
  if (exeDir) { try { const d = path.join(exeDir, 'CaseShelf-Data'); fs.mkdirSync(d, { recursive: true }); app.setPath('userData', d); } catch {} }
}

// Anything that goes wrong at startup is written to caseshelf.log (in %APPDATA%\caseshelf) and shown in a message box,
// so a build that "won't launch" says why instead of closing silently.
const logFile = () => path.join(app.getPath('userData'), 'caseshelf.log');
const log = m => { try { fs.mkdirSync(app.getPath('userData'), { recursive: true }); fs.appendFileSync(logFile(), new Date().toISOString() + '  ' + m + '\n'); } catch {} };
const fail = (what, e) => { const msg = what + ': ' + (e && e.stack || e); log(msg); try { dialog.showErrorBox('CaseShelf hit a problem', msg.slice(0, 1500) + '\n\nThis was saved to ' + logFile()); } catch {} };
process.on('uncaughtException', e => fail('Unexpected error', e));
process.on('unhandledRejection', e => log('Unhandled rejection: ' + (e && e.stack || e)));
// only one CaseShelf at a time; a second launch brings the first one to the front
if (!app.requestSingleInstanceLock()) app.quit();
else app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });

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
  win.webContents.on('did-fail-load', (e, code, desc, url) => fail('The window could not load ' + url, desc + ' (' + code + ')'));
  win.webContents.on('render-process-gone', (e, d) => fail('The window crashed', d.reason));
  win.webContents.on('console-message', (e, level, msg, line, src) => { if (level >= 3) log('Page error: ' + msg + ' (' + src + ':' + line + ')'); });
  win.loadURL('app://caseshelf/index.html');
}

app.whenReady().then(() => {
  log('Starting CaseShelf ' + app.getVersion() + ' on ' + process.platform + ' ' + process.arch);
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
