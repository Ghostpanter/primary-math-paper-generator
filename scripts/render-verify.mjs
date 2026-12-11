/**
 * 生成参考题型样卷 HTML → Chrome 无头打印 PDF → pdftoppm 出图
 * 使用动态 import 编译后的逻辑：先用 vite-node 不方便，这里内联调用 dist 不可行。
 * 改为启动临时 vite preview + 注入脚本，或直接用 puppeteer-less chrome 打开 file HTML。
 *
 * 本脚本读取预先由 generate-sample-html.mjs 写出的 HTML。
 */
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const outDir = '/workspace/reference-papers/output'
const htmlPath = path.join(outDir, 'sample-paper.html')
const pdfPath = path.join(outDir, 'sample-paper.pdf')

if (!fs.existsSync(htmlPath)) {
  console.error('missing', htmlPath)
  process.exit(1)
}

fs.mkdirSync(outDir, { recursive: true })

const chrome = '/usr/bin/google-chrome'
const r = spawnSync(
  chrome,
  [
    '--headless=new',
    '--disable-gpu',
    '--no-sandbox',
    '--allow-file-access-from-files',
    `--print-to-pdf=${pdfPath}`,
    '--print-to-pdf-no-header',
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

const ppm = spawnSync('pdftoppm', ['-png', '-r', '120', pdfPath, path.join(outDir, 'page')], {
  encoding: 'utf8',
})
console.log(ppm.stdout || '')
console.error(ppm.stderr || '')
console.log('done', fs.readdirSync(outDir).filter((f) => f.endsWith('.png') || f.endsWith('.pdf')))
