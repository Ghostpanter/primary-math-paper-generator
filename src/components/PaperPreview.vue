<template>
  <div class="preview-scroll" :style="previewVars">
    <!-- 离屏测量层：渲染全部题块以取得真实高度 -->
    <div ref="measureRoot" class="measure-root" aria-hidden="true">
      <section
        v-for="block in paper.blocks"
        :key="'m-' + block.id"
        :data-measure-id="block.id"
        class="block keep-together measure-block"
      >
        <BlockBody :paper="paper" :element="block" :show-answers="!!paper.meta.teacherEdition" />
      </section>
    </div>

    <div v-for="(page, pi) in pages" :key="pi" class="paper-page">
      <div v-if="pi === 0" class="paper-header">
        <h1 class="paper-title">{{ paper.meta.title }}</h1>
        <div v-if="paper.meta.teacherEdition" class="teacher-badge">【教师卷】</div>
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
        <template #item="{ element }">
          <section class="block keep-together" :data-block-id="element.id" @click.stop="$emit('select', element.id)">
            <div class="block-toolbar no-print">
              <span class="drag-handle">☰</span>
              <button type="button" @click.stop="$emit('edit', element.id)">编辑</button>
              <button type="button" @click.stop="$emit('regen', element.id)">重生成</button>
              <button type="button" class="danger" @click.stop="$emit('remove', element.id)">删除</button>
            </div>

            <template v-if="sectionInfo(element.id)">
              <div v-if="sectionInfo(element.id)!.isStart" class="section-head">
                <h2
                  v-if="paper.meta.showPinyin"
                  class="major-title"
                  v-html="rubyTitle(sectionInfo(element.id)!.major)"
                ></h2>
                <h2 v-else class="major-title">{{ sectionInfo(element.id)!.major }}</h2>
              </div>
              <h3 v-if="sectionInfo(element.id)!.sub" class="sub-title">{{ sectionInfo(element.id)!.sub }}</h3>
            </template>
            <template v-else>
              <h3
                v-if="paper.meta.showPinyin"
                class="block-title"
                v-html="rubyTitle(titled(element, globalIndex(element.id)))"
              ></h3>
              <h3 v-else class="block-title">{{ titled(element, globalIndex(element.id)) }}</h3>
            </template>

            <BlockBody :paper="paper" :element="element" :show-answers="!!paper.meta.teacherEdition" />
          </section>
        </template>
      </draggable>

      <div v-if="!pageBlocks[pi]?.length && pi === 0" class="empty no-print">从左侧生成题目，或点「载入一年级参考卷」</div>
      <div class="page-footer">{{ pi + 1 }}</div>
    </div>

    <!-- 答案页 -->
    <div v-if="showAnswersPage && answerEntries.length" class="paper-page answer-page">
      <h1 class="paper-title">参考答案</h1>
      <div class="paper-meta">{{ paper.meta.title }}</div>
      <div v-for="entry in answerEntries" :key="entry.blockId" class="answer-block keep-together">
        <h3>{{ entry.label }}</h3>
        <p>{{ entry.answers.join('；') || '（略）' }}</p>
      </div>
      <div class="page-footer">{{ pages.length + 1 }}</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch, nextTick, onMounted, defineComponent, h, type PropType } from 'vue'
import draggable from 'vuedraggable'
import type { PaperDocument, PaperBlock, PaperSection } from '../types/paper'
import { fontCssFor, sectionTitle, majorSectionTitle, subQuestionTitle } from '../types/paper'
import { paginateBlocks, heightsForPaper, mergeMeasuredHeights, A4_CONTENT_HEIGHT_MM } from '../utils/pagination'
import { toRubyHtml } from '../utils/pinyin'
import { collectPaperAnswers, type AnswerEntry } from '../utils/answers'

const props = defineProps<{ paper: PaperDocument }>()
const emit = defineEmits<{
  select: [id: string]
  edit: [id: string]
  regen: [id: string]
  remove: [id: string]
  reorder: [blocks: PaperBlock[]]
}>()

const measureRoot = ref<HTMLElement | null>(null)
const measuredPx = ref<Record<string, number>>({})

const previewVars = computed(() => ({
  '--paper-font': fontCssFor(props.paper.meta.fontFamily),
  '--paper-font-size': `${props.paper.meta.fontSize}px`,
}))

const showAnswersPage = computed(
  () => !!(props.paper.meta.teacherEdition || props.paper.meta.showAnswerPage),
)

const answerEntries = computed<AnswerEntry[]>(() => collectPaperAnswers(props.paper))

function rubyTitle(text: string): string {
  return toRubyHtml(text)
}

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

function sectionInfo(blockId: string): { section: PaperSection; major: string; sub: string | null; isStart: boolean } | null {
  const sections = props.paper.sections
  if (!sections?.length) return null
  const si = sections.findIndex((s) => s.blockIds.includes(blockId))
  if (si < 0) return null
  const section = sections[si]
  const pos = section.blockIds.indexOf(blockId)
  const block = props.paper.blocks.find((b) => b.id === blockId)
  const major = majorSectionTitle(si, section.title, section.score)
  const multi = section.blockIds.length > 1
  const sub = multi && block ? subQuestionTitle(pos + 1, block.title, block.score) : null
  return { section, major, sub, isStart: pos === 0 }
}

const pages = computed(() => {
  const estimates = heightsForPaper(props.paper.blocks, props.paper.meta.fontSize)
  const heights = mergeMeasuredHeights(estimates, measuredPx.value)
  return paginateBlocks(
    props.paper.blocks.map((b) => b.id),
    heights,
    A4_CONTENT_HEIGHT_MM,
  )
})

const pageBlocks = ref<PaperBlock[][]>([])

function syncPages() {
  const byId = new Map(props.paper.blocks.map((b) => [b.id, b]))
  pageBlocks.value = pages.value.map((p) => p.blockIds.map((id) => byId.get(id)!).filter(Boolean))
}

async function measureHeights() {
  await nextTick()
  const root = measureRoot.value
  if (!root) return
  const next: Record<string, number> = {}
  const nodes = root.querySelectorAll<HTMLElement>('[data-measure-id]')
  nodes.forEach((el) => {
    const id = el.getAttribute('data-measure-id')
    if (!id) return
    // 含标题区大致高度：测量块自身 + 经验标题余量
    next[id] = el.getBoundingClientRect().height + 28
  })
  const changed =
    Object.keys(next).length !== Object.keys(measuredPx.value).length ||
    Object.keys(next).some((k) => Math.abs((measuredPx.value[k] || 0) - next[k]) > 2)
  if (changed) measuredPx.value = next
}

watch(
  () => [props.paper.blocks, props.paper.meta.fontSize, props.paper.sections, props.paper.meta.showPinyin, props.paper.meta.teacherEdition] as const,
  async () => {
    await measureHeights()
    syncPages()
  },
  { immediate: true, deep: true },
)

watch(pages, syncPages, { immediate: true })

onMounted(() => {
  measureHeights()
})

/** 题块正文（测量层与正式页共用） */
const BlockBody = defineComponent({
  name: 'BlockBody',
  props: {
    paper: { type: Object as PropType<PaperDocument>, required: true },
    element: { type: Object as PropType<PaperBlock>, required: true },
    showAnswers: { type: Boolean, default: false },
  },
  setup(p) {
    return () => {
      const el = p.element
      if (el.type === 'mental') {
        const vertical = el.config.mode === 'vertical'
        return h(
          'div',
          {
            class: vertical ? 'mental-vertical' : 'mental-grid',
            style: vertical ? undefined : { gridTemplateColumns: `repeat(${el.config.columns}, 1fr)` },
          },
          el.items.map((it, idx) =>
            h('div', { class: vertical ? 'vert-item' : undefined, key: it.id }, [
              vertical
                ? h('pre', { class: 'vert-pre' }, `${idx + 1}.\n${it.text}`)
                : `${idx + 1}. ${it.text}`,
              p.showAnswers ? h('span', { class: 'ans-inline' }, ` 〔${it.answer}〕`) : null,
            ]),
          ),
        )
      }
      if (el.type === 'train') {
        return h(
          'div',
          { class: 'stack' },
          el.items.map((it) => h('div', { key: it.id, innerHTML: it.svg })),
        )
      }
      if (el.type === 'connect') {
        return h('div', { class: 'connect', innerHTML: el.item.svg })
      }
      if (el.type === 'solids') {
        return h('div', { class: 'solids' }, [
          h('div', { innerHTML: el.svg }),
          ...el.questions.map((q) =>
            h('p', { key: q.id }, [
              q.text,
              p.showAnswers ? h('span', { class: 'ans-inline' }, ` 〔${q.answer}〕`) : null,
            ]),
          ),
        ])
      }
      if (el.type === 'blocks-match') {
        return h('div', { class: 'match' }, [
          h('div', { class: 'target', innerHTML: el.targetSvg }),
          h(
            'div',
            { class: 'row' },
            el.candidateSvgs.map((s, i) =>
              h('div', { class: 'cand', key: i }, [h('b', el.labels[i] || i + 1), h('div', { innerHTML: s })]),
            ),
          ),
          p.showAnswers
            ? h('div', { class: 'ans-inline' }, `答案：${el.answerIndexes.map((i) => el.labels[i] || i + 1).join('、')}`)
            : null,
        ])
      }
      if (el.type === 'compose') {
        return h('div', { class: 'compose' }, [
          h(
            'div',
            { class: 'row' },
            el.targetSvgs.map((s, i) =>
              h('div', { class: 'cand', key: 't' + i }, [h('b', `${i + 1}.`), h('div', { innerHTML: s })]),
            ),
          ),
          h(
            'div',
            { class: 'row' },
            el.optionSvgs.map((s, i) =>
              h('div', { class: 'opt', key: 'o' + i }, [
                h('div', { innerHTML: s }),
                h('div', { class: 'lbl' }, el.optionLabels[i]),
              ]),
            ),
          ),
        ])
      }
      if (el.type === 'packaging') {
        return h('div', { class: 'pack' }, [
          h(
            'div',
            { class: 'pack-row' },
            el.itemSvgs.map((s, i) =>
              h('div', { class: 'pack-item', key: 'i' + i }, [h('div', { innerHTML: s }), h('div', el.itemLabels[i])]),
            ),
          ),
          h(
            'div',
            { class: 'pack-row' },
            el.boxSvgs.map((s, i) =>
              h('div', { class: 'pack-item', key: 'b' + i }, [h('div', { innerHTML: s }), h('div', el.boxLabels[i])]),
            ),
          ),
        ])
      }
      if (el.type === 'pattern') {
        return h(
          'div',
          { class: 'pattern' },
          el.items.map((it, idx) =>
            h('div', { class: 'pattern-row', key: it.id }, [
              h('span', `${idx + 1}.`),
              h('div', { innerHTML: it.sequenceSvg }),
              h('span', '（　　）'),
              ...it.choiceSvgs.map((c, ci) => h('div', { class: 'choice', key: ci, innerHTML: c })),
              p.showAnswers ? h('span', { class: 'ans-inline' }, ` 〔${String.fromCharCode(65 + it.answerIndex)}〕`) : null,
            ]),
          ),
        )
      }
      if (el.type === 'blocks-layers') {
        return h('div', { class: 'layers' }, [
          h('div', { class: 'row' }, [
            h('div', { innerHTML: el.sourceSvg }),
            h(
              'div',
              { class: 'col' },
              el.candidateSvgs.map((s, i) =>
                h('div', { class: 'cand', key: i }, [
                  h('b', `${String.fromCharCode(65 + i)}.`),
                  h('div', { innerHTML: s }),
                ]),
              ),
            ),
          ]),
        ])
      }
      if (el.type === 'blocks-connect') {
        return h('div', { class: 'bconnect' }, [
          h(
            'div',
            { class: 'row' },
            el.topSvgs.map((s, i) => h('div', { class: 'opt', key: 't' + i, innerHTML: s })),
          ),
          h(
            'div',
            { class: 'row' },
            el.bottomSvgs.map((s, i) => h('div', { class: 'opt', key: 'b' + i, innerHTML: s })),
          ),
        ])
      }
      if (el.type === 'blocks') {
        return h(
          'div',
          { class: 'media-grid' },
          el.items.map((it, idx) =>
            h('div', { class: 'media', key: it.id }, [
              h('div', `${idx + 1}. ${it.prompt}`),
              h('div', { innerHTML: it.svg }),
              h('div', p.showAnswers ? `（ ${it.answer} ）个` : '（　　）个'),
            ]),
          ),
        )
      }
      if (el.type === 'blocks-add') {
        return h('div', { class: 'blocks-add' }, [
          h('div', { class: 'row' }, [
            h('div', { innerHTML: el.targetSvg }),
            h(
              'div',
              { class: 'media-grid' },
              el.items.map((it, idx) =>
                h('div', { class: 'media', key: it.id }, [
                  h('div', `${idx + 1}.`),
                  h('div', { innerHTML: it.partialSvg }),
                  h('div', p.showAnswers ? `（ ${it.need} ）个` : '（　　）个'),
                ]),
              ),
            ),
          ]),
        ])
      }
      if (el.type === 'shapes') {
        return h(
          'div',
          { class: 'media-grid' },
          el.items.map((it, idx) =>
            h('div', { class: 'media', key: it.id }, [
              h('div', `${idx + 1}. ${it.prompt}`),
              h('div', { innerHTML: it.svg }),
              p.showAnswers ? h('div', { class: 'ans-inline' }, `〔${it.answer}〕`) : null,
            ]),
          ),
        )
      }
      if (el.type === 'graphics') {
        return h('div', [
          el.prompt ? h('div', el.prompt) : null,
          h('div', { innerHTML: el.svg }),
        ])
      }
      return null
    }
  },
})
</script>

<style scoped>
.preview-scroll { display:flex; flex-direction:column; align-items:center; gap:20px; padding:12px 0 40px; font-family:var(--paper-font); font-size:var(--paper-font-size); color:#111; }
.measure-root {
  position: absolute;
  left: -10000px;
  top: 0;
  width: 182mm; /* 210 - 14*2 */
  visibility: hidden;
  pointer-events: none;
  font-family: var(--paper-font);
  font-size: var(--paper-font-size);
}
.measure-block { padding: 4px; }
.paper-page { width:210mm; min-height:297mm; background:#fff; box-shadow:0 2px 12px rgba(0,0,0,.12); padding:14mm; box-sizing:border-box; position:relative; page-break-after:always; }
.paper-title { text-align:center; font-size:1.55em; margin:0 0 8px; }
.teacher-badge { text-align:center; color:#b71c1c; font-weight:700; margin-bottom:6px; }
.paper-meta { display:flex; flex-wrap:wrap; gap:8px 14px; justify-content:center; margin-bottom:12px; border-bottom:1px solid #bbb; padding-bottom:8px; font-size:.92em; }
.paper-continued { text-align:center; color:#666; margin-bottom:10px; }
.section-head { margin:10px 0 4px; }
.major-title { margin:0 0 6px; font-size:1.12em; }
.sub-title { margin:6px 0 8px; font-size:1.02em; font-weight:600; }
.block { margin-bottom:10px; padding:4px; border:1px dashed transparent; border-radius:4px; break-inside:avoid; page-break-inside:avoid; }
.block:hover { border-color:#bbdefb; }
.block-toolbar { display:flex; gap:6px; align-items:center; }
.drag-handle { cursor:grab; color:#666; padding:0 4px; }
.block-toolbar button { font-size:12px; padding:2px 8px; border:1px solid #ccc; background:#fff; border-radius:4px; cursor:pointer; }
.danger { color:#c62828; }
.block-title { margin:4px 0 8px; font-size:1.05em; }
.mental-grid { display:grid; gap:8px 10px; }
.mental-vertical { display:grid; grid-template-columns:repeat(4, 1fr); gap:12px; }
.vert-pre { margin:0; font-family:inherit; font-size:0.95em; line-height:1.25; white-space:pre; }
.ans-inline { color:#c62828; font-size:0.92em; }
.stack { display:flex; flex-direction:column; gap:10px; }
.row { display:flex; flex-wrap:wrap; gap:10px; align-items:flex-end; margin:8px 0; }
.col { display:flex; flex-direction:column; gap:8px; }
.cand, .opt, .pack-item, .media { border:1px solid #ddd; border-radius:8px; padding:4px 6px; text-align:center; }
.opt { border-radius:12px; border-width:1.5px; border-color:#333; }
.media-grid { display:grid; grid-template-columns:1fr 1fr; gap:10px; }
.pack { display:flex; flex-direction:column; gap:14px; }
.pack-row { display:flex; flex-wrap:wrap; gap:14px; justify-content:center; align-items:flex-end; }
.pattern-row { display:flex; flex-wrap:wrap; gap:8px; align-items:center; margin:8px 0; }
.choice { border:1px solid #ccc; padding:2px; border-radius:6px; }
.empty { text-align:center; color:#999; padding:40px; border:2px dashed #ddd; border-radius:8px; }
.page-footer { position:absolute; bottom:8mm; left:0; right:0; text-align:center; font-size:13px; }
.target { text-align:center; margin-bottom:6px; }
.answer-page h3 { margin:10px 0 4px; font-size:1em; }
.answer-page p { margin:0 0 8px; }
:deep(ruby) { ruby-position: over; }
:deep(rt) { font-size: 0.55em; color: #444; font-weight: 400; }
</style>
