/**
 * 试卷状态 + 撤销/重做（Pinia + VueUse useRefHistory）
 */
import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { useRefHistory } from '@vueuse/core'
import type { PaperDocument, PaperBlock, PaperSection } from '../types/paper'
import { createEmptyPaper, uid } from '../types/paper'

export const usePaperStore = defineStore('paper', () => {
  const paper = ref<PaperDocument>(createEmptyPaper())
  const selectedId = ref<string | null>(null)

  const { history, undo, redo, canUndo, canRedo, clear: clearHistory } = useRefHistory(paper, {
    deep: true,
    capacity: 50,
    clone: (v) => JSON.parse(JSON.stringify(v)),
  })

  const selected = computed(() => paper.value.blocks.find((b) => b.id === selectedId.value) || null)

  function setPaper(doc: PaperDocument, resetHistory = true) {
    paper.value = doc
    selectedId.value = null
    if (resetHistory) {
      setTimeout(() => clearHistory(), 0)
    }
  }

  function ensureSections(): PaperSection[] {
    if (!paper.value.sections) paper.value.sections = []
    return paper.value.sections
  }

  function pushBlock(block: PaperBlock, sectionId?: string) {
    paper.value.blocks.push(block)
    selectedId.value = block.id
    if (sectionId) {
      const sec = ensureSections().find((s) => s.id === sectionId)
      if (sec) sec.blockIds.push(block.id)
    }
  }

  function removeBlock(id: string) {
    paper.value.blocks = paper.value.blocks.filter((b) => b.id !== id)
    if (paper.value.sections) {
      for (const sec of paper.value.sections) {
        sec.blockIds = sec.blockIds.filter((x) => x !== id)
      }
    }
    if (selectedId.value === id) selectedId.value = null
  }

  function replaceBlock(id: string, next: PaperBlock) {
    const idx = paper.value.blocks.findIndex((b) => b.id === id)
    if (idx >= 0) paper.value.blocks[idx] = next
  }

  function reorderBlocks(blocks: PaperBlock[]) {
    paper.value.blocks = blocks
  }

  function addSection(title = '新大题', score = 10): PaperSection {
    const sec: PaperSection = { id: uid('sec'), title, score, blockIds: [] }
    ensureSections().push(sec)
    return sec
  }

  function updateSection(id: string, patch: Partial<Pick<PaperSection, 'title' | 'score' | 'pinyin'>>) {
    const sec = ensureSections().find((s) => s.id === id)
    if (!sec) return
    if (patch.title != null) sec.title = patch.title
    if (patch.score != null) sec.score = patch.score
    if (patch.pinyin != null) sec.pinyin = patch.pinyin
  }

  function removeSection(id: string, removeBlocks = false) {
    const secs = ensureSections()
    const sec = secs.find((s) => s.id === id)
    if (!sec) return
    if (removeBlocks) {
      for (const bid of [...sec.blockIds]) removeBlock(bid)
    }
    paper.value.sections = secs.filter((s) => s.id !== id)
  }

  function moveSection(id: string, dir: -1 | 1) {
    const secs = ensureSections()
    const i = secs.findIndex((s) => s.id === id)
    if (i < 0) return
    const j = i + dir
    if (j < 0 || j >= secs.length) return
    const tmp = secs[i]
    secs[i] = secs[j]
    secs[j] = tmp
  }

  function attachBlockToSection(blockId: string, sectionId: string) {
    const secs = ensureSections()
    for (const s of secs) s.blockIds = s.blockIds.filter((x) => x !== blockId)
    const sec = secs.find((s) => s.id === sectionId)
    if (sec && !sec.blockIds.includes(blockId)) sec.blockIds.push(blockId)
  }

  return {
    paper,
    selectedId,
    selected,
    history,
    undo,
    redo,
    canUndo,
    canRedo,
    clearHistory,
    setPaper,
    pushBlock,
    removeBlock,
    replaceBlock,
    reorderBlocks,
    ensureSections,
    addSection,
    updateSection,
    removeSection,
    moveSection,
    attachBlockToSection,
  }
})
