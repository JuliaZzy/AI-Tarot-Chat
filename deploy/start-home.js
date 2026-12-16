const { spawn } = require('child_process')
const path = require('path')

if (process.platform !== 'win32') {
  console.error('数据库和 Tailscale 隧道只在 Windows 主机上启动。这台电脑用 npm run dev。')
  process.exit(1)
}

const child = spawn(
  'powershell',
  ['-NoProfile', '-File', path.join(__dirname, 'start-home-tunnel.ps1')],
  { stdio: 'inherit' },
)

child.on('exit', (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal)
    return
  }
  process.exit(code ?? 1)
})
