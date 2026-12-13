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
import { paginateBlocks, heightsForPaper, A4_CONTENT_HEIGHT_MM } from '../src/utils/pagination'
import { displayFigureHtml } from '../src/utils/image-insert'
import { headerForPage, footerForPage } from '../src/utils/chrome'
import { blockLayout } from '../src/utils/layout'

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
  const lay = blockLayout(block)
  if (block.type === 'mental') {
    const cols = lay.columns || block.config.columns || 4
    const showNo = lay.showItemNumbers !== false
    return `<div class="mental" style="grid-template-columns:repeat(${cols},1fr)">${block.items
      .map((it, i) => `<div class="mental-item">${showNo ? `${i + 1}. ` : ''}${it.text}</div>`)
      .join('')}</div>`
  }
  if (block.type === 'custom') {
    const showNo = lay.showItemNumbers !== false
    const box = lay.optionMark === 'box'
    return block.items
      .map((it, i) => {
        const fig = displayFigureHtml(it)
        const opts = it.options?.length
          ? `<div class="opts">${it.options
              .map((o, oi) =>
                box
                  ? `<span class="choice">${o}<span class="opt-box">□</span></span>`
                  : `<span class="choice">${String.fromCharCode(65 + oi)}. ${o}</span>`,
              )
              .join('　')}</div>`
          : ''
        return `<div class="custom-item"><div class="stem">${showNo ? `${i + 1}. ` : ''}${it.stem}</div>${
          fig ? `<div class="fig">${fig}</div>` : ''
        }${opts}</div>`
      })
      .join('')
  }
  return ''
}

const estimates = heightsForPaper(paper.blocks, paper.meta.fontSize)
const pages = paginateBlocks(
  paper.blocks.map((b) => b.id),
  estimates,
  A4_CONTENT_HEIGHT_MM,
  22,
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
          if (block.title.trim()) {
            head += info.multi
              ? `<h3>${subQuestionTitle(info.pos + 1, block.title, block.score)}</h3>`
              : `<h3>${block.title}</h3>`
          }
        } else if (block.title.trim()) {
          head = `<h3>${block.title}</h3>`
        }
        const stem =
          block.stem
            ? `<p class="block-stem">${block.stem}</p>`
            : ''
        return `<section class="block">${head}${stem}${bodyOf(block)}</section>`
      })
      .join('\n')
    const meta =
      pi === 0
        ? `<h1 class="title">${paper.meta.title}</h1>
      <div class="meta"><span>学校：________</span><span>班级：________</span><span>姓名：________</span></div>`
        : ''
    const chromeTop =
      h.left || h.center || h.right
        ? `<div class="chrome"><span>${h.left}</span><span>${h.center}</span><span>${h.right}</span></div>`
        : ''
    return `<div class="page">
      ${chromeTop}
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
  body { font-family: ${fontCssFor(paper.meta.fontFamily)}; font-size: ${paper.meta.fontSize}px; color:#111; margin:0; background:#ddd; }
  .page { width: 190mm; min-height: 270mm; margin: 8px auto; padding: 12mm 12mm 16mm; background:#fff; box-shadow:0 0 4px #999; page-break-after: always; position:relative; box-sizing: border-box; }
  .title { text-align:center; font-size:22px; margin:0 0 10px; font-weight:700; }
  .meta { display:flex; flex-wrap:wrap; gap:24px; margin-bottom:12px; font-size:14px; justify-content:center; }
  h2 { font-size:16px; margin:14px 0 8px; }
  h3 { font-size:14px; margin:8px 0 4px; }
  .mental { display:grid; gap:8px 12px; margin:6px 0 10px; }
  .mental-item { white-space: nowrap; }
  .custom-item { margin:8px 0 12px; }
  .fig { margin:6px 0; }
  .fig svg { max-width: 100%; height: auto; }
  .opts { margin-top: 4px; }
  .choice { margin-right: 1em; }
  .opt-box { margin-left: 2px; }
  .block-stem { margin: 4px 0 8px; }
  .chrome { display:flex; justify-content:space-between; font-size:12px; color:#555; margin-bottom:6px; min-height: 1em; }
  .chrome.foot { position:absolute; left:12mm; right:12mm; bottom:8mm; margin:0; }
</style></head><body>${pageHtml}</body></html>`

fs.writeFileSync(path.join(outDir, 'sample-paper.html'), html)
fs.writeFileSync(path.join(outDir, 'sample-paper.json'), JSON.stringify(paper, null, 2))
console.log('pages', pages.length, 'blocks', paper.blocks.length)
console.log('wrote', outDir)
