/**
 * 试卷状态 + 撤销/重做（Pinia + VueUse useRefHistory）
 */
import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { useRefHistory } from '@vueuse/core'
import type { PaperDocument, PaperBlock } from '../types/paper'
import { createEmptyPaper } from '../types/paper'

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
      // 下一 tick 清历史，避免把初始赋值也算一步
      setTimeout(() => clearHistory(), 0)
    }
  }

  function pushBlock(block: PaperBlock) {
    paper.value.blocks.push(block)
    selectedId.value = block.id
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
  }
})
