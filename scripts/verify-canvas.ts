import { writeFileSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { buildGrade1LowerFinal } from '../src/generators/grade-papers'
import {
  createTextBox,
  createBlankCanvasPaper,
  groupBoxes,
  saveSelectionAsFragment,
  insertFragmentIntoPaper,
  deleteFragmentTemplate,
} from '../src/utils/canvas-templates'
import { exportPaperToDocxBuffer } from '../src/utils/export-word'

async function main() {
  const outDir = resolve('workdir-canvas-verify')
  mkdirSync(outDir, { recursive: true })

  const mem = new Map<string, string>()
  ;(globalThis as any).localStorage = {
    getItem: (k: string) => (mem.has(k) ? mem.get(k)! : null),
    setItem: (k: string, v: string) => mem.set(k, String(v)),
    removeItem: (k: string) => mem.delete(k),
    clear: () => mem.clear(),
  }

  const grade = buildGrade1LowerFinal()
  console.log('grade paper blocks', grade.blocks.length, 'sections', grade.sections?.length)

  const blank = createBlankCanvasPaper('文本框设计')
  const b1 = createTextBox({ content: '填空：____', x: 40, y: 100, width: 280, height: 40 })
  const b2 = createTextBox({ content: '1 + 1 = ____', x: 40, y: 160, width: 200, height: 36 })
  blank.canvasBoxes!.push(b1, b2)
  groupBoxes(blank, [b1.id, b2.id], '小题组')

  const frag = saveSelectionAsFragment('验证模板', 'verify', [b1, b2])!
  const paper = buildGrade1LowerFinal()
  paper.canvasBoxes = []
  insertFragmentIntoPaper(paper, frag, { offsetX: 20, offsetY: 30 })
  console.log('after insert boxes', paper.canvasBoxes!.length, 'blocks still', paper.blocks.length)

  const buf = await exportPaperToDocxBuffer(blank)
  writeFileSync(resolve(outDir, 'blank-canvas.docx'), buf)
  console.log('wrote blank-canvas.docx', buf.byteLength)

  const gradeBuf = await exportPaperToDocxBuffer(paper)
  writeFileSync(resolve(outDir, 'grade-with-fragment.docx'), gradeBuf)
  console.log('wrote grade-with-fragment.docx', gradeBuf.byteLength)

  deleteFragmentTemplate(frag.id)
  console.log('OK')
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
