import { writeFileSync, mkdirSync } from 'fs'
import { buildReferenceSamplePaper } from '../src/generators/sample-paper'
import { CN_SECTION } from '../src/types/paper'

const outDir = '/workspace/reference-papers/output'
mkdirSync(outDir, { recursive: true })

const paper = buildReferenceSamplePaper(20261211)
writeFileSync(`${outDir}/sample-paper.json`, JSON.stringify(paper, null, 2))

function title(block: { title: string; score?: number }, i: number) {
  let t = block.title.replace(/^[一二三四五六七八九十]+[、.．]\s*/, '').replace(/（\d+分）/g, '')
  const score = block.score != null ? `（${block.score}分）` : ''
  return `${CN_SECTION[i] || String(i + 1)}、${t}${score}`
}

function svg(s: string) {
  return `<div class="svg">${s}</div>`
}

function blockHtml(block: any, i: number): string {
  const head =
    (block.pinyin ? `<div class="py">${block.pinyin}</div>` : '') + `<h3>${title(block, i)}</h3>`
  switch (block.type) {
    case 'mental': {
      const cols = block.config.columns || 4
      const items = block.items
        .map((it: any, idx: number) => `<div class="m">${idx + 1}. ${it.text}</div>`)
        .join('')
      return `${head}<div class="mental" style="grid-template-columns:repeat(${cols},1fr)">${items}</div>`
    }
    case 'train':
      return head + block.items.map((it: any) => svg(it.svg)).join('')
    case 'connect':
      return head + svg(block.item.svg)
    case 'solids':
      return (
        head +
        svg(block.svg) +
        `<ol>${block.questions.map((q: any) => `<li>${q.text}</li>`).join('')}</ol>`
      )
    case 'blocks':
      return (
        head +
        `<div class="row">${block.items
          .map((it: any) => `${svg(it.svg)}<div class="ans">（　　）个</div>`)
          .join('')}</div>`
      )
    case 'blocks-match':
      return (
        head +
        `<div>目标</div>${svg(block.targetSvg)}<div class="row">${block.candidateSvgs
          .map((s: string, j: number) => `${svg(s)}<div>${block.labels[j]}</div>`)
          .join('')}</div>`
      )
    case 'blocks-layers':
      return (
        head +
        svg(block.sourceSvg) +
        `<div class="row">${block.candidateSvgs.map((s: string) => svg(s)).join('')}</div>`
      )
    case 'blocks-add':
      return (
        head +
        svg(block.targetSvg) +
        `<div class="row">${block.items
          .map((it: any) => `${svg(it.partialSvg)}<div class="ans">（　　）个</div>`)
          .join('')}</div>`
      )
    case 'blocks-connect':
      return (
        head +
        `<div class="row">${block.topSvgs.map((s: string) => svg(s)).join('')}</div>` +
        `<div class="row">${block.bottomSvgs.map((s: string) => svg(s)).join('')}</div>`
      )
    case 'compose':
      return (
        head +
        `<div class="row">${block.targetSvgs.map((s: string) => svg(s)).join('')}</div>` +
        `<div class="row">${block.optionSvgs.map((s: string) => svg(s)).join('')}</div>`
      )
    case 'packaging':
      return (
        head +
        `<div class="row">${block.itemSvgs
          .map((s: string, j: number) => `${svg(s)}<div>${block.itemLabels[j]}</div>`)
          .join('')}</div>` +
        `<div class="row">${block.boxSvgs
          .map((s: string, j: number) => `${svg(s)}<div>${block.boxLabels[j]}</div>`)
          .join('')}</div>`
      )
    case 'pattern':
      return (
        head +
        block.items
          .map(
            (it: any, idx: number) =>
              `<div><div>${idx + 1}.</div>${svg(it.sequenceSvg)}<div class="row">${it.choiceSvgs
                .map((s: string) => svg(s))
                .join('')}</div></div>`,
          )
          .join('')
      )
    default:
      return `${head}<div>（${block.type}）</div>`
  }
}

const body = paper.blocks.map(blockHtml).join('<hr/>')
const html = `<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="utf-8"/>
<title>${paper.meta.title}</title>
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
  hr { border: none; border-top: 1px dashed #ccc; margin: 16px 0; }
</style></head><body>
<h1>${paper.meta.title}</h1>
<div class="meta">学校：________ 班级：________ 姓名：________ 满分：${paper.meta.totalScore}</div>
${body}
</body></html>`

writeFileSync(`${outDir}/sample-paper.html`, html)
console.log('blocks=', paper.blocks.length, 'types=', [...new Set(paper.blocks.map((b) => b.type))].join(','))
