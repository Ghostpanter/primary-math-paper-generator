import fs from 'node:fs'
import path from 'node:path'
import { buildGrade1ReferencePaper } from '../src/utils/sample-grade1'
import { FONT_CSS, CN_NUM } from '../src/types/paper'
import type { PaperBlock } from '../src/types/paper'

const outDir = '/workspace/reference-papers/output'
fs.mkdirSync(outDir, { recursive: true })
const paper = buildGrade1ReferencePaper(20261211)

function blockHtml(block: PaperBlock, sectionNo?: string): string {
  const pin = block.pinyin ? `<div class="pinyin">${block.pinyin}</div>` : ''
  const titleBase = sectionNo ? `${sectionNo}、${block.title}` : block.title
  const score = block.score != null ? `（${block.score}分）` : ''
  const title = `<h3>${titleBase}${score}</h3>`
  let body = ''
  switch (block.type) {
    case 'section':
      return `${pin}${title}`
    case 'mental': {
      const cols = block.config.columns
      const cells = block.items
        .map((it, i) => `<div class="m">${i + 1}. ${it.text}______</div>`)
        .join('')
      body = `<div class="mental" style="grid-template-columns:repeat(${cols},1fr)">${cells}</div>`
      break
    }
    case 'train':
      body = block.items.map((it) => `<div class="train">${it.svg}</div>`).join('')
      break
    case 'connect-expr':
      body = `<div class="row">${block.left.map((i) => i.svg).join('')}</div>
        <div class="row answers">${block.rightAnswers.map((a) => `<span class="circ">${a}</span>`).join('')}</div>`
      break
    case 'solids-quiz':
      body = `<div class="row">${block.solids.map((s) => s.svg).join('')}</div>
        ${block.questions.map((q) => `<p>${q.prompt}</p>`).join('')}`
      break
    case 'block-assemble':
      body = `<p>${block.prompt}</p><div>${block.targetSvg}</div><div class="row">${block.candidates
        .map((c, i) => `<div><b>${i + 1}</b>${c.svg}</div>`)
        .join('')}</div>`
      break
    case 'composite-parts':
      body = `<p>${block.prompt}</p><div class="row">${block.composites
        .map((c, i) => `<div>${i + 1}.${c.svg}</div>`)
        .join('')}</div><div class="row">${block.options
        .map((o) => `<div class="box">${o.svg}</div>`)
        .join('')}</div>`
      break
    case 'packaging':
      body = `<p>${block.prompt}</p><div class="pack"><div>${block.items
        .map((i) => i.svg)
        .join('')}</div><div>${block.boxes.map((b) => b.svg).join('')}</div></div>`
      break
    case 'pattern':
      body = block.items
        .map(
          (it, idx) =>
            `<div class="row"><span>${idx + 1}.</span>${it.sequenceSvgs.join(
              '',
            )}<span>（　　）</span>${it.choices.map((c) => c.svg).join('')}</div>`,
        )
        .join('')
      break
    case 'layer-split':
      body = `<p>${block.prompt}</p><div class="row">${block.sourceSvg}${block.choices
        .map((c, i) => `<div>${String.fromCharCode(65 + i)}.${c.svg}</div>`)
        .join('')}</div>`
      break
    case 'object-blocks':
      body = `<p>${block.prompt}</p><div class="row">${block.objects
        .map((o) => `<div class="box">${o.svg}</div>`)
        .join('')}</div><div class="row">${block.parts
        .map((p) => `<div class="box">${p.svg}</div>`)
        .join('')}</div>`
      break
    case 'count-cubes':
    case 'blocks':
      body = `<div class="grid2">${block.items
        .map((it, i) => `<div>${i + 1}. ${it.svg}<div>（　　）个</div></div>`)
        .join('')}</div>`
      break
    case 'fill-cubes':
      body = `<p>${block.prompt}</p><div class="row">${block.targetSvg}<div class="grid2">${block.items
        .map((it, i) => `<div>${i + 1}.${it.svg}<div>（　　）个</div></div>`)
        .join('')}</div></div>`
      break
    default:
      body = ''
  }
  return `<section class="block">${pin}${block.type === 'section' ? '' : title}${body}</section>`
}

let sectionCount = 0
const sections: string[] = []
for (const b of paper.blocks) {
  let sec: string | undefined
  if (b.type === 'section') {
    sec = CN_NUM[sectionCount++] || String(sectionCount)
  }
  sections.push(blockHtml(b, sec))
}

const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8"/>
<title>${paper.meta.title}</title>
<style>
  @page { size: A4; margin: 12mm; }
  body { font-family: ${FONT_CSS[paper.meta.fontFamily]}; font-size: ${paper.meta.fontSize}px; color:#111; margin:0; }
  .page { width: 210mm; min-height: 297mm; padding: 12mm; box-sizing: border-box; page-break-after: always; }
  h1 { text-align:center; letter-spacing:.08em; }
  .meta { text-align:center; margin-bottom:12px; border-bottom:1px solid #999; padding-bottom:8px; }
  .pinyin { font-size:11px; color:#444; }
  h3 { margin: 10px 0 6px; font-size: 15px; }
  .mental { display:grid; gap:8px 12px; }
  .row { display:flex; flex-wrap:wrap; gap:8px; align-items:flex-end; margin:8px 0; }
  .grid2 { display:grid; grid-template-columns:1fr 1fr; gap:10px; }
  .circ { width:32px;height:32px;border:2px solid #111;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;margin:0 8px; }
  .box { border:1.5px solid #333; border-radius:10px; padding:4px; }
  .pack { display:grid; grid-template-columns:1fr 1fr; gap:20px; }
  .footer { text-align:center; margin-top: 20px; color:#333; }
  svg { max-width: 100%; height: auto; }
</style>
</head>
<body>
  <div class="page">
    <h1>${paper.meta.title}</h1>
    <div class="meta">学校：________ 班级：________ 姓名：________ 日期：${paper.meta.date} 满分：${paper.meta.totalScore}</div>
    ${sections.join('\n')}
    <div class="footer">1</div>
  </div>
</body>
</html>`

const out = path.join(outDir, 'sample-paper.html')
fs.writeFileSync(out, html, 'utf8')
fs.writeFileSync(path.join(outDir, 'sample-paper.json'), JSON.stringify(paper, null, 2))
console.log('wrote', out, 'blocks', paper.blocks.length)
