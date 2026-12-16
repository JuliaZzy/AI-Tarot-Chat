import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { loadEnv } from 'vite'

const env = { ...loadEnv('production', process.cwd(), ''), ...process.env }
const base = env.VITE_API_BASE_URL || ''
if (!/^https?:\/\//.test(base) || /\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(base)) {
  throw new Error('APK 需要手机可访问的 VITE_API_BASE_URL。局域网测试可填 http://电脑局域网IP:8000；发布时使用 HTTPS。')
}
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm'
function run(args) {
  const result = spawnSync(npm, args, { stdio: 'inherit', env, shell: process.platform === 'win32' })
  if (result.status !== 0) process.exit(result.status || 1)
}
run(['run', 'build:web'])
if (!existsSync('android')) run(['exec', '--', 'cap', 'add', 'android'])
// HTTP is permitted only by the debug build, for testing on the same Wi-Fi.
// Release builds retain Android's default cleartext restriction.
const debugDir = 'android/app/src/debug'
const { mkdirSync } = await import('node:fs')
mkdirSync(debugDir, { recursive: true })
writeFileSync(`${debugDir}/AndroidManifest.xml`, `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android" xmlns:tools="http://schemas.android.com/tools">
  <application android:usesCleartextTraffic="true" tools:replace="android:usesCleartextTraffic" />
</manifest>\n`)
// Capacitor's local HTTPS origin needs mixed content only in LAN debug builds.
const config = JSON.parse(readFileSync('capacitor.config.json', 'utf8'))
config.android.allowMixedContent = base.startsWith('http://')
writeFileSync('capacitor.config.json', JSON.stringify(config, null, 2) + '\n')
run(['exec', '--', 'cap', 'sync', 'android'])
console.log('Android 工程已同步。使用 Android Studio，或在 android 目录运行 gradlew.bat assembleDebug。')
