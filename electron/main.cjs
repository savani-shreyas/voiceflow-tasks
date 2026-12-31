const { app, BrowserWindow, Tray, Menu, ipcMain, Notification, nativeImage } = require('electron');
const path = require('path');
const { execFile } = require('child_process');

const isDev = process.argv.includes('--dev');
const delayedArgIdx = process.argv.indexOf('--delayed-start');
const delayedStartSec =
  delayedArgIdx !== -1 ? Math.max(0, parseInt(process.argv[delayedArgIdx + 1] || '60', 10) || 60) : 0;

let mainWindow = null;
let tray = null;
let isQuitting = false;

// Single instance lock so PC startup never opens duplicates
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
  });
}

function getIconPath() {
  const fs = require('fs');
  const distIcon = path.join(__dirname, '..', 'dist', 'icon-192.png');
  if (fs.existsSync(distIcon)) return distIcon;
  return path.join(__dirname, '..', 'public', 'icon-192.png');
}

function createWindow(showImmediately = true) {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 420,
    minHeight: 620,
    title: 'VoiceFlow Tasks — Voice Tasks & Alarms',
    backgroundColor: '#0B0F1A',
    icon: getIconPath(),
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  mainWindow.once('ready-to-show', () => {
    if (showImmediately) {
      mainWindow.show();
      mainWindow.focus();
    }
  });

  // Hide to system tray when closed so background alarms keep ringing!
  mainWindow.on('close', (e) => {
    if (!isQuitting) {
      e.preventDefault();
      mainWindow.hide();
    }
  });
}

function createTray() {
  try {
    const img = nativeImage.createFromPath(getIconPath()).resize({ width: 16, height: 16 });
    tray = new Tray(img);
  } catch {
    tray = new Tray(nativeImage.createEmpty());
  }

  const menu = Menu.buildFromTemplate([
    {
      label: 'Open VoiceFlow Tasks',
      click: () => {
        if (mainWindow) {
          mainWindow.show();
          mainWindow.focus();
        }
      },
    },
    { type: 'separator' },
    {
      label: 'Quit Completely',
      click: () => {
        isQuitting = true;
        app.quit();
      },
    },
  ]);

  tray.setToolTip('VoiceFlow Tasks — Background Alarms Active');
  tray.setContextMenu(menu);
  tray.on('double-click', () => {
    if (mainWindow) {
      mainWindow.show();
      mainWindow.focus();
    }
  });
}

function runAutostartScript(scriptName, args = []) {
  return new Promise((resolve) => {
    if (process.platform !== 'win32') {
      resolve({ ok: false, message: 'Auto-start script is configured for Windows.' });
      return;
    }
    const scriptPath = path.join(__dirname, '..', 'scripts', scriptName);
    execFile(
      'powershell.exe',
      ['-ExecutionPolicy', 'Bypass', '-File', scriptPath, ...args],
      (err, stdout, stderr) => {
        if (err) resolve({ ok: false, message: stderr || err.message });
        else resolve({ ok: true, message: stdout.trim() });
      }
    );
  });
}

ipcMain.handle('autostart:status', async () => {
  if (app.isPackaged && process.platform === 'win32') {
    const settings = app.getLoginItemSettings({ args: ['--delayed-start', '60'] });
    return { enabled: Boolean(settings.openAtLogin), delaySec: 60, platform: process.platform };
  }
  return new Promise((resolve) => {
    if (process.platform !== 'win32') {
      resolve({ enabled: false, delaySec: 60, platform: process.platform });
      return;
    }
    execFile('schtasks', ['/Query', '/TN', 'VoiceFlowTasksAutoStart'], (err) => {
      resolve({ enabled: !err, delaySec: 60, platform: process.platform });
    });
  });
});

ipcMain.handle('autostart:set', async (_ev, enabled, delaySec = 60) => {
  // Packaged Windows EXE uses native Electron login item + --delayed-start 60 flag!
  if (app.isPackaged && process.platform === 'win32') {
    try {
      app.setLoginItemSettings({
        openAtLogin: Boolean(enabled),
        path: process.execPath,
        args: enabled ? ['--delayed-start', String(delaySec)] : [],
      });
      return {
        ok: true,
        enabled: Boolean(enabled),
        delaySec,
        message: enabled
          ? `Enabled! VoiceFlow Tasks will automatically open ${delaySec} seconds after Windows login.`
          : 'Auto-start disabled.',
      };
    } catch (err) {
      return { ok: false, enabled: false, delaySec, message: err.message };
    }
  }
  if (enabled) {
    const res = await runAutostartScript('install-autostart.ps1', ['-DelaySeconds', String(delaySec)]);
    return { ok: res.ok, enabled: res.ok, delaySec, message: res.message };
  }
  const res = await runAutostartScript('uninstall-autostart.ps1');
  return { ok: res.ok, enabled: false, delaySec, message: res.message };
});

ipcMain.handle('alarm:showWindow', async (_ev, payload) => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.setAlwaysOnTop(true);
    mainWindow.focus();
    mainWindow.flashFrame(true);
    setTimeout(() => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.setAlwaysOnTop(false);
        mainWindow.flashFrame(false);
      }
    }, 3500);
  }
  if (Notification.isSupported()) {
    new Notification({
      title: payload.title || 'VoiceFlow Alarm',
      body: payload.body || 'Task reminder is due now!',
      urgency: 'critical',
    }).show();
  }
});

ipcMain.handle('app:notify', async (_ev, payload) => {
  if (Notification.isSupported()) {
    new Notification({ title: payload.title, body: payload.body }).show();
  }
});

app.whenReady().then(() => {
  // Feature #2: If launched with --delayed-start 60, wait 60 seconds silently then pop open!
  if (delayedStartSec > 0) {
    createWindow(false);
    createTray();
    setTimeout(() => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.show();
        mainWindow.focus();
      }
    }, delayedStartSec * 1000);
  } else {
    createWindow(true);
    createTray();
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow(true);
    else if (mainWindow) mainWindow.show();
  });
});

app.on('before-quit', () => {
  isQuitting = true;
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin' && isQuitting) app.quit();
});
