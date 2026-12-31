// Starts Vite dev server and opens Electron desktop window once ready
const { spawn } = require('child_process');
const path = require('path');

const root = path.join(__dirname, '..');
const vite = spawn('npm.cmd', ['run', 'dev'], { cwd: root, stdio: 'inherit', shell: true });

setTimeout(() => {
  const electron = spawn('npx.cmd', ['electron', '.', '--dev'], { cwd: root, stdio: 'inherit', shell: true });
  electron.on('close', () => {
    vite.kill();
    process.exit(0);
  });
}, 3000);
