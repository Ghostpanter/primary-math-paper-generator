<template>
  <div class="preview-scroll" :style="previewVars">
    <div v-for="(page, pi) in pages" :key="pi" class="paper-page">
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
      <div v-else class="paper-continued">（续）{{ paper.meta.title }}</div>

      <draggable
        v-model="pageBlocks[pi]"
        item-key="id"
        group="paper"
        handle=".drag-handle"
        class="page-blocks"
        :animation="160"
        @change="emit('reorder', pageBlocks.flat())"
      >
        <template #item="{ element, index }">
          <section class="block" @click.stop="$emit('select', element.id)">
            <div class="block-toolbar no-print">
              <span class="drag-handle">☰</span>
              <button type="button" @click.stop="$emit('edit', element.id)">编辑</button>
              <button type="button" @click.stop="$emit('regen', element.id)">重生成</button>
              <button type="button" class="danger" @click.stop="$emit('remove', element.id)">删除</button>
            </div>
            <div v-if="element.pinyin" class="pinyin">{{ element.pinyin }}</div>
            <h3 class="block-title">
              {{ titled(element, globalIndex(element.id)) }}
            </h3>

            <div v-if="element.type === 'mental'" class="mental-grid" :style="{ gridTemplateColumns: `repeat(${element.config.columns}, 1fr)` }">
              <div v-for="(it, idx) in element.items" :key="it.id">{{ idx + 1 }}. {{ it.text }}</div>
            </div>

            <div v-else-if="element.type === 'train'" class="stack">
              <div v-for="it in element.items" :key="it.id" v-html="it.svg"></div>
            </div>

            <div v-else-if="element.type === 'connect'" class="connect">
              <div v-html="element.item.svg"></div>
              <div class="answers">
                <span v-for="(a, i) in element.item.answers" :key="i" class="circ">{{ a }}</span>
              </div>
            </div>

            <div v-else-if="element.type === 'solids'" class="solids">
              <div v-html="element.svg"></div>
              <p v-for="q in element.questions" :key="q.id">{{ q.text }}</p>
            </div>

            <div v-else-if="element.type === 'blocks-match'" class="match">
              <div class="target" v-html="element.targetSvg"></div>
              <div class="row">
                <div v-for="(s, i) in element.candidateSvgs" :key="i" class="cand">
                  <b>{{ element.labels[i] || i + 1 }}</b>
                  <div v-html="s"></div>
                </div>
              </div>
            </div>

            <div v-else-if="element.type === 'compose'" class="compose">
              <div class="row">
                <div v-for="(s, i) in element.targetSvgs" :key="'t'+i" class="cand">
                  <b>{{ i + 1 }}.</b>
                  <div v-html="s"></div>
                </div>
              </div>
              <div class="row">
                <div v-for="(s, i) in element.optionSvgs" :key="'o'+i" class="opt">
                  <div v-html="s"></div>
                  <div class="lbl">{{ element.optionLabels[i] }}</div>
                </div>
              </div>
            </div>

            <div v-else-if="element.type === 'packaging'" class="pack">
              <div class="col">
                <div v-for="(s, i) in element.itemSvgs" :key="'i'+i" class="pack-item">
                  <div v-html="s"></div>
                  <div>{{ element.itemLabels[i] }}</div>
                </div>
              </div>
              <div class="col">
                <div v-for="(s, i) in element.boxSvgs" :key="'b'+i" class="pack-item">
                  <div v-html="s"></div>
                  <div>{{ element.boxLabels[i] }}</div>
                </div>
              </div>
            </div>

            <div v-else-if="element.type === 'pattern'" class="pattern">
              <div v-for="(it, idx) in element.items" :key="it.id" class="pattern-row">
                <span>{{ idx + 1 }}.</span>
                <div v-html="it.sequenceSvg"></div>
                <span>（　　）</span>
                <div v-for="(c, ci) in it.choiceSvgs" :key="ci" class="choice" v-html="c"></div>
              </div>
            </div>

            <div v-else-if="element.type === 'blocks-layers'" class="layers">
              <div class="row">
                <div v-html="element.sourceSvg"></div>
                <div class="col">
                  <div v-for="(s, i) in element.candidateSvgs" :key="i" class="cand">
                    <b>{{ String.fromCharCode(65 + i) }}.</b>
                    <div v-html="s"></div>
                  </div>
                </div>
              </div>
            </div>

            <div v-else-if="element.type === 'blocks-connect'" class="bconnect">
              <div class="row">
                <div v-for="(s, i) in element.topSvgs" :key="'t'+i" class="opt" v-html="s"></div>
              </div>
              <div class="row">
                <div v-for="(s, i) in element.bottomSvgs" :key="'b'+i" class="opt" v-html="s"></div>
              </div>
            </div>

            <div v-else-if="element.type === 'blocks'" class="media-grid">
              <div v-for="(it, idx) in element.items" :key="it.id" class="media">
                <div>{{ idx + 1 }}. {{ it.prompt }}</div>
                <div v-html="it.svg"></div>
                <div>（　　）个</div>
              </div>
            </div>

            <div v-else-if="element.type === 'blocks-add'" class="blocks-add">
              <div class="row">
                <div v-html="element.targetSvg"></div>
                <div class="media-grid">
                  <div v-for="(it, idx) in element.items" :key="it.id" class="media">
                    <div>{{ idx + 1 }}.</div>
                    <div v-html="it.partialSvg"></div>
                    <div>（　　）个</div>
                  </div>
                </div>
              </div>
            </div>

            <div v-else-if="element.type === 'shapes'" class="media-grid">
              <div v-for="(it, idx) in element.items" :key="it.id" class="media">
                <div>{{ idx + 1 }}. {{ it.prompt }}</div>
                <div v-html="it.svg"></div>
              </div>
            </div>

            <div v-else-if="element.type === 'graphics'">
              <div v-if="element.prompt">{{ element.prompt }}</div>
              <div v-html="element.svg"></div>
            </div>
          </section>
        </template>
      </draggable>

      <div v-if="!pageBlocks[pi]?.length && pi === 0" class="empty no-print">从左侧生成题目，或点「载入一年级参考卷」</div>
      <div class="page-footer">{{ pi + 1 }}</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import draggable from 'vuedraggable'
import type { PaperDocument, PaperBlock } from '../types/paper'
import { FONT_CSS, sectionTitle } from '../types/paper'
import { paginateBlocks, estimateMentalHeightMm, estimateItemGridHeightMm } from '../utils/pagination'

const props = defineProps<{ paper: PaperDocument }>()
const emit = defineEmits<{
  select: [id: string]
  edit: [id: string]
  regen: [id: string]
  remove: [id: string]
  reorder: [blocks: PaperBlock[]]
}>()

const previewVars = computed(() => ({
  '--paper-font': FONT_CSS[props.paper.meta.fontFamily],
  '--paper-font-size': `${props.paper.meta.fontSize}px`,
}))

function globalIndex(id: string): number {
  return props.paper.blocks.findIndex((b) => b.id === id)
}

function titled(block: PaperBlock, index: number): string {
  if (/^[一二三四五六七八九十]+、/.test(block.title)) {
    return block.score != null && !/（\d+分）/.test(block.title)
      ? `${block.title}（${block.score}分）`
      : block.title
  }
  return sectionTitle(Math.max(0, index), block.title, block.score)
}

function heights(): Record<string, number> {
  const map: Record<string, number> = {}
  for (const b of props.paper.blocks) {
    if (b.type === 'mental') map[b.id] = estimateMentalHeightMm(b.items.length, b.config.columns, props.paper.meta.fontSize)
    else if (b.type === 'blocks') map[b.id] = estimateItemGridHeightMm(b.items.length, 2, 42, 12)
    else if (b.type === 'train') map[b.id] = 16 + b.items.length * 24
    else if (b.type === 'pattern') map[b.id] = 18 + b.items.length * 30
    else map[b.id] = 70
  }
  return map
}

const pages = computed(() => paginateBlocks(props.paper.blocks.map((b) => b.id), heights()))
const pageBlocks = ref<PaperBlock[][]>([])

function sync() {
  const byId = new Map(props.paper.blocks.map((b) => [b.id, b]))
  pageBlocks.value = pages.value.map((p) => p.blockIds.map((id) => byId.get(id)!).filter(Boolean))
}
watch(() => [props.paper.blocks, props.paper.meta.fontSize] as const, sync, { immediate: true, deep: true })
</script>

<style scoped>
.preview-scroll { display:flex; flex-direction:column; align-items:center; gap:20px; padding:12px 0 40px; font-family:var(--paper-font); font-size:var(--paper-font-size); color:#111; }
.paper-page { width:210mm; min-height:297mm; background:#fff; box-shadow:0 2px 12px rgba(0,0,0,.12); padding:14mm; box-sizing:border-box; position:relative; page-break-after:always; }
.paper-title { text-align:center; font-size:1.55em; margin:0 0 8px; }
.paper-meta { display:flex; flex-wrap:wrap; gap:8px 14px; justify-content:center; margin-bottom:12px; border-bottom:1px solid #bbb; padding-bottom:8px; font-size:.92em; }
.paper-continued { text-align:center; color:#666; margin-bottom:10px; }
.pinyin { font-size:11px; color:#444; }
.block { margin-bottom:10px; padding:4px; border:1px dashed transparent; border-radius:4px; }
.block:hover { border-color:#bbdefb; }
.block-toolbar { display:flex; gap:6px; align-items:center; }
.drag-handle { cursor:grab; color:#666; padding:0 4px; }
.block-toolbar button { font-size:12px; padding:2px 8px; border:1px solid #ccc; background:#fff; border-radius:4px; cursor:pointer; }
.danger { color:#c62828; }
.block-title { margin:4px 0 8px; font-size:1.05em; }
.mental-grid { display:grid; gap:8px 10px; }
.stack { display:flex; flex-direction:column; gap:10px; }
.answers { display:flex; justify-content:space-around; margin-top:8px; }
.circ { width:34px; height:34px; border:2px solid #111; border-radius:50%; display:inline-flex; align-items:center; justify-content:center; }
.row { display:flex; flex-wrap:wrap; gap:10px; align-items:flex-end; margin:8px 0; }
.col { display:flex; flex-direction:column; gap:8px; }
.cand, .opt, .pack-item, .media { border:1px solid #ddd; border-radius:8px; padding:4px 6px; text-align:center; }
.opt { border-radius:12px; border-width:1.5px; border-color:#333; }
.media-grid { display:grid; grid-template-columns:1fr 1fr; gap:10px; }
.pack { display:grid; grid-template-columns:1fr 1fr; gap:20px; }
.pattern-row { display:flex; flex-wrap:wrap; gap:8px; align-items:center; margin:8px 0; }
.choice { border:1px solid #ccc; padding:2px; border-radius:6px; }
.empty { text-align:center; color:#999; padding:40px; border:2px dashed #ddd; border-radius:8px; }
.page-footer { position:absolute; bottom:8mm; left:0; right:0; text-align:center; font-size:13px; }
</style>
