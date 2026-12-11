import fs from 'node:fs'
import path from 'node:path'
import { buildReferenceSamplePaper } from '../src/generators/sample-paper'
import {
  FONT_CSS,
  sectionTitle,
  majorSectionTitle,
  subQuestionTitle,
  type PaperBlock,
  type PaperDocument,
  type PaperSection,
} from '../src/types/paper'
import { paginateBlocks, heightsForPaper } from '../src/utils/pagination'

const outDir = '/workspace/reference-papers/output'
fs.mkdirSync(outDir, { recursive: true })
const paper = buildReferenceSamplePaper(20261211)

function bodyOf(block: PaperBlock): string {
  switch (block.type) {
    case 'mental':
      return `<div class="mental" style="grid-template-columns:repeat(${block.config.columns},1fr)">${block.items
        .map((it, i) => `<div>${i + 1}. ${it.text}</div>`)
        .join('')}</div>`
    case 'train':
      return block.items.map((it) => `<div class="svg">${it.svg}</div>`).join('')
    case 'connect':
      // SVG 内已含答案圆圈，不再额外渲染一排
      return `<div class="svg">${block.item.svg}</div>`
    case 'solids':
      return `<div class="svg">${block.svg}</div>${block.questions.map((q) => `<p>${q.text}</p>`).join('')}`
    case 'blocks-match':
      return `<div class="svg center">${block.targetSvg}</div><div class="row">${block.candidateSvgs
        .map((s, i) => `<div class="cand"><b>${block.labels[i] || i + 1}</b>${s}</div>`)
        .join('')}</div>`
    case 'compose':
      return `<div class="row">${block.targetSvgs
        .map((s, i) => `<div class="cand"><b>${i + 1}.</b>${s}</div>`)
        .join('')}</div><div class="row">${block.optionSvgs
        .map((s, i) => `<div class="opt">${s}<div>${block.optionLabels[i]}</div></div>`)
        .join('')}</div>`
    case 'packaging':
      // 上方物品一排，下方包装盒一排（对齐参考卷）
      return `<div class="pack-row">${block.itemSvgs
        .map((s, i) => `<div class="pack-item">${s}<div>${block.itemLabels[i]}</div></div>`)
        .join('')}</div><div class="pack-row">${block.boxSvgs
        .map((s, i) => `<div class="pack-item">${s}<div>${block.boxLabels[i]}</div></div>`)
        .join('')}</div>`
    case 'pattern':
      return block.items
        .map(
          (it, idx) =>
            `<div class="row"><span>${idx + 1}.</span>${it.sequenceSvg}<span>（　　）</span>${it.choiceSvgs.join('')}</div>`,
        )
        .join('')
    case 'blocks-layers':
      return `<div class="row">${block.sourceSvg}${block.candidateSvgs
        .map((s, i) => `<div class="cand"><b>${String.fromCharCode(65 + i)}.</b>${s}</div>`)
        .join('')}</div>`
    case 'blocks-connect':
      return `<div class="row">${block.topSvgs.map((s) => `<div class="opt">${s}</div>`).join('')}</div>
        <div class="row">${block.bottomSvgs.map((s) => `<div class="opt">${s}</div>`).join('')}</div>`
    case 'blocks':
      return `<div class="grid2">${block.items
        .map((it, i) => `<div class="media">${i + 1}. ${it.svg}<div>（　　）个</div></div>`)
        .join('')}</div>`
    case 'blocks-add':
      return `<div class="row"><div class="svg">${block.targetSvg}</div><div class="grid2">${block.items
        .map((it, i) => `<div class="media">${i + 1}.${it.partialSvg}<div>（　　）个</div></div>`)
        .join('')}</div></div>`
    default:
      return ''
  }
}

function sectionLookup(doc: PaperDocument) {
  const map = new Map<string, { section: PaperSection; sectionIndex: number; subIndex: number }>()
  doc.sections?.forEach((section, sectionIndex) => {
    section.blockIds.forEach((id, subIndex) => {
      map.set(id, { section, sectionIndex, subIndex })
    })
  })
  return map
}

function headingHtml(doc: PaperDocument, block: PaperBlock, flatIndex: number): string {
  const showPy = !!doc.meta.showPinyin
  const lookup = sectionLookup(doc)
  const info = lookup.get(block.id)
  if (info) {
    const { section, sectionIndex, subIndex } = info
    const multi = section.blockIds.length > 1
    const isStart = subIndex === 0
    let html = ''
    if (isStart) {
      if (showPy && section.pinyin) html += `<div class="pinyin">${section.pinyin}</div>`
      html += `<h2 class="major">${majorSectionTitle(sectionIndex, section.title, section.score)}</h2>`
    }
    if (multi) {
      html += `<h3 class="sub">${subQuestionTitle(subIndex + 1, block.title, block.score)}</h3>`
    }
    return html
  }
  const pin = showPy && block.pinyin ? `<div class="pinyin">${block.pinyin}</div>` : ''
  const title = /^[一二三四五六七八九十]+、/.test(block.title)
    ? block.title
    : sectionTitle(flatIndex, block.title, block.score)
  return `${pin}<h3>${title}</h3>`
}

const byId = new Map(paper.blocks.map((b) => [b.id, b]))
const pages = paginateBlocks(
  paper.blocks.map((b) => b.id),
  heightsForPaper(paper.blocks, paper.meta.fontSize),
)

const pageHtml = pages
  .map((page, pi) => {
    const blocks = page.blockIds.map((id) => byId.get(id)!).filter(Boolean)
    const sections = blocks
      .map((b) => {
        const flatIndex = paper.blocks.findIndex((x) => x.id === b.id)
        return `<section class="keep">${headingHtml(paper, b, flatIndex)}${bodyOf(b)}</section>`
      })
      .join('\n')
    const header =
      pi === 0
        ? `<h1>${paper.meta.title}</h1>
<div class="meta">学校：________ 班级：________ 姓名：________ 日期：${paper.meta.date} 满分：${paper.meta.totalScore}</div>`
        : `<div class="continued">（续）${paper.meta.title}</div>`
    return `<div class="page">
${header}
${sections}
<div class="footer">${pi + 1}</div>
</div>`
  })
  .join('\n')

const html = `<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="UTF-8"/><title>${paper.meta.title}</title>
<style>
@page { size: A4; margin: 0; }
html, body { margin: 0; padding: 0; }
body {
  font-family: ${FONT_CSS[paper.meta.fontFamily]};
  font-size: ${paper.meta.fontSize}px;
  color: #111;
  -webkit-print-color-adjust: exact;
  print-color-adjust: exact;
}
.page {
  width: 210mm;
  height: 297mm;
  padding: 14mm;
  box-sizing: border-box;
  position: relative;
  page-break-after: always;
  break-after: page;
  overflow: hidden;
}
.page:last-child { page-break-after: auto; break-after: auto; }
h1 { text-align: center; margin: 0 0 8px; font-size: 22px; }
.meta { text-align: center; border-bottom: 1px solid #999; padding-bottom: 8px; margin-bottom: 12px; }
.continued { text-align: center; color: #666; margin-bottom: 10px; }
.pinyin { font-size: 11px; color: #444; margin-bottom: 2px; }
.major { margin: 10px 0 6px; font-size: 16px; }
.sub { margin: 6px 0 8px; font-size: 14px; font-weight: 600; }
h3 { margin: 10px 0 6px; font-size: 15px; }
.mental { display: grid; gap: 8px 12px; }
.row { display: flex; flex-wrap: wrap; gap: 8px; align-items: flex-end; margin: 8px 0; justify-content: center; }
.grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.opt, .cand, .pack-item, .media { border: 1.5px solid #333; border-radius: 10px; padding: 4px; text-align: center; }
.pack-row { display: flex; flex-wrap: wrap; gap: 14px; justify-content: center; align-items: flex-end; margin: 8px 0; }
.keep { break-inside: avoid; page-break-inside: avoid; margin-bottom: 8px; }
.footer { position: absolute; bottom: 8mm; left: 0; right: 0; text-align: center; font-size: 13px; }
.svg { display: inline-flex; }
.center { justify-content: center; width: 100%; }
svg { max-width: 100%; height: auto; }
</style></head><body>
${pageHtml}
</body></html>`

fs.writeFileSync(path.join(outDir, 'sample-paper.html'), html)
fs.writeFileSync(path.join(outDir, 'sample-paper.json'), JSON.stringify(paper, null, 2))
console.log(
  'wrote sample html/json, blocks=',
  paper.blocks.length,
  'sections=',
  paper.sections?.length,
  'pages=',
  pages.length,
  'showPinyin=',
  paper.meta.showPinyin,
)
