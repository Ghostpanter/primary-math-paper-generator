import fs from 'node:fs'
import path from 'node:path'
import { buildGrade1LowerFinal } from '../src/generators/grade-papers'
import {
  fontCssFor,
  majorSectionTitle,
  subQuestionTitle,
  type PaperBlock,
  type PaperSection,
} from '../src/types/paper'
import { paginateBlocks, heightsForPaper } from '../src/utils/pagination'
import { displayFigureHtml } from '../src/utils/image-insert'
import { headerForPage, footerForPage } from '../src/utils/chrome'

const outDir = process.env.SAMPLE_OUT || path.resolve('docs/samples/v1.3-grade1-lower')
fs.mkdirSync(outDir, { recursive: true })

const paper = buildGrade1LowerFinal(20261212)
paper.meta.school = ''
paper.meta.className = ''
paper.meta.studentName = ''

function sectionInfo(blockId: string): { section: PaperSection; si: number; pos: number; multi: boolean } | null {
  if (!paper.sections?.length) return null
  const si = paper.sections.findIndex((s) => s.blockIds.includes(blockId))
  if (si < 0) return null
  const section = paper.sections[si]
  const pos = section.blockIds.indexOf(blockId)
  return { section, si, pos, multi: section.blockIds.length > 1 }
}

function bodyOf(block: PaperBlock): string {
  if (block.type === 'mental') {
    const cols = block.config.columns || 4
    return `<div class="mental" style="grid-template-columns:repeat(${cols},1fr)">${block.items
      .map((it, i) => `<div>${i + 1}. ${it.text}</div>`)
      .join('')}</div>`
  }
  if (block.type === 'custom') {
    return block.items
      .map((it, i) => {
        const fig = displayFigureHtml(it)
        return `<div class="custom-item"><div>${i + 1}. ${it.stem}</div>${
          fig ? `<div class="fig">${fig}</div>` : ''
        }${
          it.options?.length
            ? `<div class="opts">${it.options.map((o, oi) => `${String.fromCharCode(65 + oi)}. ${o}`).join('　')}</div>`
            : ''
        }</div>`
      })
      .join('')
  }
  return `<pre>${JSON.stringify(block, null, 0).slice(0, 200)}</pre>`
}

const estimates = heightsForPaper(paper.blocks, paper.meta.fontSize)
const pages = paginateBlocks(
  paper.blocks.map((b) => b.id),
  estimates,
  240,
)
const byId = new Map(paper.blocks.map((b) => [b.id, b]))
const totalPages = pages.length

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
          if (info.pos === 0) {
            head += `<h2>${majorSectionTitle(info.si, info.section.title, info.section.score)}</h2>`
          }
          if (info.multi) {
            head += `<h3>${subQuestionTitle(info.pos + 1, block.title, block.score)}</h3>`
          }
        } else {
          head = `<h3>${block.title}</h3>`
        }
        return `<section class="block">${head}${block.stem ? `<p class="stem">${block.stem}</p>` : ''}${bodyOf(block)}</section>`
      })
      .join('\n')
    const meta =
      pi === 0
        ? `<h1 class="title">${paper.meta.title}</h1>
      <div class="meta">学校：________　班级：________　姓名：________　日期：${paper.meta.date}　满分：${paper.meta.totalScore}</div>`
        : ''
    return `<div class="page">
      <div class="chrome"><span>${h.left}</span><span>${h.center}</span><span>${h.right}</span></div>
      ${meta}
      ${blocks}
      <div class="chrome foot"><span>${f.left}</span><span>${f.center}</span><span>${f.right}</span></div>
    </div>`
  })
  .join('\n')

const html = `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8" />
<title>${paper.meta.title}</title>
<style>
  @page { size: A4; margin: 12mm; }
  body { font-family: ${fontCssFor(paper.meta.fontFamily)}; font-size: ${paper.meta.fontSize}px; color:#111; }
  .page { width: 190mm; min-height: 270mm; margin: 0 auto 16px; padding: 10mm; background:#fff; box-shadow:0 0 4px #999; page-break-after: always; position:relative; }
  .title { text-align:center; font-size:22px; margin:0 0 8px; }
  .meta { display:flex; flex-wrap:wrap; gap:12px; margin-bottom:10px; font-size:13px; }
  h2 { font-size:16px; margin:12px 0 6px; }
  h3 { font-size:14px; margin:8px 0 4px; }
  .mental { display:grid; gap:6px 10px; }
  .custom-item { margin:6px 0 10px; }
  .chrome { display:flex; justify-content:space-between; font-size:12px; color:#555; margin-bottom:6px; }
  .chrome.foot { position:absolute; left:10mm; right:10mm; bottom:6mm; margin:0; }
  .stem { color:#333; }
</style></head><body>${pageHtml}</body></html>`

fs.writeFileSync(path.join(outDir, 'sample-paper.html'), html)
fs.writeFileSync(path.join(outDir, 'sample-paper.json'), JSON.stringify(paper, null, 2))
console.log('wrote', outDir)
