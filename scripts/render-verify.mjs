/**
 * 生成参考题型样卷 HTML → Chrome 无头打印 PDF（无页眉页脚）→ pdftoppm 出图
 */
import { spawnSync, execSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(__dirname, '..')
const outDir = process.env.SAMPLE_OUT || '/workspace/reference-papers/output'
const htmlPath = path.join(outDir, 'sample-paper.html')
const pdfPath = path.join(outDir, 'sample-paper.pdf')

fs.mkdirSync(outDir, { recursive: true })

// 先生成 HTML
const tsx = path.join(root, 'node_modules/.bin/tsx')
const gen = path.join(root, 'scripts/generate-sample-html.ts')
execSync(`"${tsx}" "${gen}"`, { cwd: root, stdio: 'inherit', env: process.env })

if (!fs.existsSync(htmlPath)) {
  console.error('missing', htmlPath)
  process.exit(1)
}

const chrome = '/usr/bin/google-chrome'
const r = spawnSync(
  chrome,
  [
    '--headless=new',
    '--disable-gpu',
    '--no-sandbox',
    '--allow-file-access-from-files',
    '--no-pdf-header-footer',
    `--print-to-pdf=${pdfPath}`,
    `file://${htmlPath}`,
  ],
  { encoding: 'utf8' },
)
console.log(r.stdout || '')
console.error(r.stderr || '')
if (r.status !== 0) {
  console.error('chrome failed', r.status)
  process.exit(r.status || 1)
}

// 清理旧图
for (const f of fs.readdirSync(outDir)) {
  if (/^page-\d+\.png$/.test(f) || /^sample-page-\d+\.png$/.test(f)) {
    fs.unlinkSync(path.join(outDir, f))
  }
}

const ppm = spawnSync('pdftoppm', ['-png', '-r', 140, pdfPath, path.join(outDir, 'page')], {
  encoding: 'utf8',
})
console.log(ppm.stdout || '')
console.error(ppm.stderr || '')

// 规范化文件名 page-1.png ...
for (const f of fs.readdirSync(outDir)) {
  const m = /^page-0*(\d+)\.png$/.test(f) && f.match(/^page-0*(\d+)\.png$/)
  if (m) {
    const n = Number(m[1])
    const dest = path.join(outDir, `page-${n}.png`)
    const src = path.join(outDir, f)
    if (src !== dest) {
      fs.renameSync(src, dest)
    }
  }
}

console.log(
  'done',
  fs.readdirSync(outDir).filter((f) => f.endsWith('.png') || f.endsWith('.pdf') || f.endsWith('.html')),
)
