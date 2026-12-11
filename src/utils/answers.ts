/**
 * 从各题块提取答案，用于教师卷 / 答案页。
 */
import type { PaperBlock, PaperDocument } from '../types/paper'
import { majorSectionTitle, subQuestionTitle, sectionTitle } from '../types/paper'

export interface AnswerEntry {
  blockId: string
  label: string
  answers: string[]
}

export function answersForBlock(block: PaperBlock, label: string): AnswerEntry {
  const answers: string[] = []
  switch (block.type) {
    case 'mental':
      for (const it of block.items) {
        answers.push(String(it.answer))
      }
      break
    case 'train':
      for (const it of block.items) {
        answers.push(it.answers.join('、'))
      }
      break
    case 'connect':
      answers.push(block.item.answers.join('、'))
      break
    case 'solids':
      for (const q of block.questions) answers.push(q.answer)
      break
    case 'blocks':
      for (const it of block.items) answers.push(String(it.answer))
      break
    case 'blocks-match':
      answers.push(block.answerIndexes.map((i) => block.labels[i] || String(i + 1)).join('、'))
      break
    case 'blocks-layers':
      answers.push(block.answerIndexes.map((i) => String.fromCharCode(65 + i)).join('、'))
      break
    case 'blocks-add':
      for (const it of block.items) answers.push(String(it.need))
      break
    case 'blocks-connect':
      answers.push(
        block.answerMap.map((to, from) => `${from + 1}→${to + 1}`).join('；'),
      )
      break
    case 'compose':
      answers.push(block.answerIndexes.map((i) => block.optionLabels[i] || String(i + 1)).join('、'))
      break
    case 'packaging':
      answers.push(
        block.answerIndexes
          .map((box, item) => `${block.itemLabels[item] || item + 1}→${block.boxLabels[box] || box + 1}`)
          .join('；'),
      )
      break
    case 'pattern':
      for (const it of block.items) {
        answers.push(String.fromCharCode(65 + it.answerIndex))
      }
      break
    case 'shapes':
      for (const it of block.items) answers.push(it.answer)
      break
    case 'graphics':
      answers.push(block.prompt || '见题')
      break
    case 'custom':
      if (block.answer) answers.push(block.answer)
      for (const it of block.items) {
        answers.push(it.answer || '（略）')
      }
      break
    default:
      break
  }
  return { blockId: block.id, label, answers }
}

export function collectPaperAnswers(paper: PaperDocument): AnswerEntry[] {
  const sectionOf = new Map<string, { si: number; pos: number; multi: boolean; title: string; score?: number }>()
  paper.sections?.forEach((sec, si) => {
    sec.blockIds.forEach((id, pos) => {
      sectionOf.set(id, { si, pos, multi: sec.blockIds.length > 1, title: sec.title, score: sec.score })
    })
  })

  const out: AnswerEntry[] = []
  paper.blocks.forEach((block, index) => {
    const info = sectionOf.get(block.id)
    let label: string
    if (info) {
      const major = majorSectionTitle(info.si, info.title, info.score)
      label = info.multi
        ? `${major} / ${subQuestionTitle(info.pos + 1, block.title, block.score)}`
        : major
    } else if (/^[一二三四五六七八九十]+、/.test(block.title)) {
      label = block.title
    } else {
      label = sectionTitle(index, block.title, block.score)
    }
    out.push(answersForBlock(block, label))
  })
  return out
}

/** 口算等可在题面旁显示的短答案（教师卷行内） */
export function inlineAnswerText(block: PaperBlock): string | null {
  if (block.type === 'mental') {
    return block.items.map((it, i) => `${i + 1}.${it.answer}`).join('  ')
  }
  return null
}
