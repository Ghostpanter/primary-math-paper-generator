/**
 * 生成参考样例卷 HTML + 用 Chrome 打印 PDF，再 pdftoppm 出图。
 * 用法: node scripts/render-sample.mjs
 */
import { createRequire } from 'module'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { execSync, spawnSync } from 'child_process'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(__dirname, '..')
const outDir = '/workspace/reference-papers/output'
fs.mkdirSync(outDir, { recursive: true })

// 用 vitest/vite 的 ts 编译太重，这里直接动态编译关键文件：
// 通过 npx vite-node 或 tsx 跑 TS。优先 tsx / vite-node。
function runTsExport() {
  const tmp = path.join(outDir, 'export-sample.ts')
  fs.writeFileSync(
    tmp,
    `
import { writeFileSync } from 'fs'
import { buildReferenceSamplePaper } from '../../primary-math-paper-generator/src/generators/sample-paper'
import { CN_SECTION } from '../../primary-math-paper-generator/src/types/paper'

const paper = buildReferenceSamplePaper(20261211)
writeFileSync('${outDir}/sample-paper.json', JSON.stringify(paper, null, 2))

function title(block: any, i: number) {
  let t = block.title.replace(/^[一二三四五六七八九十]+[、.．]\\s*/, '').replace(/（\\d+分）/g, '')
  const score = block.score != null ? '（' + block.score + '分）' : ''
  return (CN_SECTION[i] || String(i + 1)) + '、' + t + score
}

function blockHtml(block: any, i: number): string {
  const head = (block.pinyin ? '<div class="py">' + block.pinyin + '</div>' : '') +
    '<h3>' + title(block, i) + '</h3>'
  const svg = (s: string) => '<div class="svg">' + s + '</div>'
  switch (block.type) {
    case 'mental': {
      const cols = block.config.columns || 4
      const items = block.items.map((it: any, idx: number) =>
        '<div class="m">' + (idx + 1) + '. ' + it.text + '</div>').join('')
      return head + '<div class="mental" style="grid-template-columns:repeat(' + cols + ',1fr)">' + items + '</div>'
    }
    case 'train':
      return head + block.items.map((it: any) => svg(it.svg)).join('')
    case 'connect':
      return head + svg(block.item.svg)
    case 'solids':
      return head + svg(block.svg) + '<ol>' + block.questions.map((q: any) => '<li>' + q.text + '</li>').join('') + '</ol>'
    case 'blocks':
      return head + '<div class="row">' + block.items.map((it: any) => svg(it.svg) + '<div class="ans">（　　）个</div>').join('') + '</div>'
    case 'blocks-match':
      return head + '<div>目标</div>' + svg(block.targetSvg) +
        '<div class="row">' + block.candidateSvgs.map((s: string, j: number) => svg(s) + '<div>' + block.labels[j] + '</div>').join('') + '</div>'
    case 'blocks-layers':
      return head + svg(block.sourceSvg) + '<div class="row">' + block.candidateSvgs.map((s: string) => svg(s)).join('') + '</div>'
    case 'blocks-add':
      return head + svg(block.targetSvg) + '<div class="row">' + block.items.map((it: any) => svg(it.partialSvg) + '<div class="ans">（　　）个</div>').join('') + '</div>'
    case 'blocks-connect':
      return head + '<div class="row">' + block.topSvgs.map((s: string) => svg(s)).join('') + '</div>' +
        '<div class="row">' + block.bottomSvgs.map((s: string) => svg(s)).join('') + '</div>'
    case 'compose':
      return head + '<div class="row">' + block.targetSvgs.map((s: string) => svg(s)).join('') + '</div>' +
        '<div class="row">' + block.optionSvgs.map((s: string) => svg(s)).join('') + '</div>'
    case 'packaging':
      return head + '<div class="row">' + block.itemSvgs.map((s: string, j: number) => svg(s) + '<div>' + block.itemLabels[j] + '</div>').join('') + '</div>' +
        '<div class="row">' + block.boxSvgs.map((s: string, j: number) => svg(s) + '<div>' + block.boxLabels[j] + '</div>').join('') + '</div>'
    case 'pattern':
      return head + block.items.map((it: any, idx: number) =>
        '<div><div>' + (idx + 1) + '.</div>' + svg(it.sequenceSvg) +
        '<div class="row">' + it.choiceSvgs.map((s: string) => svg(s)).join('') + '</div></div>').join('')
    default:
      return head + '<div>（' + block.type + '）</div>'
  }
}

const body = paper.blocks.map(blockHtml).join('<hr/>')
const html = \`<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="utf-8"/>
<title>\${paper.meta.title}</title>
<style>
  @page { size: A4; margin: 14mm; }
  body { font-family: "Noto Serif CJK SC", "SimSun", serif; font-size: 14px; color: #111; }
  h1 { text-align: center; }
  h3 { margin: 10px 0 6px; }
  .py { font-size: 11px; color: #444; }
  .meta { text-align: center; margin-bottom: 12px; }
  .mental { display: grid; gap: 8px 12px; }
  .row { display: flex; flex-wrap: wrap; gap: 10px; align-items: flex-end; justify-content: center; }
  .svg { display: inline-flex; }
  .svg svg { max-width: 100%; height: auto; }
  .ans { text-align: center; }
  .page-break { page-break-before: always; }
  hr { border: none; border-top: 1px dashed #ccc; margin: 16px 0; }
</style></head><body>
<h1>\${paper.meta.title}</h1>
<div class="meta">学校：________ 班级：________ 姓名：________ 满分：\${paper.meta.totalScore}</div>
\${body}
</body></html>\`
writeFileSync('${outDir}/sample-paper.html', html)
console.log('wrote sample-paper.json/html, blocks=', paper.blocks.length)
`,
  )
  return tmp
}

const exportTs = runTsExport()

// Prefer vite-node from local, else npx tsx
let runner = null
const candidates = [
  path.join(root, 'node_modules/.bin/vite-node'),
  path.join(root, 'node_modules/.bin/tsx'),
]
for (const c of candidates) {
  if (fs.existsSync(c)) {
    runner = c
    break
  }
}

if (!runner) {
  // install tsx quickly
  console.log('installing tsx...')
  execSync('npm install -D tsx', { cwd: root, stdio: 'inherit' })
  runner = path.join(root, 'node_modules/.bin/tsx')
}

console.log('running', runner, exportTs)
execSync(`"${runner}" "${exportTs}"`, { cwd: root, stdio: 'inherit' })

const htmlPath = path.join(outDir, 'sample-paper.html')
const pdfPath = path.join(outDir, 'sample-paper.pdf')

const chrome = spawnSync(
  'google-chrome',
  [
    '--headless=new',
    '--disable-gpu',
    '--no-pdf-header-footer',
    `--print-to-pdf=${pdfPath}`,
    `file://${htmlPath}`,
  ],
  { encoding: 'utf8' },
)
console.log(chrome.stdout || '')
console.log(chrome.stderr || '')
if (chrome.status !== 0) {
  console.error('chrome failed', chrome.status)
  process.exit(1)
}

execSync(`pdftoppm -png -r 120 "${pdfPath}" "${path.join(outDir, 'sample-page')}"`, {
  stdio: 'inherit',
})
const pages = fs.readdirSync(outDir).filter((f) => f.startsWith('sample-page') && f.endsWith('.png'))
console.log('PDF pages rendered:', pages)
