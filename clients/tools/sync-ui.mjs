// The native WeChat UI is the source of truth. Generated files are disposable.
import { readFileSync, writeFileSync, mkdirSync, readdirSync, cpSync, existsSync, rmSync } from 'node:fs'
import { resolve, dirname, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadEnv } from 'vite'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const source = resolve(root, 'miniprogram')
const target = resolve(root, 'clients/src')
const read = (path) => readFileSync(path, 'utf8').replace(/^\uFEFF/, '')
const write = (path, text) => { mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, text) }
const expression = (value) => value.replace(/^\{\{([\s\S]*)\}\}$/, '$1').trim()
const attr = (value) => value.replace(/&/g, '&amp;').replace(/"/g, '&quot;')

export function template(wxml) {
  return wxml.replace(/<([\w-]+)((?:\s+[^\s=/>]+(?:=(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*(\/?)>/g, (_all, originalTag, raw = '', slash) => {
    const tag = originalTag === 'block' ? 'template' : originalTag
    const attrs = [...raw.matchAll(/([^\s=]+)(?:=(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g)].map((match) => [match[1], match[2] ?? match[3] ?? match[4]])
    const values = Object.fromEntries(attrs)
    const item = values['wx:for-item'] || 'item'
    const index = values['wx:for-index'] || 'index'
    const output = []
    for (const [key, value] of attrs) {
      if (key === 'wx:for-item' || key === 'wx:for-index') continue
      if (key === 'wx:for') { output.push(`v-for="(${item}, ${index}) in ${attr(expression(value))}"`); continue }
      if (key === 'wx:key') { output.push(`:key="${value === '*this' ? item : item + '.' + value}"`); continue }
      if (key === 'wx:else') { output.push('v-else'); continue }
      if (key === 'wx:if' || key === 'wx:elif') {
        output.push(`${key === 'wx:if' ? 'v-if' : 'v-else-if'}="${attr(expression(value))}"`); continue
      }
      if (/^(bind|catch)/.test(key)) {
        const event = key.replace(/^(bind|catch):?/, '')
        output.push(`@${event}${key.startsWith('catch') ? '.stop' : ''}="${value}"`); continue
      }
      if (value === undefined) { output.push(key); continue }
      if (value.includes('{{')) {
        const chunks = value.split(/(\{\{[\s\S]*?\}\})/g).filter(Boolean)
        const expr = chunks.map((part) => part.startsWith('{{') ? `(${expression(part)})` : JSON.stringify(part)).join(' + ')
        output.push(`:${key}="${attr(expr)}"`)
      } else output.push(`${key}="${value}"`)
    }
    // Vue evaluates v-if before v-for; preserve WeChat's per-item conditions.
    if (values['wx:for'] && values['wx:if']) throw new Error('Separate wx:for and wx:if before conversion')
    return `<${tag}${output.length ? ' ' + output.join(' ') : ''}${slash ? ' /' : ''}>`
  }).replace(/<\/block>/g, '</template>')
}

function javascript(text) {
  return text
    .replace(/const\s+(\{[^\n]+\}|\w+)\s*=\s*require\("([^"]+)"\)/g, 'import $1 from "$2"')
    .replace(/module\.exports\s*=\s*\{([^}]+)\}/g, (_match, fields) => {
      const names = fields.split(',').map((field) => field.trim()).filter((field) => /^\w+$/.test(field))
      return `${names.length ? 'export { ' + names.join(', ') + ' }\n' : ''}export default { ${fields} }`
    })
    .replace(/module\.exports\s*=/g, 'export default')
    .replace(/\bwx\./g, 'uni.')
    .replace(/getCurrentPages\(\)\.slice\(-1\)\[0\]/g, '(getCurrentPages().slice(-1)[0]?.$vm || getCurrentPages().slice(-1)[0])')
}

export function sync() {
  const env = { ...loadEnv('production', resolve(root, 'clients'), ''), ...process.env }
  const config = JSON.parse(read(resolve(source, 'app.json')))
  for (const group of ['pages', 'components']) {
    for (const name of readdirSync(resolve(source, group))) {
      const stem = `${group}/${name}/${name}`
      const kind = group === 'pages' ? 'Page' : 'Component'
      let script = javascript(read(resolve(source, stem + '.js')))
      script = script.replace(new RegExp(`\\b${kind}\\(`), `export default define${kind}(`)
      const localConfig = JSON.parse(read(resolve(source, stem + '.json')))
      const components = Object.entries(localConfig.usingComponents || {})
      const imports = components.map(([tag, path], i) => `import C${i} from '${path.replace(/^\//, '../../')}.vue'`).join('\n')
      // Convert the definition first, then add explicit component imports for both targets.
      script = script.replace('export default define' + kind + '(', 'const definition = define' + kind + '(')
      const registry = components.map(([tag], i) => `${JSON.stringify(tag)}: C${i}`).join(', ')
      const css = read(resolve(source, stem + '.wxss'))
      write(resolve(target, stem + '.vue'), `<!-- Generated from miniprogram/${stem}; edit the source and run npm run sync. -->\n<template>\n${template(read(resolve(source, stem + '.wxml')))}\n</template>\n<script>\nimport { define${kind} } from '../../platform/legacy'\n${imports}\n${script}\ndefinition.components = { ${registry} }\nexport default definition\n</script>\n<style scoped>\n${css}\n</style>\n`)
    }
  }
  for (const name of readdirSync(resolve(source, 'utils'))) {
    if (!name.endsWith('.js')) continue
    if (name === 'api.js' || name === 'images.js') {
      write(resolve(target, 'utils', name), name === 'api.js'
        ? "export { default } from '../platform/api'\n"
        : "export * from '../platform/images'\n")
    } else write(resolve(target, 'utils', name), javascript(read(resolve(source, 'utils', name))))
  }
  write(resolve(target, 'pages.json'), JSON.stringify({
    pages: config.pages.map((path) => {
      const original = JSON.parse(read(resolve(source, path + '.json')))
      return { path, style: { navigationStyle: 'custom', enablePullDownRefresh: !!original.enablePullDownRefresh } }
    }),
    globalStyle: { navigationStyle: 'custom', backgroundColor: '#0f1413', navigationBarTextStyle: 'white', rpxCalcMaxDeviceWidth: 480, rpxCalcBaseDeviceWidth: 480 },
  }, null, 2))
  write(resolve(target, 'manifest.json'), JSON.stringify({
    name: 'Arcana Celadon', appid: '', versionName: '0.2.0', versionCode: '20',
    h5: { router: { mode: 'hash', base: './' }, title: 'Arcana Celadon', template: 'index.html' },
    'mp-toutiao': { appid: env.VITE_DOUYIN_APP_ID || '', setting: { urlCheck: true } },
    vueVersion: '3', uniStatistics: { enable: false },
  }, null, 2))
  write(resolve(target, 'shared.wxss'), read(resolve(source, 'app.wxss')))
  const staticSource = resolve(source, 'static')
  const staticTarget = resolve(target, 'static')
  if (existsSync(staticTarget)) rmSync(staticTarget, { recursive: true, force: true })
  if (existsSync(staticSource)) cpSync(staticSource, staticTarget, { recursive: true })
  console.log(`Synced ${config.pages.length} pages and all components from ${relative(root, source)}`)
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) sync()
