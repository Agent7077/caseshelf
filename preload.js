const { contextBridge, ipcRenderer: r } = require('electron');
contextBridge.exposeInMainWorld('api', {
  games: () => r.invoke('games'),
  art: g => r.invoke('art', g),
  launch: g => r.invoke('launch', g),
  getSettings: () => r.invoke('settings:get'),
  setSettings: s => r.invoke('settings:set', s),
  fullscreen: on => r.invoke('fullscreen', on),
  emuStatus: () => r.invoke('emu:status'),
  pick: kind => r.invoke('pick', kind),
  libGet: () => r.invoke('lib:get'),
  libSet: l => r.invoke('lib:set', l),
  onGenres: cb => r.on('genres', (e, d) => cb(d))
});
