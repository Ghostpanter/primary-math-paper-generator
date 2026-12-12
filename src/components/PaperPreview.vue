<template>
  <div class="preview-scroll" :style="previewVars" @click="clearFigSelection">
    <div ref="measureRoot" class="measure-root no-print" aria-hidden="true">
      <section
        v-for="block in paper.blocks"
        :key="'m-' + block.id"
        :data-measure-id="block.id"
        class="block keep-together measure-block"
      >
        <!-- 与正式预览同一套可打印结构（大题/小题/题干/题体），不含编辑工具栏 -->
        <template v-if="sectionInfo(block.id)">
          <div v-if="sectionInfo(block.id)!.isStart" class="section-head">
            <h2 class="major-title" v-html="majorTitleHtml(sectionInfo(block.id)!)"></h2>
          </div>
          <h3
            v-if="sectionInfo(block.id)!.sub"
            class="sub-title"
            v-html="subTitleHtml(block, sectionInfo(block.id)!)"
          ></h3>
        </template>
        <template v-else>
          <h3 class="block-title" v-html="blockTitleHtml(block, globalIndex(block.id))"></h3>
        </template>
        <p class="stem measure-stem" v-html="block.stem ? escapeText(block.stem) : ''"></p>
        <BlockBody :paper="paper" :element="block" :show-answers="!!paper.meta.teacherEdition" />
      </section>
    </div>

    <div v-for="(page, pi) in pages" :key="pi" class="paper-page" :class="{ 'canvas-mode': canvasLayout }" :data-page-index="pi">
      <div class="chrome-header" :class="{ empty: headerEmpty(pi) }">
        <span class="ch-left" :data-tb-ref="pi === 0 ? 'chrome.firstHeader.left' : 'chrome.continueHeader.left'" v-html="chromeHtml(headerLine(pi).left, 'chrome.firstHeader.left', pi === 0)"></span>
        <span class="ch-center" :data-tb-ref="pi === 0 ? 'chrome.firstHeader.center' : 'chrome.continueHeader.center'" v-html="chromeHtml(headerLine(pi).center, pi === 0 ? 'chrome.firstHeader.center' : 'chrome.continueHeader.center', pi === 0)"></span>
        <span class="ch-right" :data-tb-ref="pi === 0 ? 'chrome.firstHeader.right' : 'chrome.continueHeader.right'" v-html="chromeHtml(headerLine(pi).right, pi === 0 ? 'chrome.firstHeader.right' : 'chrome.continueHeader.right', pi === 0)"></span>
      </div>

      <div v-if="pi === 0" class="paper-header flow-layer">
        <div v-if="paper.meta.teacherEdition" class="teacher-badge">【教师卷】</div>
        <h1
          class="paper-title editable flow-textbox" data-tb-ref="meta.title"
          contenteditable="true"
          spellcheck="false"
          @blur="onEditTitle"
        >{{ paper.meta.title }}</h1>
        <div v-if="chrome.showMetaRow" class="paper-meta">
          <span data-tb-ref="meta.school">学校：<input class="inline-input" v-model="paper.meta.school" placeholder="________" /></span>
          <span data-tb-ref="meta.className">班级：<input class="inline-input" v-model="paper.meta.className" placeholder="________" /></span>
          <span data-tb-ref="meta.studentName">姓名：<input class="inline-input" v-model="paper.meta.studentName" placeholder="________" /></span>
          <span data-tb-ref="meta.date">日期：<input class="inline-input" v-model="paper.meta.date" placeholder="________" /></span>
          <span data-tb-ref="meta.totalScore">满分：<input class="inline-input narrow" v-model="paper.meta.totalScore" /></span>
        </div>
      </div>

      <draggable
        v-model="pageBlocks[pi]"
        item-key="id"
        group="paper"
        handle=".drag-handle"
        class="page-blocks flow-layer"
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
                  class="major-title editable flow-textbox" :data-tb-ref="'section.' + sectionInfo(element.id)!.section.id + '.title'"
                  contenteditable="true"
                  spellcheck="false"
                  @blur="onEditSectionTitle(sectionInfo(element.id)!.section.id, $event)"
                  v-html="majorTitleHtml(sectionInfo(element.id)!)"
                ></h2>
                <div class="section-tools no-print">
                  <button type="button" class="tiny" @click.stop="emit('add-custom', sectionInfo(element.id)!.section.id)">＋ 自定义题</button>
                </div>
              </div>
              <h3
                v-if="sectionInfo(element.id)!.sub"
                class="sub-title editable flow-textbox" :data-tb-ref="'block.' + element.id + '.title'"
                contenteditable="true"
                spellcheck="false"
                @blur="onEditBlockTitle(element.id, $event)"
                v-html="subTitleHtml(element, sectionInfo(element.id)!)"
              ></h3>
            </template>
            <template v-else>
              <h3
                class="block-title editable flow-textbox" :data-tb-ref="'block.' + element.id + '.title'"
                contenteditable="true"
                spellcheck="false"
                @blur="onEditBlockTitle(element.id, $event)"
                v-html="blockTitleHtml(element, globalIndex(element.id))"
              ></h3>
            </template>

            <p
              class="stem editable flow-textbox" :data-tb-ref="'block.' + element.id + '.stem'"
              contenteditable="true"
              spellcheck="false"
              data-placeholder="点击添加题干说明…"
              @blur="onEditStem(element.id, $event)"
              v-html="element.stem ? stemHtml(element) : ''"
            ></p>
            <BlockBody
              :paper="paper"
              :element="element"
              :show-answers="!!paper.meta.teacherEdition"
              @patch-item="onPatchItem"
              @patch-figure="onPatchFigure"
            />
          </section>
        </template>
      </draggable>

      <div v-if="!pageBlocks[pi]?.length && pi === 0 && !(paper.canvasBoxes && paper.canvasBoxes.length)" class="empty no-print">从左侧选择年级试卷，或点「空白画布」用文本框自行设计</div>
      <CanvasBoxLayer
        :boxes="pageCanvasBoxes(pi)"
        :selected-ids="canvasSelectedIds"
        :page-index="pi"
        :interactive-backdrop="canvasMarqueeMode || canvasLayout || (!paper.blocks.length && (paper.canvasBoxes?.length ?? 0) > 0)"
        @select="onCanvasSelect"
        @clear-select="onCanvasClearSelect"
        @update="onCanvasUpdate"
        @move="onCanvasMove"
      />

      <div class="page-footer chrome-footer">
        <span class="ch-left" :data-tb-ref="pi === 0 ? 'chrome.firstFooter.left' : 'chrome.continueFooter.left'" v-html="chromeHtml(footerLine(pi).left, pi === 0 ? 'chrome.firstFooter.left' : 'chrome.continueFooter.left', pi === 0)"></span>
        <span class="ch-center" :data-tb-ref="pi === 0 ? 'chrome.firstFooter.center' : 'chrome.continueFooter.center'" v-html="chromeHtml(footerLine(pi).center, pi === 0 ? 'chrome.firstFooter.center' : 'chrome.continueFooter.center', pi === 0)"></span>
        <span class="ch-right" :data-tb-ref="pi === 0 ? 'chrome.firstFooter.right' : 'chrome.continueFooter.right'" v-html="chromeHtml(footerLine(pi).right, pi === 0 ? 'chrome.firstFooter.right' : 'chrome.continueFooter.right', pi === 0)"></span>
      </div>
    </div>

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
import { computed, ref, watch, nextTick, onMounted, onBeforeUnmount, defineComponent, h, type PropType } from 'vue'
import draggable from 'vuedraggable'
import type { PaperDocument, PaperBlock, PaperSection } from '../types/paper'
import { fontCssFor, sectionTitle, majorSectionTitle, subQuestionTitle, ensureChrome } from '../types/paper'
import { paginateBlocks, heightsForPaper, mergeMeasuredHeights, A4_CONTENT_HEIGHT_MM } from '../utils/pagination'
import { annotateHtml, fieldRangeKey } from '../utils/pinyin-scope'
import { collectPaperAnswers, type AnswerEntry } from '../utils/answers'
import { headerForPage, footerForPage, chromeLineEmpty } from '../utils/chrome'
import { blockLayout, layoutStyle } from '../utils/layout'
import { displayFigureHtml, prefersRasterDisplay } from '../utils/image-insert'
import { blockFigureWidth, resolveFigureWidth } from '../utils/figure-size'
import CanvasBoxLayer from './CanvasBoxLayer.vue'
import type { CanvasTextBox } from '../types/paper'
import {
  boxesForPage,
  ensureCanvas,
  expandSelectionWithGroups,
  updateCanvasBox,
  removeCanvasBoxes,
  createTextBox,
} from '../utils/canvas-templates'
import {
  applyFlowMeasures,
  syncCanvasBoxToPaper,
  refreshFlowBoxContents,
  markUserPlaced,
  seedCanvasFromFlowApprox,
  measureCoverage,
  type FlowMeasure,
} from '../utils/flatten-canvas'

const props = defineProps<{ paper: PaperDocument }>()
const emit = defineEmits<{
  select: [id: string]
  edit: [id: string]
  regen: [id: string]
  remove: [id: string]
  reorder: [blocks: PaperBlock[]]
  'add-custom': [sectionId: string]
  'canvas-change': []
  'canvas-select': [ids: string[]]
}>()

const measureRoot = ref<HTMLElement | null>(null)
const measuredPx = ref<Record<string, number>>({})

const chrome = computed(() => ensureChrome(props.paper.meta))

const previewVars = computed(() => ({
  '--paper-font': fontCssFor(props.paper.meta.fontFamily),
  '--paper-font-size': `${props.paper.meta.fontSize}px`,
}))

const showAnswersPage = computed(
  () => !!(props.paper.meta.teacherEdition || props.paper.meta.showAnswerPage),
)

const answerEntries = computed<AnswerEntry[]>(() => collectPaperAnswers(props.paper))

function escapeText(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

function majorTitleHtml(info: { section: PaperSection; major: string }): string {
  const key = fieldRangeKey('section', info.section.id, 'title')
  return annotateHtml(info.major, props.paper.meta, 'majorTitle', key, 'major').html
}

function subTitleHtml(block: PaperBlock, info: { sub: string | null }): string {
  const sub = info.sub || ''
  const key = fieldRangeKey('block', block.id, 'title')
  return annotateHtml(sub, props.paper.meta, 'subTitle', key, 'sub').html
}

function blockTitleHtml(block: PaperBlock, index: number): string {
  const title = titled(block, index)
  const key = fieldRangeKey('block', block.id, 'title')
  // 无 sections 时标题相当于大题
  return annotateHtml(title, props.paper.meta, 'majorTitle', key, 'major').html
}

function stemHtml(block: PaperBlock): string {
  const stem = block.stem || ''
  const key = fieldRangeKey('block', block.id, 'stem')
  return annotateHtml(stem, props.paper.meta, 'stem', key).html
}

function chromeHtml(text: string, fieldKey: string, _isFirst: boolean): string {
  if (!text) return ''
  // 页眉中的试卷标题：若类别含 paperTitle，也走 chrome 字段键；annotate 时 kind=chrome，
  // 若用户只开了 paperTitle，对纯标题文本额外尝试 paperTitle。
  const chrome = annotateHtml(text, props.paper.meta, 'chrome', fieldKey)
  if (chrome.annotated) return chrome.html
  const looksLikeTitle =
    text === props.paper.meta.title ||
    text.endsWith(props.paper.meta.title) ||
    fieldKey.endsWith('.center')
  if (looksLikeTitle) {
    const titleKey = fieldRangeKey('meta', 'title')
    const r = annotateHtml(text, props.paper.meta, 'paperTitle', titleKey)
    if (r.annotated) return r.html
  }
  return escapeText(text)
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
  let sub: string | null = null
  if (block && block.title.trim()) {
    // 单题块大题也显示小题标题（如「直接写出得数。」）；多题块时带 1. 2. 编号
    sub = multi ? subQuestionTitle(pos + 1, block.title, block.score) : block.title
  }
  return { section, major, sub, isStart: pos === 0 }
}

const pages = computed(() => {
  const estimates = heightsForPaper(props.paper.blocks, props.paper.meta.fontSize, props.paper.sections)
  const heights = mergeMeasuredHeights(estimates, measuredPx.value)
  return paginateBlocks(
    props.paper.blocks.map((b) => b.id),
    heights,
    A4_CONTENT_HEIGHT_MM,
  )
})

const totalPages = computed(() => pages.value.length + (showAnswersPage.value && answerEntries.value.length ? 1 : 0))

function headerLine(pi: number) {
  return headerForPage(props.paper.meta, { page: pi + 1, pages: totalPages.value, isFirst: pi === 0 })
}
function footerLine(pi: number) {
  return footerForPage(props.paper.meta, { page: pi + 1, pages: totalPages.value, isFirst: pi === 0 })
}
function headerEmpty(pi: number) {
  return chromeLineEmpty(headerLine(pi))
}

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
    // 高度含 padding；再加 block 的 margin-bottom（与预览 .block 一致）
    const style = getComputedStyle(el)
    const margin = parseFloat(style.marginBottom || '0') || 0
    next[id] = el.getBoundingClientRect().height + margin
  })
  const changed =
    Object.keys(next).length !== Object.keys(measuredPx.value).length ||
    Object.keys(next).some((k) => Math.abs((measuredPx.value[k] || 0) - next[k]) > 2)
  if (changed) measuredPx.value = next
}

watch(
  () =>
    [
      props.paper.blocks,
      props.paper.meta.fontSize,
      props.paper.sections,
      props.paper.meta.showPinyin,
      props.paper.meta.pinyinTargets,
      props.paper.meta.pinyinFieldRanges,
      props.paper.meta.teacherEdition,
      props.paper.meta.chrome,
    ] as const,
  async () => {
    await measureHeights()
    syncPages()
  },
  { immediate: true, deep: true },
)

watch(pages, syncPages, { immediate: true })

watch(
  [pages, measuredPx, () => props.paper.blocks.map((b) => b.id).join(',')],
  async () => {
    if (props.paper.meta.canvasLayout && !promoting.value) {
      if ((props.paper.canvasBoxes || []).some((b) => b.fromFlow)) {
        refreshFlowBoxContents(props.paper)
      }
      return
    }
    await nextTick()
    await promoteFlowToCanvas()
  },
  { flush: 'post' },
)


function onCanvasKeydown(ev: KeyboardEvent) {
  const t = ev.target as HTMLElement | null
  if (t && (t.isContentEditable || t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT')) return
  if ((ev.key === 'Delete' || ev.key === 'Backspace') && canvasSelectedIds.value.length) {
    ev.preventDefault()
    deleteSelectedCanvasBoxes()
  }
}

onMounted(() => {
  window.addEventListener('keydown', onCanvasKeydown)
  // Delete selected canvas
  measureHeights()
})

/** 供 Word 导出与预览共用同一套实测分页 */
function getPagination() {
  const estimates = heightsForPaper(props.paper.blocks, props.paper.meta.fontSize, props.paper.sections)
  const heightsMm = mergeMeasuredHeights(estimates, measuredPx.value)
  const slices = paginateBlocks(
    props.paper.blocks.map((b) => b.id),
    heightsMm,
    A4_CONTENT_HEIGHT_MM,
  )
  return {
    measuredPx: { ...measuredPx.value },
    heightsMm,
    pages: slices.map((p) => [...p.blockIds]),
  }
}


function plainFromEditable(ev: Event): string {
  const el = ev.target as HTMLElement
  return (el.innerText || '').replace(/\u00a0/g, ' ').trim()
}

function stripSectionScorePrefix(text: string): string {
  return text
    .replace(/^[一二三四五六七八九十百]+[、.．]\s*/, '')
    .replace(/（\d+分）\s*$/, '')
    .replace(/\(\d+分\)\s*$/, '')
    .trim()
}

function onEditTitle(ev: Event) {
  const t = plainFromEditable(ev)
  if (t) props.paper.meta.title = t
}

function onEditSectionTitle(sectionId: string, ev: Event) {
  const sec = props.paper.sections?.find((s) => s.id === sectionId)
  if (!sec) return
  const t = stripSectionScorePrefix(plainFromEditable(ev))
  if (t) sec.title = t
}

function onEditBlockTitle(blockId: string, ev: Event) {
  const block = props.paper.blocks.find((b) => b.id === blockId)
  if (!block) return
  let t = plainFromEditable(ev)
  t = t.replace(/^\d+\.\s*/, '')
  t = stripSectionScorePrefix(t)
  if (t) block.title = t
}

function onEditStem(blockId: string, ev: Event) {
  const block = props.paper.blocks.find((b) => b.id === blockId)
  if (!block) return
  block.stem = plainFromEditable(ev)
}

function onPatchItem(payload: {
  blockId: string
  itemId: string
  field: string
  value: string
  partId?: string
}) {
  const block = props.paper.blocks.find((b) => b.id === payload.blockId)
  if (!block) return
  if (block.type === 'mental') {
    const it = block.items.find((x) => x.id === payload.itemId)
    if (!it) return
    if (payload.field === 'text') it.text = payload.value
    if (payload.field === 'answer') it.answer = payload.value
  } else if (block.type === 'custom') {
    const it = block.items.find((x) => x.id === payload.itemId)
    if (!it) return
    if (payload.field === 'stem') it.stem = payload.value
    if (payload.field === 'answer') it.answer = payload.value
    if (payload.field === 'figureWidthPx') {
      const w = Number(payload.value)
      if (payload.partId) {
        const part = it.parts?.find((p) => p.id === payload.partId)
        if (part) part.figureWidthPx = Number.isFinite(w) && w > 0 ? w : undefined
      } else {
        it.figureWidthPx = Number.isFinite(w) && w > 0 ? w : undefined
      }
      return
    }
    if (payload.field.startsWith('option.')) {
      const oi = Number(payload.field.slice(7))
      if (!it.options) it.options = []
      it.options[oi] = payload.value
    }
  }
}

function onPatchFigure(payload: { blockId: string; key: string; width: number }) {
  const block = props.paper.blocks.find((b) => b.id === payload.blockId)
  if (!block) return
  const w = Number(payload.width)
  if (!Number.isFinite(w) || w <= 0) return
  block.figureWidths = { ...(block.figureWidths || {}), [payload.key]: Math.round(w) }
}

const selectedFigKey = ref<string | null>(null)
function clearFigSelection() {
  selectedFigKey.value = null
}

const canvasSelectedIds = ref<string[]>([])
const canvasMarqueeMode = ref(false)
const canvasLayout = computed(() => !!props.paper.meta.canvasLayout)
const promoting = ref(false)

async function promoteFlowToCanvas(forceRemeasure = false) {
  if (promoting.value) return
  if (!props.paper.blocks.length && !(props.paper.canvasBoxes && props.paper.canvasBoxes.length)) return
  if (
    !forceRemeasure &&
    props.paper.meta.canvasLayout &&
    (props.paper.canvasBoxes || []).some((b) => b.userPlaced)
  ) {
    refreshFlowBoxContents(props.paper)
    emit('canvas-change')
    return
  }
  promoting.value = true
  try {
    await nextTick()
    await new Promise<void>((r) => requestAnimationFrame(() => r()))
    await new Promise<void>((r) => requestAnimationFrame(() => r()))
    const pageEls = Array.from(document.querySelectorAll<HTMLElement>('.paper-page[data-page-index]'))
    const measures: FlowMeasure[] = []
    for (const pageEl of pageEls) {
      if (pageEl.classList.contains('answer-page')) continue
      const pi = Number(pageEl.getAttribute('data-page-index') || 0)
      const origin = pageEl.getBoundingClientRect()
      // canvas-layer 为 inset:0，坐标相对纸张边框；不要再减 padding
      const nodes = pageEl.querySelectorAll<HTMLElement>('[data-tb-ref]')
      nodes.forEach((el) => {
        const sourceRef = el.getAttribute('data-tb-ref') || ''
        if (!sourceRef) return
        const r = el.getBoundingClientRect()
        if (r.width < 2 && r.height < 2) return
        const kindAttr = el.getAttribute('data-tb-kind') as FlowMeasure['kind'] | null
        const svgEl = el.querySelector('svg')
        let svg: string | undefined
        if (svgEl) svg = svgEl.outerHTML
        const img = el.querySelector('img') as HTMLImageElement | null
        // scrollWidth/Height 反映未裁切的自然绘出尺寸；getBoundingClientRect 在 overflow 可见时也可能偏窄
        const naturalW = Math.max(r.width, el.scrollWidth || 0)
        const naturalH = Math.max(r.height, el.scrollHeight || 0)
        let fontSize: number | undefined
        const cs = window.getComputedStyle(el)
        const parsedFs = parseFloat(cs.fontSize || '')
        if (Number.isFinite(parsedFs) && parsedFs > 0) fontSize = parsedFs
        const fw = cs.fontWeight
        const contentText = (el.innerText || '').replace(/\u00a0/g, ' ').replace(/\n+/g, '').trim()
        let measuredTextWidth: number | undefined
        if (contentText && !svg && !img) {
          try {
            const canvas = document.createElement('canvas')
            const ctx = canvas.getContext('2d')
            if (ctx) {
              const weight = fw && fw !== '400' && fw !== 'normal' ? String(fw) : 'normal'
              const family = cs.fontFamily || 'sans-serif'
              const px = fontSize || parseFloat(cs.fontSize) || 14
              ctx.font = `${weight} ${px}px ${family}`
              measuredTextWidth = Math.ceil(ctx.measureText(contentText).width + 8)
            }
          } catch { /* ignore */ }
        }
        measures.push({
          sourceRef,
          pageIndex: pi,
          x: r.left - origin.left,
          y: r.top - origin.top,
          width: r.width,
          height: r.height,
          naturalWidth: naturalW,
          naturalHeight: naturalH,
          measuredTextWidth,
          content: contentText,
          kind: kindAttr || (svg ? 'svg' : img ? 'image' : 'text'),
          svg,
          imageDataUrl: img?.src?.startsWith('data:') ? img.src : undefined,
          fontSize,
          fontWeight: fw && fw !== '400' && fw !== 'normal' ? fw : undefined,
          textAlign: (cs.textAlign as 'left' | 'center' | 'right') || undefined,
        })
      })
    }
    if (!measures.length) return
    applyFlowMeasures(props.paper, measures)
    emit('canvas-change')
  } finally {
    promoting.value = false
  }
}




function pageCanvasBoxes(pi: number): CanvasTextBox[] {
  return boxesForPage(props.paper, pi)
}

function isBlankCanvas(): boolean {
  return !(props.paper.blocks && props.paper.blocks.length) && (props.paper.canvasBoxes?.length ?? 0) >= 0
}

function onCanvasSelect(ids: string[], additive: boolean) {
  const expanded = expandSelectionWithGroups(props.paper, ids)
  if (additive) {
    const set = new Set(canvasSelectedIds.value)
    for (const id of expanded) {
      if (set.has(id)) set.delete(id)
      else set.add(id)
    }
    canvasSelectedIds.value = [...set]
  } else {
    canvasSelectedIds.value = expanded
  }
  emit('canvas-select', canvasSelectedIds.value)
}

function onCanvasClearSelect() {
  canvasSelectedIds.value = []
  emit('canvas-select', [])
}

function onCanvasUpdate(id: string, patch: Partial<CanvasTextBox>) {
  ensureCanvas(props.paper)
  updateCanvasBox(props.paper, id, patch)
  const geo = patch.x != null || patch.y != null || patch.width != null || patch.height != null
  if (geo) markUserPlaced(props.paper, [id])
  const box = (props.paper.canvasBoxes || []).find((b) => b.id === id)
  if (box && patch.content != null) syncCanvasBoxToPaper(props.paper, box)
  if (box?.sourceRef?.startsWith('block.')) {
    const mid = box.sourceRef.split('.')[1]
    if (mid) emit('select', mid)
  }
  emit('canvas-change')
}

function onCanvasMove(ids: string[], dx: number, dy: number) {
  ensureCanvas(props.paper)
  for (const id of ids) {
    const b = (props.paper.canvasBoxes || []).find((x) => x.id === id)
    if (!b) continue
    updateCanvasBox(props.paper, id, { x: b.x + dx, y: b.y + dy })
  }
  emit('canvas-change')
}

function addCanvasTextBox(pageIndex = 0) {
  ensureCanvas(props.paper)
  const box = createTextBox({
    pageIndex,
    x: 48 + (props.paper.canvasBoxes!.length % 5) * 12,
    y: 64 + (props.paper.canvasBoxes!.length % 5) * 12,
    content: '新建文本框',
    style: { fontSize: props.paper.meta.fontSize || 14, showBorder: true, textAlign: 'left' },
  })
  props.paper.canvasBoxes!.push(box)
  canvasSelectedIds.value = [box.id]
  emit('canvas-select', canvasSelectedIds.value)
  emit('canvas-change')
  return box
}

function deleteSelectedCanvasBoxes() {
  if (!canvasSelectedIds.value.length) return
  removeCanvasBoxes(props.paper, canvasSelectedIds.value)
  canvasSelectedIds.value = []
  emit('canvas-select', [])
  emit('canvas-change')
}

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onCanvasKeydown)
})


/** 截取每页预览图（去掉编辑虚线框），供 Word 整页贴图导出 */
async function capturePagesForExport(): Promise<Array<{ png: Uint8Array; widthPx: number; heightPx: number }>> {
  const root = document.documentElement
  root.classList.add('capturing-export')
  canvasSelectedIds.value = []
  await nextTick()
  await new Promise<void>((r) => requestAnimationFrame(() => r()))
  await new Promise<void>((r) => requestAnimationFrame(() => r()))
  const pages = Array.from(document.querySelectorAll<HTMLElement>('.paper-page:not(.answer-page)'))
  const out: Array<{ png: Uint8Array; widthPx: number; heightPx: number }> = []

  async function dataUrlToPng(dataUrl: string): Promise<Uint8Array> {
    const bin = atob(dataUrl.split(',')[1] || '')
    const png = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) png[i] = bin.charCodeAt(i)
    return png
  }

  async function captureOne(el: HTMLElement): Promise<{ png: Uint8Array; widthPx: number; heightPx: number }> {
    // A4 @ 96dpi — 页脚页码约在 y=1073..1094，截图高度必须 ≥1123
    const A4_W = Math.ceil((210 / 25.4) * 96) // 794
    const A4_H = Math.ceil((297 / 25.4) * 96) // 1123
    el.style.height = A4_H + 'px'
    el.style.minHeight = A4_H + 'px'
    el.scrollIntoView({ block: 'nearest' })
    await new Promise<void>((r) => requestAnimationFrame(() => r()))
    await new Promise<void>((r) => requestAnimationFrame(() => r()))
    const widthPx = Math.max(A4_W, Math.round(el.offsetWidth || el.getBoundingClientRect().width))
    const heightPx = Math.max(A4_H, Math.round(el.offsetHeight || el.getBoundingClientRect().height), Math.round(el.scrollHeight || 0))


    const filter = (node: Node) => {
      if (!(node instanceof HTMLElement)) return true
      if (node.classList.contains('box-handle')) return false
      if (node.classList.contains('marquee')) return false
      if (node.classList.contains('block-toolbar')) return false
      if (node.classList.contains('section-tools')) return false
      if (node.classList.contains('flow-layer')) return false
      return true
    }

    // DOM 截图优先（不受窗口可视区域裁切；Electron capturePage 会裁掉视口外页脚）
    try {
      const { domToPng } = await import('modern-screenshot')
      const dataUrl = await domToPng(el, {
        width: widthPx,
        height: heightPx,
        scale: 2,
        backgroundColor: '#ffffff',
        style: { boxShadow: 'none', transform: 'none', height: heightPx + 'px', minHeight: heightPx + 'px' },
        filter,
      })
      const png = await dataUrlToPng(dataUrl)
      if (png.length >= 500) return { png, widthPx, heightPx }
    } catch (e) {
      console.warn('modern-screenshot failed', e)
    }

    try {
      const { toPng } = await import('html-to-image')
      const dataUrl = await toPng(el, {
        width: widthPx,
        height: heightPx,
        pixelRatio: 2,
        cacheBust: true,
        backgroundColor: '#ffffff',
        style: { height: heightPx + 'px', minHeight: heightPx + 'px' },
        filter: filter as any,
      })
      const png = await dataUrlToPng(dataUrl)
      if (png.length >= 500) return { png, widthPx, heightPx }
    } catch (e) {
      console.warn('html-to-image failed', e)
    }

    // Electron：仅当整页都在窗口内时用原生截取
    const api = (window as any).electronAPI
    if (api?.captureRect) {
      const rect = el.getBoundingClientRect()
      if (rect.top >= 0 && rect.bottom <= window.innerHeight + 1 && rect.height >= heightPx - 2) {
        const res = await api.captureRect({
          x: Math.round(rect.x),
          y: Math.round(rect.y),
          width: Math.round(rect.width),
          height: Math.round(Math.max(rect.height, heightPx)),
        })
        if (res?.ok && res.base64) {
          const png = Uint8Array.from(atob(res.base64), (c: string) => c.charCodeAt(0))
          if (png.length >= 500) return { png, widthPx, heightPx }
        }
      }
    }

    throw new Error('page capture produced empty image')
  }

  try {
    for (const el of pages) {
      out.push(await captureOne(el))
    }
  } finally {
    root.classList.remove('capturing-export')
  }
  return out
}

defineExpose({
  getPagination,
  measureHeights,
  addCanvasTextBox,
  deleteSelectedCanvasBoxes,
  canvasSelectedIds,
  canvasMarqueeMode,
  getCanvasSelection: () => canvasSelectedIds.value.slice(),
  promoteFlowToCanvas,
  capturePagesForExport,
  canvasLayout,
})


function startFigResize(
  ev: MouseEvent,
  startWidth: number,
  onResize: (w: number) => void,
) {
  ev.preventDefault()
  ev.stopPropagation()
  const startX = ev.clientX
  const move = (e: MouseEvent) => {
    const next = Math.max(40, Math.round(startWidth + (e.clientX - startX)))
    onResize(next)
  }
  const up = () => {
    window.removeEventListener('mousemove', move)
    window.removeEventListener('mouseup', up)
  }
  window.addEventListener('mousemove', move)
  window.addEventListener('mouseup', up)
}

function figWrap(
  svgHtml: string,
  scale: number,
  opts?: {
    widthPx?: number
    figKey?: string
    kind?: 'svg' | 'raster'
    onResizeWidth?: (w: number) => void
    tbRef?: string
  },
) {
  if (!svgHtml) return null
  const width = resolveFigureWidth({
    figureScale: scale,
    figureWidthPx: opts?.widthPx,
    kind: opts?.kind || 'svg',
  })
  const selected = !!(opts?.figKey && selectedFigKey.value === opts.figKey)
  const canResize = !!opts?.onResizeWidth
  return h(
    'div',
    {
      class: ['fig', 'fig-resizable', selected ? 'fig-selected' : ''],
      'data-tb-ref': opts?.tbRef,
      'data-tb-kind': opts?.kind === 'raster' ? 'image' : 'svg',
      style: {
        width: `${width}px`,
        maxWidth: '100%',
        position: 'relative',
        margin: '4px auto',
      },
      onClick: (ev: MouseEvent) => {
        if (!opts?.figKey || !canResize) return
        ev.stopPropagation()
        selectedFigKey.value = opts.figKey
      },
    },
    [
      h('div', {
        class: 'fig-inner',
        style: { width: '100%' },
        innerHTML: svgHtml,
      }),
      selected && canResize
        ? h('span', {
            class: 'fig-handle no-print',
            title: '拖动调整大小',
            onClick: (ev: MouseEvent) => ev.stopPropagation(),
            onMousedown: (ev: MouseEvent) =>
              startFigResize(ev, width, (w) => opts!.onResizeWidth!(w)),
          })
        : null,
    ],
  )
}

const BlockBody = defineComponent({
  name: 'BlockBody',
  props: {
    paper: { type: Object as PropType<PaperDocument>, required: true },
    element: { type: Object as PropType<PaperBlock>, required: true },
    showAnswers: { type: Boolean, default: false },
  },
  emits: ['patch-item', 'patch-figure'],
  setup(p, { emit: bbEmit }) {
    const qHtml = (text: string, itemKey: string) =>
      annotateHtml(text, p.paper.meta, 'questionText', fieldRangeKey('block', p.element.id, itemKey)).html
    const qNode = (text: string, itemKey: string) =>
      h('span', { innerHTML: qHtml(text, itemKey) })

    return () => {
      const el = p.element
      const lay = blockLayout(el)
      const scale = lay.figureScale ?? 1
      const style = layoutStyle(lay)
      /** 非自定义题型中的单张图：可点选拖角缩放，宽度写入 el.figureWidths[key] */
      const fig = (svg: string, key: string) =>
        figWrap(svg, scale, {
          widthPx: blockFigureWidth(el, key),
          figKey: `${el.id}:fig:${key}`,
          kind: 'svg',
          tbRef: `block.${el.id}.figure.${key}`,
          onResizeWidth: (w: number) => bbEmit('patch-figure', { blockId: el.id, key, width: w }),
        })

      if (el.type === 'mental') {
        const vertical = el.config.mode === 'vertical'
        const cols = lay.columns || el.config.columns
        const showNo = lay.showItemNumbers !== false
        return h(
          'div',
          {
            class: vertical ? 'mental-vertical' : 'mental-grid',
            style: vertical ? style : { ...style, gridTemplateColumns: `repeat(${cols}, 1fr)` },
          },
          el.items.map((it, idx) =>
            h('div', { class: vertical ? 'vert-item' : 'mental-item', key: it.id, 'data-tb-ref': `block.${el.id}.item.${it.id}.text` }, [
              vertical
                ? h('pre', {
                    class: 'vert-pre editable',
                    contenteditable: 'true',
                    spellcheck: false,
                    onBlur: (ev: FocusEvent) =>
                      bbEmit('patch-item', {
                        blockId: el.id,
                        itemId: it.id,
                        field: 'text',
                        value: ((ev.target as HTMLElement).innerText || '').replace(/^\d+\.\s*/, '').trim(),
                      }),
                    innerHTML: `${showNo ? idx + 1 + '.\n' : ''}${qHtml(it.text, `item.${it.id}.text`)}`,
                  })
                : h('span', { class: 'editable-line' }, [
                    showNo ? `${idx + 1}. ` : '',
                    h('span', {
                      class: 'editable',
                      contenteditable: 'true',
                      spellcheck: false,
                      onBlur: (ev: FocusEvent) =>
                        bbEmit('patch-item', {
                          blockId: el.id,
                          itemId: it.id,
                          field: 'text',
                          value: ((ev.target as HTMLElement).innerText || '').trim(),
                        }),
                      innerHTML: qHtml(it.text, `item.${it.id}.text`),
                    }),
                  ]),
              p.showAnswers ? h('span', { class: 'ans-inline' }, ` 〔${it.answer}〕`) : null,
            ]),
          ),
        )
      }
      if (el.type === 'custom') {
        const optClass =
          lay.optionLayout === 'column' ? 'opt-col' : lay.optionLayout === 'grid2' ? 'opt-grid2' : 'opt-row'
        return h(
          'div',
          { class: 'custom-block', style: { ...style, gridTemplateColumns: `repeat(${lay.columns || 1}, 1fr)`, display: 'grid' } },
          el.items.map((it, idx) => {
            const raster = prefersRasterDisplay(it)
            const figWidthBase = resolveFigureWidth({
              figureScale: scale,
              figureWidthPx: it.figureWidthPx,
              kind: raster ? 'raster' : 'svg',
            })
            const fig = displayFigureHtml(it, figWidthBase)
            const showNo = lay.showItemNumbers !== false
            const resizeMain = (w: number) =>
              bbEmit('patch-item', {
                blockId: el.id,
                itemId: it.id,
                field: 'figureWidthPx',
                value: String(w),
              })
            return h('div', { class: 'custom-item', key: it.id }, [
              h('div', { class: 'custom-stem', 'data-tb-ref': `block.${el.id}.item.${it.id}.stem` }, [
                showNo ? `${idx + 1}. ` : '',
                h('span', {
                  class: 'editable',
                  contenteditable: 'true',
                  spellcheck: false,
                  onBlur: (ev: FocusEvent) =>
                    bbEmit('patch-item', {
                      blockId: el.id,
                      itemId: it.id,
                      field: 'stem',
                      value: ((ev.target as HTMLElement).innerText || '').trim(),
                    }),
                  innerHTML: qHtml(it.stem, `item.${it.id}.stem`),
                }),
              ]),
              fig
                ? figWrap(fig, scale, {
                    widthPx: it.figureWidthPx,
                    figKey: `${el.id}:${it.id}:main`,
                    kind: raster ? 'raster' : 'svg',
                    tbRef: raster ? `block.${el.id}.item.${it.id}.image` : `block.${el.id}.item.${it.id}.svg`,
                    onResizeWidth: resizeMain,
                  })
                : null,
              ...(it.parts || []).map((part) => {
                if (part.kind === 'text') return h('div', { 'data-tb-ref': `block.${el.id}.item.${it.id}.part.${part.id}.text`, innerHTML: qHtml(part.text || '', `item.${it.id}.part`) })
                if (part.kind === 'blank') return h('div', { 'data-tb-ref': `block.${el.id}.item.${it.id}.part.${part.id}.blank` }, '（　　）')
                if (part.kind === 'image' && part.imageDataUrl) {
                  const pw = resolveFigureWidth({
                    figureScale: scale,
                    figureWidthPx: part.figureWidthPx,
                    kind: 'raster',
                  })
                  return figWrap(
                    displayFigureHtml(
                      { imageDataUrl: part.imageDataUrl, preferVector: false, figureWidthPx: part.figureWidthPx },
                      pw,
                    ) || '',
                    scale,
                    {
                      widthPx: part.figureWidthPx,
                      figKey: `${el.id}:${it.id}:part:${part.id}`,
                      kind: 'raster',
                      tbRef: `block.${el.id}.item.${it.id}.part.${part.id}.image`,
                      onResizeWidth: (w: number) =>
                        bbEmit('patch-item', {
                          blockId: el.id,
                          itemId: it.id,
                          field: 'figureWidthPx',
                          value: String(w),
                          partId: part.id,
                        }),
                    },
                  )
                }
                if (part.svg) {
                  return figWrap(part.svg, scale, {
                    widthPx: part.figureWidthPx,
                    figKey: `${el.id}:${it.id}:part:${part.id}`,
                    kind: 'svg',
                    tbRef: `block.${el.id}.item.${it.id}.part.${part.id}.svg`,
                    onResizeWidth: (w: number) =>
                      bbEmit('patch-item', {
                        blockId: el.id,
                        itemId: it.id,
                        field: 'figureWidthPx',
                        value: String(w),
                        partId: part.id,
                      }),
                  })
                }
                return null
              }),
              it.options?.length
                ? h(
                    'div',
                    { class: optClass },
                    it.options.map((op, oi) => {
                      const box = lay.optionMark === 'box'
                      return h('span', { class: 'choice-opt', key: oi, 'data-tb-ref': `block.${el.id}.item.${it.id}.option.${oi}` }, [
                        box ? null : `${String.fromCharCode(65 + oi)}. `,
                        h('span', {
                          class: 'editable',
                          contenteditable: 'true',
                          spellcheck: false,
                          onBlur: (ev: FocusEvent) =>
                            bbEmit('patch-item', {
                              blockId: el.id,
                              itemId: it.id,
                              field: `option.${oi}`,
                              value: ((ev.target as HTMLElement).innerText || '').trim(),
                            }),
                          innerHTML: qHtml(op, `item.${it.id}.option.${oi}`),
                        }),
                        box ? h('span', { class: 'opt-box' }, '□') : null,
                      ])
                    }),
                  )
                : null,
              p.showAnswers && it.answer ? h('div', { class: 'ans-inline' }, `答案：${it.answer}`) : null,
            ])
          }),
        )
      }
      if (el.type === 'train') {
        return h(
          'div',
          { class: 'stack', style },
          el.items.map((it) => h('div', { key: it.id }, [fig(it.svg, `item.${it.id}`)])),
        )
      }
      if (el.type === 'connect') {
        return h('div', { class: 'connect', style }, [fig(el.item.svg, 'item')])
      }
      if (el.type === 'solids') {
        return h('div', { class: 'solids', style }, [
          fig(el.svg, 'svg'),
          ...el.questions.map((q) =>
            h('p', { key: q.id }, [
              qNode(q.text, `question.${q.id}.text`),
              p.showAnswers ? h('span', { class: 'ans-inline' }, ` 〔${q.answer}〕`) : null,
            ]),
          ),
        ])
      }
      if (el.type === 'blocks-match') {
        return h('div', { class: 'match', style }, [
          h('div', { class: 'target' }, [fig(el.targetSvg, 'target')]),
          h(
            'div',
            { class: lay.optionLayout === 'column' ? 'col' : 'row' },
            el.candidateSvgs.map((s, i) =>
              h('div', { class: 'cand', key: i }, [h('b', el.labels[i] || i + 1), fig(s, `cand.${i}`)]),
            ),
          ),
          p.showAnswers
            ? h('div', { class: 'ans-inline' }, `答案：${el.answerIndexes.map((i) => el.labels[i] || i + 1).join('、')}`)
            : null,
        ])
      }
      if (el.type === 'compose') {
        return h('div', { class: 'compose', style }, [
          h(
            'div',
            { class: 'row' },
            el.targetSvgs.map((s, i) =>
              h('div', { class: 'cand', key: 't' + i }, [h('b', `${i + 1}.`), fig(s, `target.${i}`)]),
            ),
          ),
          h(
            'div',
            { class: 'row' },
            el.optionSvgs.map((s, i) =>
              h('div', { class: 'opt', key: 'o' + i }, [
                fig(s, `option.${i}`),
                h('div', { class: 'lbl' }, el.optionLabels[i]),
              ]),
            ),
          ),
        ])
      }
      if (el.type === 'packaging') {
        return h('div', { class: 'pack', style }, [
          h(
            'div',
            { class: 'pack-row' },
            el.itemSvgs.map((s, i) =>
              h('div', { class: 'pack-item', key: 'i' + i }, [fig(s, `item.${i}`), h('div', el.itemLabels[i])]),
            ),
          ),
          h(
            'div',
            { class: 'pack-row' },
            el.boxSvgs.map((s, i) =>
              h('div', { class: 'pack-item', key: 'b' + i }, [fig(s, `box.${i}`), h('div', el.boxLabels[i])]),
            ),
          ),
        ])
      }
      if (el.type === 'pattern') {
        return h(
          'div',
          { class: 'pattern', style },
          el.items.map((it, idx) =>
            h('div', { class: 'pattern-row', key: it.id }, [
              h('span', `${idx + 1}.`),
              fig(it.sequenceSvg, `item.${it.id}.seq`),
              h('span', '（　　）'),
              ...it.choiceSvgs.map((c, ci) => h('div', { class: 'choice', key: ci }, [fig(c, `item.${it.id}.choice.${ci}`)])),
              p.showAnswers ? h('span', { class: 'ans-inline' }, ` 〔${String.fromCharCode(65 + it.answerIndex)}〕`) : null,
            ]),
          ),
        )
      }
      if (el.type === 'blocks-layers') {
        return h('div', { class: 'layers', style }, [
          h('div', { class: 'row' }, [
            fig(el.sourceSvg, 'source'),
            h(
              'div',
              { class: 'col' },
              el.candidateSvgs.map((s, i) =>
                h('div', { class: 'cand', key: i }, [
                  h('b', `${String.fromCharCode(65 + i)}.`),
                  fig(s, `cand.${i}`),
                ]),
              ),
            ),
          ]),
        ])
      }
      if (el.type === 'blocks-connect') {
        return h('div', { class: 'bconnect', style }, [
          h(
            'div',
            { class: 'row' },
            el.topSvgs.map((s, i) => h('div', { class: 'opt', key: 't' + i }, [fig(s, `top.${i}`)])),
          ),
          h(
            'div',
            { class: 'row' },
            el.bottomSvgs.map((s, i) => h('div', { class: 'opt', key: 'b' + i }, [fig(s, `bottom.${i}`)])),
          ),
        ])
      }
      if (el.type === 'blocks') {
        const cols = lay.columns || 2
        return h(
          'div',
          { class: 'media-grid', style: { ...style, gridTemplateColumns: `repeat(${cols}, 1fr)` } },
          el.items.map((it, idx) =>
            h('div', { class: 'media', key: it.id }, [
              h('div', [`${idx + 1}. `, qNode(it.prompt, `item.${it.id}.prompt`)]),
              fig(it.svg, `item.${it.id}`),
              h('div', p.showAnswers ? `（ ${it.answer} ）个` : '（　　）个'),
            ]),
          ),
        )
      }
      if (el.type === 'blocks-add') {
        return h('div', { class: 'blocks-add', style }, [
          h('div', { class: 'row' }, [
            fig(el.targetSvg, 'target'),
            h(
              'div',
              { class: 'media-grid' },
              el.items.map((it, idx) =>
                h('div', { class: 'media', key: it.id }, [
                  h('div', `${idx + 1}.`),
                  fig(it.partialSvg, `item.${it.id}`),
                  h('div', p.showAnswers ? `（ ${it.need} ）个` : '（　　）个'),
                ]),
              ),
            ),
          ]),
        ])
      }
      if (el.type === 'shapes') {
        const cols = lay.columns || 2
        return h(
          'div',
          { class: 'media-grid', style: { ...style, gridTemplateColumns: `repeat(${cols}, 1fr)` } },
          el.items.map((it, idx) =>
            h('div', { class: 'media', key: it.id }, [
              h('div', [`${idx + 1}. `, qNode(it.prompt, `item.${it.id}.prompt`)]),
              fig(it.svg, `item.${it.id}`),
              p.showAnswers ? h('div', { class: 'ans-inline' }, `〔${it.answer}〕`) : null,
            ]),
          ),
        )
      }
      if (el.type === 'graphics') {
        return h('div', { style }, [
          el.prompt ? h('div', { innerHTML: qHtml(el.prompt, 'prompt') }) : null,
          fig(el.svg, 'svg'),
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
  width: 182mm;
  visibility: hidden;
  pointer-events: none;
  font-family: var(--paper-font);
  font-size: var(--paper-font-size);
}
.measure-block { padding: 4px; }
.measure-stem { min-height: 1.2em; }
.measure-stem:empty { display: block; min-height: 1.2em; margin: 0 0 8px; }
.paper-page.canvas-mode .flow-layer :deep([data-tb-ref]) {
  visibility: hidden !important;
}
.paper-page.canvas-mode .chrome-header :deep([data-tb-ref]),
.paper-page.canvas-mode .chrome-footer :deep([data-tb-ref]) {
  visibility: hidden !important;
}

.paper-page.canvas-mode .section-tools { display: none !important; }
.paper-page.canvas-mode .empty { display: none !important; }
.paper-page.canvas-mode .block-toolbar { display: none !important; }
.paper-page { width:210mm; min-height:297mm; height:297mm; background:#fff; box-shadow:0 2px 12px rgba(0,0,0,.12); padding:12mm 14mm 16mm; box-sizing:border-box; position:relative; page-break-after:always; overflow:hidden; }
:global(html.capturing-export) .paper-page {
  box-shadow: none !important;
  /* 导出截图必须整页 A4，含页脚页码 */
  height: 297mm !important;
  min-height: 297mm !important;
  overflow: hidden !important;
}
.chrome-header, .chrome-footer {
  display:grid;
  grid-template-columns: 1fr 2fr 1fr;
  gap: 6px;
  align-items:center;
  font-size: .92em;
  min-height: 1.2em;
}
.chrome-header { margin-bottom: 8px; border-bottom: 1px solid #ddd; padding-bottom: 4px; }
.chrome-header.empty { border-bottom: none; min-height: 0; margin-bottom: 0; padding: 0; }
.ch-left { text-align:left; }
.ch-center { text-align:center; }
.ch-right { text-align:right; }
.paper-title { text-align:center; font-size:1.55em; margin:0 0 8px; }
.teacher-badge { text-align:center; color:#b71c1c; font-weight:700; margin-bottom:6px; }
.paper-meta { display:flex; flex-wrap:wrap; gap:8px 14px; justify-content:center; margin-bottom:12px; border-bottom:1px solid #bbb; padding-bottom:8px; font-size:.92em; }
.section-head { position:relative; margin:10px 0 4px; padding-right: 6.5em; }
.major-title { margin:0 0 6px; font-size:1.12em; }
.sub-title { margin:6px 0 8px; font-size:1.02em; font-weight:600; }
.stem { margin: 0 0 8px; color:#333; font-size:0.95em; }
.block { position:relative; margin-bottom:10px; padding:4px; border:1px dashed transparent; border-radius:4px; break-inside:avoid; page-break-inside:avoid; }
.block:hover { border-color:#bbdefb; }
.block-toolbar {
  position: absolute;
  top: 0;
  right: 0;
  z-index: 3;
  display: flex;
  gap: 6px;
  align-items: center;
  padding: 2px 4px;
  background: rgba(255, 255, 255, 0.92);
  border-radius: 4px;
  box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.06);
}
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
.page-footer { position:absolute; bottom:8mm; left:14mm; right:14mm; font-size:13px; }
.target { text-align:center; margin-bottom:6px; }
.answer-page h3 { margin:10px 0 4px; font-size:1em; }
.answer-page p { margin:0 0 8px; }
.custom-item { margin-bottom: 10px; }
.custom-stem { margin-bottom: 4px; }
.opt-box { margin-left: 2px; font-size: 1.05em; }
.choice-opt { margin-right: 1.2em; display: inline-flex; align-items: center; gap: 2px; flex-wrap: nowrap; white-space: nowrap; }
.mental-item { white-space: nowrap; }
.editable { outline: none; border-radius: 3px; min-width: 1em; }
.flow-textbox {
  box-sizing: border-box;
  border: 1px dashed transparent;
  padding: 1px 2px;
}
.flow-textbox:hover { border-color: #90caf9; }
.flow-textbox:focus {
  border-color: #1976d2;
  box-shadow: 0 0 0 1px rgba(25, 118, 210, 0.2);
}
.editable:hover { background: rgba(46, 125, 50, 0.06); }
.editable:focus { background: #fffde7; box-shadow: inset 0 0 0 1px #c0ca33; }
.inline-input {
  border: none; border-bottom: 1px dashed #999; background: transparent;
  font: inherit; min-width: 4em; max-width: 10em; padding: 0 2px;
}
.inline-input.narrow { max-width: 3.5em; min-width: 2em; }
.inline-input:focus { background: #fffde7; outline: none; }
.paper-title { text-align: center; font-size: 1.35em; margin: 0 0 8px; font-weight: 700; }
.section-tools {
  position: absolute;
  right: 0;
  top: 28px;
  margin: 0;
  z-index: 2;
}
.stem:empty:before { content: attr(data-placeholder); color: #bbb; }
.stem.editable { min-height: 1.2em; }
.opt-row { display:flex; flex-wrap:wrap; gap:10px; margin-top:6px; }
.opt-col { display:flex; flex-direction:column; gap:4px; margin-top:6px; }
.opt-grid2 { display:grid; grid-template-columns:1fr 1fr; gap:6px 12px; margin-top:6px; }
.choice-opt { margin-right: 8px; flex-wrap: nowrap; white-space: nowrap; }
.fig :deep(svg) { width: 100%; max-width: 100%; height: auto; display:block; }
.fig :deep(img) { width: 100%; max-width: 100%; height: auto; display:block; }
.fig-resizable { cursor: default; }
.fig-selected { outline: 2px solid #1976d2; outline-offset: 2px; }
.fig-handle {
  position: absolute; right: -5px; bottom: -5px;
  width: 12px; height: 12px; border-radius: 2px;
  background: #1976d2; border: 1px solid #fff;
  cursor: nwse-resize; box-shadow: 0 0 2px rgba(0,0,0,.35);
}
:deep(ruby) { ruby-position: over; }
:deep(rt) { font-size: 0.55em; color: #444; font-weight: 400; }
</style>
