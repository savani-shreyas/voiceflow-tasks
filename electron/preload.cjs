const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktopAPI', {
  isElectron: true,
  getAutoStartStatus: () => ipcRenderer.invoke('autostart:status'),
  setAutoStart: (enabled, delaySec = 60) => ipcRenderer.invoke('autostart:set', enabled, delaySec),
  showAlarmWindow: (payload) => ipcRenderer.invoke('alarm:showWindow', payload),
  notify: (payload) => ipcRenderer.invoke('app:notify', payload),
});
