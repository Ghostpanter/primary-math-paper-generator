/**
 * 生成二年级上册期末：预览 HTML→PDF→PNG，以及 Word→PDF→PNG，便于对比列数/标题。
 */
import { spawnSync, execSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(__dirname, '..')
const outDir = path.join(root, 'docs/samples/v1.3-word-layout')
fs.mkdirSync(outDir, { recursive: true })

const require = createRequire(import.meta.url)
const tsx = path.join(root, 'node_modules/.bin/tsx')

// 1) 用临时 TS 生成 HTML + docx
const genTs = path.join(outDir, '.gen-word-layout-temp.ts')
fs.writeFileSync(
  genTs,
  `
import fs from 'node:fs'
import path from 'node:path'
import { buildGrade2UpperFinal } from '../../../src/generators/grade-papers'
import { exportPaperToDocxBlob } from '../../../src/utils/export-word'
import { fontCssFor, majorSectionTitle, subQuestionTitle, type PaperBlock, type PaperSection } from '../../../src/types/paper'
import { paginateBlocks, heightsForPaper, A4_CONTENT_HEIGHT_MM } from '../../../src/utils/pagination'
import { displayFigureHtml, prefersRasterDisplay } from '../../../src/utils/image-insert'
import { headerForPage, footerForPage } from '../../../src/utils/chrome'
import { blockLayout } from '../../../src/utils/layout'
import { resolveFigureWidth, blockFigureEntries, blockFigureWidth } from '../../../src/utils/figure-size'
import { createShapesBlock } from '../../../src/generators/shapes'
import { createCustomItem } from '../../../src/generators/custom'

const outDir = ${JSON.stringify(outDir)}
const paper = buildGrade2UpperFinal(20261212)
paper.meta.school = ''
paper.meta.className = ''
paper.meta.studentName = ''

// 给「填一填」加一张原图，验证 Word 导出原图
const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABgAAAAYCAYAAADgdz34AAAAJUlEQVR42mPQ26L3n5aYYdSCUQtGLRi1YNSCUQtGLRi1YGhYAACPSqH9G/fCtQAAAABJRU5ErkJggg=='
const fill = paper.blocks.find((b) => b.type === 'custom' && b.title === '填一填')
if (fill && fill.type === 'custom' && fill.items[0]) {
  fill.items[0].imageDataUrl = png
  fill.items[0].preferVector = false
  fill.items[0].figureWidthPx = 120
  fill.items[0].stem = '1 米 =（　　）厘米。（下图）'
}

// 追加一个非自定义题型（图形认识），第 1 张图单独保存宽度 180px，验证非自定义题的单图缩放
const shapes = createShapesBlock({ title: '图形认识', count: 3, seed: 7 })
shapes.items = shapes.items.slice(0, 3)
if (shapes.items[0]) {
  shapes.figureWidths = { [\`item.\${shapes.items[0].id}\`]: 180 }
}
paper.blocks.push(shapes)
paper.sections?.push({ id: 'sec_shapes_sample', title: '图形认识', score: 20, blockIds: [shapes.id] })

function sectionInfo(blockId: string) {
  if (!paper.sections?.length) return null
  const si = paper.sections.findIndex((s) => s.blockIds.includes(blockId))
  if (si < 0) return null
  const section = paper.sections[si]
  const pos = section.blockIds.indexOf(blockId)
  const block = paper.blocks.find((b) => b.id === blockId)
  const multi = section.blockIds.length > 1
  let sub: string | null = null
  if (block && block.title.trim()) {
    sub = multi ? subQuestionTitle(pos + 1, block.title, block.score) : block.title
  }
  return { section, si, pos, multi, sub, isStart: pos === 0 }
}

function bodyOf(block: PaperBlock): string {
  const lay = blockLayout(block)
  const scale = lay.figureScale ?? 1
  if (block.type === 'mental') {
    const cols = lay.columns || block.config.columns || 4
    const showNo = lay.showItemNumbers !== false
    return \`<div class="mental" style="grid-template-columns:repeat(\${cols},1fr)">\${block.items
      .map((it, i) => \`<div class="mental-item">\${showNo ? \`\${i + 1}. \` : ''}\${it.text}</div>\`)
      .join('')}</div>\`
  }
  if (block.type === 'custom') {
    const cols = lay.columns || 1
    const showNo = lay.showItemNumbers !== false
    const box = lay.optionMark === 'box'
    const items = block.items
      .map((it, i) => {
        const kind = prefersRasterDisplay(it) ? 'raster' : 'svg'
        const w = resolveFigureWidth({ figureScale: scale, figureWidthPx: it.figureWidthPx, kind })
        const fig = displayFigureHtml(it, w)
        const opts = it.options?.length
          ? \`<div class="opts">\${it.options
              .map((o, oi) =>
                box
                  ? \`<span class="choice">\${o}<span class="opt-box">□</span></span>\`
                  : \`<span class="choice">\${String.fromCharCode(65 + oi)}. \${o}</span>\`,
              )
              .join('　')}</div>\`
          : ''
        return \`<div class="custom-item"><div class="stem">\${showNo ? \`\${i + 1}. \` : ''}\${it.stem}</div>\${
          fig ? \`<div class="fig" style="width:\${w}px">\${fig}</div>\` : ''
        }\${opts}</div>\`
      })
      .join('')
    return \`<div class="custom-block" style="display:grid;grid-template-columns:repeat(\${cols},1fr);gap:8px">\${items}</div>\`
  }
  if (block.type === 'shapes') {
    const items = blockFigureEntries(block).map(({ key, svg }, i) => {
      const w = resolveFigureWidth({ figureScale: scale, figureWidthPx: blockFigureWidth(block, key), kind: 'svg' })
      const it = block.items[i]
      return \`<div class="media"><div>\${i + 1}. \${it?.prompt ?? ''}</div><div class="fig" style="width:\${w}px" data-fig-key="\${key}" data-fig-width="\${w}">\${svg}</div></div>\`
    })
    return \`<div class="shapes" style="display:grid;grid-template-columns:repeat(\${lay.columns || 2},1fr);gap:8px">\${items.join('')}</div>\`
  }
  return ''
}

const estimates = heightsForPaper(paper.blocks, paper.meta.fontSize)
const pages = paginateBlocks(paper.blocks.map((b) => b.id), estimates, A4_CONTENT_HEIGHT_MM, 22)
const byId = new Map(paper.blocks.map((b) => [b.id, b]))
const totalPages = pages.length
const font = fontCssFor(paper.meta.fontFamily)

const pageHtml = pages
  .map((pg, pi) => {
    const h = headerForPage(paper.meta, { page: pi + 1, pages: totalPages, isFirst: pi === 0 })
    const f = footerForPage(paper.meta, { page: pi + 1, pages: totalPages, isFirst: pi === 0 })
    const blocks = pg.blockIds
      .map((id) => {
        const block = byId.get(id)!
        const info = sectionInfo(id)
        let head = ''
        if (info) {
          if (info.isStart) head += \`<h2 class="major">\${majorSectionTitle(info.si, info.section.title, info.section.score)}</h2>\`
          if (info.sub) head += \`<h3 class="sub">\${info.sub}</h3>\`
        } else {
          head += \`<h3>\${block.title}</h3>\`
        }
        if (block.stem) head += \`<p class="stem">\${block.stem}</p>\`
        return \`<section class="block">\${head}\${bodyOf(block)}</section>\`
      })
      .join('\\n')
    return \`<div class="paper-page">
      <div class="chrome">\${h.left}<span>\${h.center}</span>\${h.right}</div>
      \${pi === 0 ? \`<h1>\${paper.meta.title}</h1><div class="meta">学校：________ 班级：________ 姓名：________ 日期：\${paper.meta.date} 满分：\${paper.meta.totalScore}</div>\` : ''}
      \${blocks}
      <div class="footer">\${f.center}</div>
    </div>\`
  })
  .join('\\n')

const html = \`<!doctype html><html><head><meta charset="utf-8"/>
<style>
  @page { size: A4; margin: 0; }
  body { margin:0; font-family:\${font}; font-size:\${paper.meta.fontSize}px; }
  .paper-page { width:210mm; min-height:297mm; padding:12mm 14mm 16mm; box-sizing:border-box; page-break-after:always; position:relative; }
  .paper-page:last-child { page-break-after:auto; }
  h1 { text-align:center; font-size:1.35em; margin:0 0 8px; }
  .meta { text-align:center; margin-bottom:12px; border-bottom:1px solid #bbb; padding-bottom:8px; font-size:.92em; }
  .major { font-size:1.12em; margin:10px 0 4px; }
  .sub { font-size:1.02em; margin:6px 0 8px; }
  .mental { display:grid; gap:8px 10px; }
  .fig img, .fig svg { width:100%; height:auto; display:block; }
  .fig { margin:4px auto; }
  .footer { position:absolute; bottom:8mm; left:14mm; right:14mm; text-align:center; font-size:13px; }
  .chrome { display:grid; grid-template-columns:1fr 2fr 1fr; font-size:.92em; margin-bottom:8px; }
  .chrome span { text-align:center; }
</style></head><body>\${pageHtml}</body></html>\`

fs.writeFileSync(path.join(outDir, 'preview-grade2-upper.html'), html)
fs.writeFileSync(path.join(outDir, 'paper-grade2-upper.json'), JSON.stringify(paper, null, 2))

async function main() {
  const blob = await exportPaperToDocxBlob(paper)
  const buf = Buffer.from(await blob.arrayBuffer())
  fs.writeFileSync(path.join(outDir, 'export-grade2-upper.docx'), buf)
  console.log('wrote html, json, docx')
}
main().catch((e) => { console.error(e); process.exit(1) })
`,
)

try {
  execSync(`"${tsx}" "${genTs}"`, { cwd: root, stdio: 'inherit' })
} finally {
  try { fs.unlinkSync(genTs) } catch {}
}

const htmlPath = path.join(outDir, 'preview-grade2-upper.html')
const previewPdf = path.join(outDir, 'preview-grade2-upper.pdf')
const docxPath = path.join(outDir, 'export-grade2-upper.docx')
const wordPdf = path.join(outDir, 'export-grade2-upper.pdf')

const chrome = '/usr/bin/google-chrome'
let r = spawnSync(
  chrome,
  [
    '--headless=new',
    '--disable-gpu',
    '--no-sandbox',
    '--allow-file-access-from-files',
    '--no-pdf-header-footer',
    `--print-to-pdf=${previewPdf}`,
    `file://${htmlPath}`,
  ],
  { encoding: 'utf8' },
)
if (r.status !== 0) {
  console.error('chrome preview failed', r.stderr)
  process.exit(r.status || 1)
}

// LibreOffice docx → pdf
r = spawnSync(
  'soffice',
  ['--headless', '--convert-to', 'pdf', '--outdir', outDir, docxPath],
  { encoding: 'utf8' },
)
console.log(r.stdout || '')
console.error(r.stderr || '')
if (r.status !== 0) {
  console.error('soffice failed', r.status)
  process.exit(r.status || 1)
}

for (const prefix of ['preview-page', 'word-page']) {
  for (const f of fs.readdirSync(outDir)) {
    if (f.startsWith(prefix) && f.endsWith('.png')) fs.unlinkSync(path.join(outDir, f))
  }
}

spawnSync('pdftoppm', ['-png', '-r', 120, previewPdf, path.join(outDir, 'preview-page')], {
  encoding: 'utf8',
  stdio: 'inherit',
})
spawnSync('pdftoppm', ['-png', '-r', 120, wordPdf, path.join(outDir, 'word-page')], {
  encoding: 'utf8',
  stdio: 'inherit',
})

console.log('done', fs.readdirSync(outDir).filter((f) => f.endsWith('.png') || f.endsWith('.pdf') || f.endsWith('.docx')))
