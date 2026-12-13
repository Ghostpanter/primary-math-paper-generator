import { writeFileSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
import { buildGrade1LowerFinal } from '../src/generators/grade-papers'
import { seedCanvasFromFlowApprox } from '../src/utils/flatten-canvas'
import { groupBoxes, saveSelectionAsFragment, insertFragmentIntoPaper, createTextBox, ensureCanvas } from '../src/utils/canvas-templates'
import { exportPaperToDocxBuffer } from '../src/utils/export-word'
import { fontCssFor } from '../src/types/paper'

const outDir = resolve('workdir-canvas-ui-verify')
mkdirSync(outDir, { recursive: true })

const mem = new Map<string, string>()
;(globalThis as any).localStorage = {
  getItem: (k: string) => (mem.has(k) ? mem.get(k)! : null),
  setItem: (k: string, v: string) => mem.set(k, String(v)),
  removeItem: (k: string) => mem.delete(k),
  clear: () => mem.clear(),
}

function escapeHtml(s: string) {
  return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
}

function shot(htmlPath: string, pngPath: string) {
  const r = spawnSync('/usr/bin/google-chrome', [
    '--headless=new', '--no-sandbox', '--disable-gpu',
    '--window-size=920,1400',
    '--screenshot=' + pngPath,
    'file://' + htmlPath,
  ], { encoding: 'utf8' })
  if (r.status !== 0) {
    console.error(r.stdout, r.stderr)
    throw new Error('chrome screenshot failed')
  }
}

async function main() {
  const paper = buildGrade1LowerFinal()
  seedCanvasFromFlowApprox(paper)
  const title = paper.canvasBoxes!.find((b) => b.sourceRef === 'meta.title')!
  const before = { x: title.x, y: title.y }
  title.x = 90
  title.y = 48
  title.width = Math.max(title.width, 360)
  title.userPlaced = true
  const another = paper.canvasBoxes!.find((b) => b.sourceRef?.startsWith('section.') && b.sourceRef.endsWith('.title'))
  if (another) { another.x = 40; another.y = 110; another.userPlaced = true }
  const groupIds = [title.id, ...(another ? [another.id] : [])]
  if (groupIds.length >= 2) groupBoxes(paper, groupIds, '标题组')
  const frag = saveSelectionAsFragment('截图验证模板', 'ui', paper.canvasBoxes!.filter((b) => groupIds.includes(b.id)))!

  ensureCanvas(paper)
  paper.canvasBoxes!.push(createTextBox({
    kind: 'svg', content: '', pageIndex: 0, x: 420, y: 220, width: 90, height: 70,
    svg: '<svg xmlns="http://www.w3.org/2000/svg" width="90" height="70"><rect x="2" y="2" width="86" height="66" fill="#e3f2fd" stroke="#1565c0" stroke-width="2"/><text x="45" y="40" text-anchor="middle" font-size="12">矢量框</text></svg>',
  }))

  const paper2 = buildGrade1LowerFinal()
  seedCanvasFromFlowApprox(paper2)
  const n0 = paper2.canvasBoxes!.length
  insertFragmentIntoPaper(paper2, frag, { offsetX: 30, offsetY: 520 })
  console.log('insert', n0, '->', paper2.canvasBoxes!.length)

  const docx = await exportPaperToDocxBuffer(paper)
  writeFileSync(resolve(outDir, 'after-move.docx'), docx)
  console.log('docx', docx.byteLength)

  function renderHtml(movedTitle: { x: number; y: number }) {
    title.x = movedTitle.x; title.y = movedTitle.y
    const page0 = paper.canvasBoxes!.filter((b) => b.pageIndex === 0)
    const boxesHtml = page0.map((b) => {
      const style = ['left:' + b.x + 'px','top:' + b.y + 'px','width:' + b.width + 'px','height:' + b.height + 'px','font-size:' + ((b.style?.fontSize) || 14) + 'px','font-weight:' + ((b.style?.fontWeight) || 400),'text-align:' + ((b.style?.textAlign) || 'left')].join(';')
      let inner = escapeHtml(b.content || '')
      if (b.kind === 'svg' && b.svg) inner = b.svg
      const cls = b.sourceRef === 'meta.title' ? 'box selected' : 'box'
      return '<div class="' + cls + '" data-ref="' + (b.sourceRef || '') + '" style="' + style + '">' + inner + '</div>'
    }).join('\n')
    return ['<!doctype html><html><head><meta charset="utf-8"/><style>',
      'body{margin:0;background:#cfd8dc;font-family:' + fontCssFor(paper.meta.fontFamily) + '}',
      '.page{position:relative;width:210mm;height:297mm;background:#fff;margin:16px auto;box-shadow:0 2px 10px rgba(0,0,0,.18)}',
      '.box{position:absolute;border:1px dashed #1976d2;box-sizing:border-box;overflow:hidden;padding:2px 4px;background:rgba(255,255,255,.92)}',
      '.box.selected{border:2px solid #0d47a1}',
      '.caption{text-align:center;padding:8px;font-size:13px}',
      '</style></head><body>',
      '<div class="caption">画布文本框：标题从 (' + before.x.toFixed(0) + ',' + before.y.toFixed(0) + ') 移到 (' + title.x + ',' + title.y + ')；已组合；含矢量框；可进我的模板</div>',
      '<div class="page">' + boxesHtml + '</div></body></html>'].join('')
  }

  const htmlPath = resolve(outDir, 'canvas-preview.html')
  writeFileSync(htmlPath, renderHtml({ x: 90, y: 48 }))
  shot(htmlPath, resolve(outDir, '01-moved-title-canvas.png'))
  writeFileSync(htmlPath, renderHtml({ x: 160, y: 70 }))
  shot(htmlPath, resolve(outDir, '02-title-dragged-again.png'))

  // second paper after insert
  const p2boxes = paper2.canvasBoxes!.filter((b) => b.pageIndex === 0).slice(0, 40)
  const html2 = ['<!doctype html><html><head><meta charset="utf-8"/><style>body{margin:0;background:#eee}.page{position:relative;width:210mm;min-height:297mm;background:#fff;margin:12px auto}.box{position:absolute;border:1px solid #7e57c2;padding:2px;box-sizing:border-box;overflow:hidden;font-size:12px}</style></head><body><div class="page">',
    ...p2boxes.map((b) => '<div class="box" style="left:' + b.x + 'px;top:' + b.y + 'px;width:' + b.width + 'px;height:' + b.height + 'px">' + escapeHtml(b.content || b.kind) + '</div>'),
    '</div></body></html>'].join('')
  const html2Path = resolve(outDir, 'insert-preview.html')
  writeFileSync(html2Path, html2)
  shot(html2Path, resolve(outDir, '03-insert-fragment-no-replace.png'))

  console.log('OK', outDir, 'fragment', frag.name)
}

main().catch((e) => { console.error(e); process.exit(1) })
