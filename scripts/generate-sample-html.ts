import fs from 'node:fs'
import path from 'node:path'
import { buildReferenceSamplePaper } from '../src/generators/sample-paper'
import { FONT_CSS, sectionTitle } from '../src/types/paper'
import type { PaperBlock } from '../src/types/paper'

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
      return block.items.map((it) => `<div>${it.svg}</div>`).join('')
    case 'connect':
      return `${block.item.svg}<div class="answers">${block.item.answers
        .map((a) => `<span class="circ">${a}</span>`)
        .join('')}</div>`
    case 'solids':
      return `${block.svg}${block.questions.map((q) => `<p>${q.text}</p>`).join('')}`
    case 'blocks-match':
      return `<div>${block.targetSvg}</div><div class="row">${block.candidateSvgs
        .map((s, i) => `<div class="cand"><b>${block.labels[i] || i + 1}</b>${s}</div>`)
        .join('')}</div>`
    case 'compose':
      return `<div class="row">${block.targetSvgs
        .map((s, i) => `<div>${i + 1}.${s}</div>`)
        .join('')}</div><div class="row">${block.optionSvgs
        .map((s, i) => `<div class="opt">${s}<div>${block.optionLabels[i]}</div></div>`)
        .join('')}</div>`
    case 'packaging':
      return `<div class="pack"><div>${block.itemSvgs
        .map((s, i) => `<div>${s}<div>${block.itemLabels[i]}</div></div>`)
        .join('')}</div><div>${block.boxSvgs
        .map((s, i) => `<div>${s}<div>${block.boxLabels[i]}</div></div>`)
        .join('')}</div></div>`
    case 'pattern':
      return block.items
        .map(
          (it, idx) =>
            `<div class="row"><span>${idx + 1}.</span>${it.sequenceSvg}<span>（　　）</span>${it.choiceSvgs.join('')}</div>`,
        )
        .join('')
    case 'blocks-layers':
      return `<div class="row">${block.sourceSvg}${block.candidateSvgs
        .map((s, i) => `<div><b>${String.fromCharCode(65 + i)}.</b>${s}</div>`)
        .join('')}</div>`
    case 'blocks-connect':
      return `<div class="row">${block.topSvgs.map((s) => `<div class="opt">${s}</div>`).join('')}</div>
        <div class="row">${block.bottomSvgs.map((s) => `<div class="opt">${s}</div>`).join('')}</div>`
    case 'blocks':
      return `<div class="grid2">${block.items
        .map((it, i) => `<div>${i + 1}. ${it.svg}<div>（　　）个</div></div>`)
        .join('')}</div>`
    case 'blocks-add':
      return `<div class="row">${block.targetSvg}<div class="grid2">${block.items
        .map((it, i) => `<div>${i + 1}.${it.partialSvg}<div>（　　）个</div></div>`)
        .join('')}</div></div>`
    default:
      return ''
  }
}

const sections = paper.blocks
  .map((b, i) => {
    const pin = b.pinyin ? `<div class="pinyin">${b.pinyin}</div>` : ''
    const title = /^[一二三四五六七八九十]+、/.test(b.title)
      ? b.title
      : sectionTitle(i, b.title, b.score)
    return `<section>${pin}<h3>${title}</h3>${bodyOf(b)}</section>`
  })
  .join('\n')

const html = `<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="UTF-8"/><title>${paper.meta.title}</title>
<style>
@page{size:A4;margin:12mm}
body{font-family:${FONT_CSS[paper.meta.fontFamily]};font-size:${paper.meta.fontSize}px;color:#111;margin:0}
.page{width:210mm;min-height:297mm;padding:12mm;box-sizing:border-box}
h1{text-align:center} .meta{text-align:center;border-bottom:1px solid #999;padding-bottom:8px;margin-bottom:12px}
.pinyin{font-size:11px;color:#444} h3{margin:10px 0 6px;font-size:15px}
.mental{display:grid;gap:8px 12px}.row{display:flex;flex-wrap:wrap;gap:8px;align-items:flex-end;margin:8px 0}
.grid2{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.circ{width:32px;height:32px;border:2px solid #111;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;margin:0 8px}
.opt,.cand{border:1.5px solid #333;border-radius:10px;padding:4px}
.pack{display:grid;grid-template-columns:1fr 1fr;gap:20px}
.answers{display:flex;justify-content:space-around;margin-top:8px}
.footer{text-align:center;margin-top:24px}
svg{max-width:100%;height:auto}
</style></head><body>
<div class="page">
<h1>${paper.meta.title}</h1>
<div class="meta">学校：________ 班级：________ 姓名：________ 日期：${paper.meta.date} 满分：${paper.meta.totalScore}</div>
${sections}
<div class="footer">1</div>
</div></body></html>`

fs.writeFileSync(path.join(outDir, 'sample-paper.html'), html)
fs.writeFileSync(path.join(outDir, 'sample-paper.json'), JSON.stringify(paper, null, 2))
console.log('wrote sample html/json, blocks=', paper.blocks.length)
