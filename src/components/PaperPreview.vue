<template>
  <div class="preview-scroll" :style="previewVars">
    <div
      v-for="(page, pi) in pages"
      :key="pi"
      class="paper-page"
      :class="{ 'paper-page--print': true }"
    >
      <div v-if="pi === 0" class="paper-header">
        <h1 class="paper-title">{{ paper.meta.title }}</h1>
        <div class="paper-meta">
          <span>学校：{{ paper.meta.school || '________' }}</span>
          <span>班级：{{ paper.meta.className || '________' }}</span>
          <span>姓名：{{ paper.meta.studentName || '________' }}</span>
          <span>日期：{{ paper.meta.date || '________' }}</span>
          <span>满分：{{ paper.meta.totalScore }}</span>
        </div>
      </div>
      <div v-else class="paper-continued">（续第 {{ pi + 1 }} 页）{{ paper.meta.title }}</div>

      <draggable
        v-model="pageBlocks[pi]"
        item-key="id"
        group="paper"
        handle=".drag-handle"
        class="page-blocks"
        :animation="180"
        @change="onPageChange(pi)"
      >
        <template #item="{ element }">
          <section class="block" :data-block-id="element.id" @click.stop="$emit('select', element.id)">
            <div class="block-toolbar no-print">
              <span class="drag-handle" title="拖拽排序">☰</span>
              <button type="button" @click.stop="$emit('edit', element.id)">编辑</button>
              <button type="button" @click.stop="$emit('regen', element.id)">重生成</button>
              <button type="button" class="danger" @click.stop="$emit('remove', element.id)">删除</button>
            </div>
            <h3 class="block-title">
              {{ element.title }}
              <span v-if="element.score != null" class="score">（{{ element.score }}分）</span>
            </h3>

            <div v-if="element.type === 'mental'" class="mental-grid" :style="{ gridTemplateColumns: `repeat(${element.config.columns}, 1fr)` }">
              <div v-for="(it, idx) in element.items" :key="it.id" class="mental-item">
                <span class="no">{{ idx + 1 }}.</span>
                <input
                  v-if="editingItemId === it.id"
                  class="item-edit"
                  :value="it.text"
                  @change="onMentalText(element.id, it.id, ($event.target as HTMLInputElement).value)"
                  @blur="$emit('stop-edit-item')"
                  @keyup.enter="$emit('stop-edit-item')"
                />
                <span v-else class="item-text" @dblclick="$emit('edit-item', it.id)">{{ it.text }}</span>
              </div>
            </div>

            <div v-else-if="element.type === 'blocks' || element.type === 'shapes'" class="media-grid">
              <div v-for="(it, idx) in element.items" :key="it.id" class="media-item">
                <div class="prompt">{{ idx + 1 }}. {{ it.prompt }}</div>
                <div class="svg-wrap" v-html="it.svg"></div>
                <div class="answer-line">答：______</div>
                <div v-if="element.type === 'shapes' && it.choices?.length" class="choices">
                  <label v-for="c in it.choices" :key="c" class="choice">○ {{ c }}</label>
                </div>
              </div>
            </div>

            <div v-else-if="element.type === 'graphics'" class="graphics-block">
              <div v-if="element.prompt" class="prompt">{{ element.prompt }}</div>
              <div class="svg-wrap" v-html="element.svg"></div>
            </div>
          </section>
        </template>
      </draggable>

      <div v-if="!pageBlocks[pi].length && pi === 0" class="empty-hint no-print">
        从左侧生成题目，或拖拽题型到此处开始组卷
      </div>

      <div class="page-footer">第 {{ pi + 1 }} / {{ pages.length }} 页</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import draggable from 'vuedraggable'
import type { PaperDocument, PaperBlock } from '../types/paper'
import { FONT_CSS } from '../types/paper'
import { paginateBlocks, estimateMentalHeightMm, estimateItemGridHeightMm } from '../utils/pagination'

const props = defineProps<{
  paper: PaperDocument
  editingItemId?: string | null
}>()

const emit = defineEmits<{
  select: [id: string]
  edit: [id: string]
  regen: [id: string]
  remove: [id: string]
  reorder: [blocks: PaperBlock[]]
  'edit-item': [id: string]
  'stop-edit-item': []
  'update-mental-text': [blockId: string, itemId: string, text: string]
}>()

const previewVars = computed(() => ({
  '--paper-font': FONT_CSS[props.paper.meta.fontFamily],
  '--paper-font-size': `${props.paper.meta.fontSize}px`,
}))

function heights(): Record<string, number> {
  const map: Record<string, number> = {}
  const fs = props.paper.meta.fontSize
  for (const b of props.paper.blocks) {
    if (b.type === 'mental') {
      map[b.id] = estimateMentalHeightMm(b.items.length, b.config.columns, fs)
    } else if (b.type === 'blocks' || b.type === 'shapes') {
      map[b.id] = estimateItemGridHeightMm(b.items.length, 2, 42, 12)
    } else {
      map[b.id] = 55
    }
  }
  return map
}

const pages = computed(() =>
  paginateBlocks(
    props.paper.blocks.map((b) => b.id),
    heights(),
  ),
)

/** 每页的题块列表（可拖拽），同步回整卷顺序 */
const pageBlocks = ref<PaperBlock[][]>([])

function syncFromPaper() {
  const byId = new Map(props.paper.blocks.map((b) => [b.id, b]))
  pageBlocks.value = pages.value.map((p) => p.blockIds.map((id) => byId.get(id)!).filter(Boolean))
}

watch(
  () => [props.paper.blocks, props.paper.meta.fontSize] as const,
  () => syncFromPaper(),
  { immediate: true, deep: true },
)

function onPageChange(_pi: number) {
  const merged = pageBlocks.value.flat()
  emit('reorder', merged)
}

function onMentalText(blockId: string, itemId: string, text: string) {
  emit('update-mental-text', blockId, itemId, text)
}
</script>

<style scoped>
.preview-scroll {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 20px;
  padding: 12px 0 40px;
  font-family: var(--paper-font);
  font-size: var(--paper-font-size);
}
.paper-page {
  width: 210mm;
  min-height: 297mm;
  background: #fff;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.12);
  padding: 16mm 16mm 14mm;
  box-sizing: border-box;
  position: relative;
  page-break-after: always;
  break-after: page;
}
.paper-title {
  text-align: center;
  font-size: 1.6em;
  margin: 0 0 10px;
  letter-spacing: 0.08em;
}
.paper-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 10px 18px;
  justify-content: center;
  font-size: 0.95em;
  margin-bottom: 14px;
  border-bottom: 1px solid #ccc;
  padding-bottom: 10px;
}
.paper-continued {
  text-align: center;
  color: #666;
  margin-bottom: 12px;
  font-size: 0.9em;
}
.page-blocks {
  min-height: 40mm;
}
.block {
  margin-bottom: 12px;
  padding: 6px;
  border: 1px dashed transparent;
  border-radius: 4px;
}
.block:hover {
  border-color: #bbdefb;
  background: #fafcff;
}
.block-toolbar {
  display: flex;
  gap: 6px;
  align-items: center;
  margin-bottom: 4px;
}
.drag-handle {
  cursor: grab;
  padding: 2px 6px;
  color: #666;
}
.block-toolbar button {
  font-size: 12px;
  padding: 2px 8px;
  border: 1px solid #ccc;
  background: #fff;
  border-radius: 4px;
  cursor: pointer;
}
.block-toolbar button.danger {
  color: #c62828;
}
.block-title {
  margin: 0 0 8px;
  font-size: 1.05em;
}
.score {
  font-weight: normal;
  color: #555;
}
.mental-grid {
  display: grid;
  gap: 8px 12px;
}
.mental-item {
  display: flex;
  gap: 4px;
  align-items: baseline;
  white-space: nowrap;
}
.item-text {
  cursor: text;
}
.item-edit {
  flex: 1;
  font: inherit;
  border: 1px solid #90caf9;
  padding: 2px 4px;
}
.media-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}
.media-item .prompt,
.graphics-block .prompt {
  margin-bottom: 6px;
}
.svg-wrap {
  display: flex;
  justify-content: center;
  margin: 4px 0;
}
.svg-wrap :deep(svg) {
  max-width: 100%;
  height: auto;
}
.answer-line {
  margin-top: 4px;
}
.choices {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 4px;
  font-size: 0.95em;
}
.empty-hint {
  text-align: center;
  color: #999;
  padding: 40px 10px;
  border: 2px dashed #ddd;
  border-radius: 8px;
}
.page-footer {
  position: absolute;
  bottom: 8mm;
  left: 0;
  right: 0;
  text-align: center;
  font-size: 12px;
  color: #888;
}
</style>
