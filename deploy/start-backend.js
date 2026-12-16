const { spawn } = require('child_process')
const path = require('path')

const isWin = process.platform === 'win32'
const child = spawn(
  isWin ? 'powershell' : 'bash',
  isWin
    ? ['-NoProfile', '-File', path.join(__dirname, 'start-backend.ps1')]
    : [path.join(__dirname, 'start-backend.sh')],
  { stdio: 'inherit' },
)

child.on('exit', (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal)
    return
  }
  process.exit(code ?? 1)
})
