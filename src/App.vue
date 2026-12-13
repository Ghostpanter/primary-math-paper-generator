<template>
  <div class="app">
    <header class="topbar">
      <div class="brand"><strong>小学数学试卷生成器</strong><span class="ver">v1.3.0</span></div>
      <div class="actions">
        <button type="button" @click="loadGrade1Lower">载入一年级下册期末</button>
        <button type="button" @click="newPaper">新建</button>
        <button type="button" @click="openPaper">打开</button>
        <button type="button" @click="savePaper">保存</button>
        <button type="button" :disabled="!store.canUndo" @click="store.undo()" title="Ctrl+Z">撤销</button>
        <button type="button" :disabled="!store.canRedo" @click="store.redo()" title="Ctrl+Y">重做</button>
        <button type="button" class="primary" @click="exportPdf">导出 PDF</button>
        <button type="button" @click="exportWord">导出 Word</button>
      </div>
      <div v-if="status" class="status">{{ status }}</div>
    </header>
    <div class="wordbar no-print">
      <label>字体
        <select v-model="paper.meta.fontFamily">
          <option v-for="f in fontOptions" :key="f" :value="f">{{ f }}</option>
        </select>
      </label>
      <label>字号 <input v-model.number="paper.meta.fontSize" type="number" min="10" max="28" style="width:3.5em" /></label>
      <button type="button" @click="store.addSection()">＋ 大题</button>
      <button type="button" @click="add('custom')">＋ 自定义题</button>
      <button type="button" @click="add('mental')">＋ 口算</button>
      <span class="sep">|</span>
      <button type="button" class="primary-lite" @click="addTextBox">＋ 文本框</button>
      <button type="button" @click="addImageBox">＋ 图片框</button>
      <button type="button" @click="addSvgBox">＋ 矢量框</button>
      <button type="button" :class="{ on: marqueeMode }" @click="toggleMarqueeMode" title="框选多个文本框">框选</button>
      <button type="button" :disabled="!canvasSelection.length" @click="groupSelection">组合</button>
      <button type="button" :disabled="canvasSelection.length < 1" @click="saveSelectionAsMyTemplate">保存选中为模板</button>
      <button type="button" @click="startBlankCanvas">空白画布</button>
      <span class="hint">画布文本框可拖动/缩放；Shift 多选；框选后可保存为「我的模板」</span>
    </div>
    <div class="layout">
      <aside class="left panel">
        <h3>年级 · 册 · 卷</h3>
        <details v-for="g in gradeTree" :key="g.grade" class="gen-card" :open="g.grade === 1">
          <summary>{{ g.label }}</summary>
          <details v-for="sem in g.semesters" :key="sem.id" class="nested" :open="g.grade === 1 && sem.id === '下册'">
            <summary>{{ sem.id }}</summary>
            <p v-if="sem.note" class="hint">{{ sem.note }}</p>
            <div v-for="tpl in sem.finals" :key="tpl.id" class="tpl-row">
              <button type="button" class="add-btn" @click="applyTemplate(tpl)">{{ tpl.name }}</button>
            </div>
            <details class="units">
              <summary>单元练习（{{ sem.units.length }}）</summary>
              <div v-for="tpl in sem.units" :key="tpl.id" class="tpl-row">
                <button type="button" class="add-btn unit" @click="applyTemplate(tpl)">{{ tpl.name.split('·').slice(-1)[0] }}</button>
              </div>
            </details>
          </details>
        </details>

        <h3 class="mt">添加题型</h3>
        <button class="add-btn" type="button" @click="add('mental')">口算·直接写出得数</button>
        <button class="add-btn" type="button" @click="add('train')">火车算式</button>
        <button class="add-btn" type="button" @click="add('connect')">算式连一连</button>
        <button class="add-btn" type="button" @click="add('solids')">立体·圈画填</button>
        <button class="add-btn" type="button" @click="add('match')">积木拼合连一连</button>
        <button class="add-btn" type="button" @click="add('compose')">组合图形拆分</button>
        <button class="add-btn" type="button" @click="add('pack')">包装盒匹配</button>
        <button class="add-btn" type="button" @click="add('pattern')">找规律</button>
        <button class="add-btn" type="button" @click="add('layers')">积木分层</button>
        <button class="add-btn" type="button" @click="add('bconnect')">物体与积木连线</button>
        <button class="add-btn" type="button" @click="add('blocks')">数小正方体</button>
        <button class="add-btn" type="button" @click="add('add')">补积木</button>
        <button class="add-btn custom" type="button" @click="add('custom')">＋ 自定义题目</button>

        <details class="gen-card" open>
          <summary>口算参数</summary>
          <div class="row2">
            <label>最小 <input v-model.number="mental.min" type="number" /></label>
            <label>最大 <input v-model.number="mental.max" type="number" /></label>
          </div>
          <div class="row2">
            <label>题量 <input v-model.number="mental.count" type="number" /></label>
            <label>列数 <input v-model.number="mental.columns" type="number" /></label>
          </div>
          <div class="ops">
            <label v-for="op in opChoices" :key="op" class="field check tiny">
              <input type="checkbox" :checked="mental.ops.includes(op)" @change="toggleOp(op, ($event.target as HTMLInputElement).checked)" />
              {{ op }}
            </label>
          </div>
          <div class="row2">
            <label>进位
              <select v-model="mental.requireCarry">
                <option :value="null">不限</option>
                <option :value="true">要进位</option>
                <option :value="false">不进位</option>
              </select>
            </label>
            <label>退位
              <select v-model="mental.requireBorrow">
                <option :value="null">不限</option>
                <option :value="true">要退位</option>
                <option :value="false">不退位</option>
              </select>
            </label>
          </div>
          <div class="row2">
            <label>连加连减比 <input v-model.number="mental.chainRatio" type="number" min="0" max="1" step="0.1" /></label>
            <label>乘除上限 <input v-model.number="mental.mulMax" type="number" min="1" max="99" /></label>
          </div>
          <label class="field">模式
            <select v-model="mental.mode">
              <option value="fill">填得数</option>
              <option value="unknown">求未知数（□）</option>
              <option value="compare">比大小</option>
              <option value="vertical">竖式</option>
            </select>
          </label>
        </details>

        <h3 class="mt">题型库（次级）</h3>
        <details v-for="g in templateGroups" :key="g" class="gen-card">
          <summary>{{ g }}（{{ grouped[g]?.length || 0 }}）</summary>
          <div v-for="tpl in grouped[g]" :key="tpl.id" class="tpl-row">
            <button type="button" class="add-btn" @click="applyTemplate(tpl)">{{ tpl.name }}</button>
            <button v-if="!tpl.builtin" type="button" class="danger tiny" @click="removeTemplate(tpl.id)">删</button>
          </div>
        </details>
        <button type="button" @click="saveCurrentAsTemplate">保存当前为整卷模板</button>

        <h3 class="mt">我的模板</h3>
        <p class="hint">文本框组合：插入到当前试卷，不替换整卷</p>
        <div v-if="!fragmentTemplates.length" class="hint">暂无。框选或 Shift 多选文本框后点「保存选中为模板」</div>
        <div v-for="ft in fragmentTemplates" :key="ft.id" class="tpl-row">
          <button type="button" class="add-btn" @click="insertFragment(ft)">{{ ft.name }}</button>
          <button type="button" class="danger tiny" @click="removeFragment(ft.id)">删</button>
        </div>
      </aside>
      <main class="center">
        <PaperPreview
          ref="previewRef"
          :paper="paper"
          @select="store.selectedId = $event"
          @edit="openEditor"
          @regen="regen"
          @remove="remove"
          @reorder="onReorder"
          @add-custom="addCustomToSection"
          @canvas-select="onCanvasSelect"
          @canvas-change="onCanvasChange"
        />
      </main>
      <aside class="right panel">
        <h3>试卷属性</h3>
        <label class="field">标题 <input v-model="paper.meta.title" /></label>
        <label class="field">学校 <input v-model="paper.meta.school" /></label>
        <label class="field">班级 <input v-model="paper.meta.className" /></label>
        <label class="field">姓名 <input v-model="paper.meta.studentName" /></label>
        <label class="field">日期 <input v-model="paper.meta.date" type="date" /></label>
        <label class="field">满分 <input v-model="paper.meta.totalScore" /></label>
        <label class="field">字体
          <select v-model="paper.meta.fontFamily">
            <option v-for="f in fontOptions" :key="f" :value="f">{{ f }}</option>
          </select>
        </label>
        <label class="field">字号 <input v-model.number="paper.meta.fontSize" type="number" min="10" max="28" /></label>
        <label class="field check"><input v-model="paper.meta.showPinyin" type="checkbox" /> 显示拼音（默认关闭）</label>
        <div v-if="paper.meta.showPinyin" class="pinyin-targets">
          <div class="hint">标注范围（可多选）</div>
          <label v-for="opt in pinyinTargetOptions" :key="opt.id" class="field check tiny">
            <input type="checkbox" :checked="isPinyinTargetOn(opt.id)" @change="togglePinyinTarget(opt.id, ($event.target as HTMLInputElement).checked)" />
            {{ opt.label }}
          </label>
        </div>
        <label class="field check"><input v-model="paper.meta.teacherEdition" type="checkbox" /> 教师卷（行内答案）</label>
        <label class="field check"><input v-model="paper.meta.showAnswerPage" type="checkbox" /> 附答案页</label>

        <details class="gen-card" open>
          <summary>大题分组</summary>
          <div v-if="!(paper.sections && paper.sections.length)" class="hint">暂无大题。可点「＋ 大题」或从年级模板载入。</div>
          <div v-for="(sec, si) in paper.sections || []" :key="sec.id" class="sec-row">
            <input v-model="sec.title" class="sec-title" />
            <input v-model.number="sec.score" type="number" class="sec-score" title="分值" />
            <button type="button" class="tiny" @click="store.moveSection(sec.id, -1)" :disabled="si === 0">↑</button>
            <button type="button" class="tiny" @click="store.moveSection(sec.id, 1)" :disabled="si === (paper.sections!.length - 1)">↓</button>
            <button type="button" class="tiny" @click="addCustomToSection(sec.id)">＋题</button>
            <button type="button" class="danger tiny" @click="removeSec(sec.id)">删</button>
          </div>
          <button type="button" @click="store.addSection()">＋ 新建大题</button>
        </details>

        <details class="gen-card" open>
          <summary>页眉页脚</summary>
          <label class="field check"><input v-model="chrome.showMetaRow" type="checkbox" /> 首页显示学校/班级等</label>
          <label class="field">续页前缀 <input v-model="chrome.continuePrefix" placeholder="（续）留空则关闭" /></label>
          <p class="hint" v-pre>占位符：{{title}} {{page}} {{pages}} {{school}} {{class}} {{name}} {{date}} {{score}} {{continue}}</p>
          <h4>首页页眉</h4>
          <div class="row3">
            <input v-model="chrome.firstHeader.left" placeholder="左" />
            <input v-model="chrome.firstHeader.center" placeholder="中" />
            <input v-model="chrome.firstHeader.right" placeholder="右" />
          </div>
          <h4>续页页眉</h4>
          <div class="row3">
            <input v-model="chrome.continueHeader.left" placeholder="左" />
            <input v-model="chrome.continueHeader.center" placeholder="中" />
            <input v-model="chrome.continueHeader.right" placeholder="右" />
          </div>
          <h4>首页页脚</h4>
          <div class="row3">
            <input v-model="chrome.firstFooter.left" placeholder="左" />
            <input v-model="chrome.firstFooter.center" placeholder="中" />
            <input v-model="chrome.firstFooter.right" placeholder="右" />
          </div>
          <h4>续页页脚</h4>
          <div class="row3">
            <input v-model="chrome.continueFooter.left" placeholder="左" />
            <input v-model="chrome.continueFooter.center" placeholder="中" />
            <input v-model="chrome.continueFooter.right" placeholder="右" />
          </div>
        </details>

        <template v-if="selected">
          <h3 class="mt">当前题块</h3>
          <label class="field">标题 <input v-model="selected.title" /></label>
          <label class="field">拼音备注 <input v-model="selected.pinyin" :disabled="!paper.meta.showPinyin" placeholder="可选备注，渲染以自动声调为准" /></label>
          <label class="field">分值 <input v-model.number="selected.score" type="number" /></label>
          <label class="field">题干 <textarea v-model="selected.stem" rows="2" /></label>
          <label v-if="paper.sections?.length" class="field">所属大题
            <select :value="sectionIdOf(selected.id)" @change="onMoveToSection(selected.id, ($event.target as HTMLSelectElement).value)">
              <option value="">（不归属）</option>
              <option v-for="sec in paper.sections" :key="sec.id" :value="sec.id">{{ sec.title }}</option>
            </select>
          </label>
          <template v-if="paper.meta.showPinyin">
            <label class="field">标题拼音区间
              <input
                :value="rangeInputFor(selectedTitleKey)"
                @change="onRangeInput(selectedTitleKey, ($event.target as HTMLInputElement).value, selected.title)"
                placeholder="码位半开区间，如 0-2；留空=整段"
              />
            </label>
            <label class="field">题干拼音区间
              <input
                :value="rangeInputFor(selectedStemKey)"
                @change="onRangeInput(selectedStemKey, ($event.target as HTMLInputElement).value, selected.stem || '')"
                placeholder="如 0-4；空=整段；填 none=不标"
              />
            </label>
            <p class="hint">区间按字计数，从 0 起，写法为 [起,止)。例如「看图列式」只标「看图」写 0-2。</p>
          </template>
          <p class="hint">{{ selected.type }}</p>
          <button type="button" class="primary" @click="openEditor(selected.id)">完整编辑…</button>
          <button type="button" @click="regen(selected.id)">重新生成</button>
          <button type="button" class="danger" @click="remove(selected.id)">删除</button>
        </template>
      </aside>
    </div>
    <BlockEditor
      v-if="editorOpen && selected"
      :block="selected"
      @close="editorOpen = false"
      @save="onEditorSave"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import PaperPreview from './components/PaperPreview.vue'
import BlockEditor from './components/BlockEditor.vue'
import type { PaperBlock, MentalMode, PaperChrome, PinyinTarget, Operator } from './types/paper'
import { createEmptyPaper, FALLBACK_FONTS, createDefaultChrome } from './types/paper'
import { createMentalBlock, regenerateMentalBlock } from './generators/mental-math'
import { createTrainBlock, regenerateTrainBlock } from './generators/train'
import { createConnectBlock, regenerateConnectBlock } from './generators/connect'
import { createBlocksBlock, regenerateBlocksBlock } from './generators/blocks'
import { createCustomBlock } from './generators/custom'
import {
  generateSolidsBlock,
  generateBlocksMatchBlock,
  generateBlocksLayersBlock,
  generateBlocksAddBlock,
  generateBlocksConnectBlock,
  generateComposeBlock,
  generatePackagingBlock,
  generatePatternBlock,
} from './generators/grade1-visual'
import { buildGrade1LowerFinal } from './generators/grade-papers'
import { exportPaperToDocxBlob } from './utils/export-word'
import {
  PINYIN_TARGET_OPTIONS,
  DEFAULT_PINYIN_TARGETS,
  fieldRangeKey,
  setFieldRanges,
  getFieldRanges,
} from './utils/pinyin-scope'
import { parseRangeInput, formatRangeInput } from './utils/pinyin'
import { usePaperStore } from './stores/paper'
import {
  instantiateTemplate,
  savePaperAsTemplate,
  deleteUserTemplate,
  templatesByGroup,
  gradeTreeTemplates,
  TEMPLATE_GROUPS,
  type PaperTemplate,
  type TemplateGroup,
} from './utils/templates'
import {
  loadFragmentTemplates,
  saveSelectionAsFragment,
  deleteFragmentTemplate,
  insertFragmentIntoPaper,
  createBlankCanvasPaper,
  groupBoxes,
  expandSelectionWithGroups,
  ensureCanvas,
  createTextBox,
  type FragmentTemplate,
} from './utils/canvas-templates'

const store = usePaperStore()
const previewRef = ref<{
  getPagination?: () => { measuredPx: Record<string, number>; heightsMm: Record<string, number>; pages: string[][] }
  measureHeights?: () => Promise<void>
  addCanvasTextBox?: (pageIndex?: number) => unknown
  deleteSelectedCanvasBoxes?: () => void
  canvasMarqueeMode?: { value: boolean }
  getCanvasSelection?: () => string[]
  promoteFlowToCanvas?: (forceRemeasure?: boolean) => Promise<void>
  capturePagesForExport?: () => Promise<Array<{ png: Uint8Array; widthPx: number; heightPx: number }>>
} | null>(null)
const { paper, selected } = storeToRefs(store)
const editorOpen = ref(false)
const status = ref('')
const opChoices: Operator[] = ['+', '-', '×', '÷']
const mental = reactive<{
  min: number
  max: number
  count: number
  columns: number
  chainRatio: number
  mode: MentalMode
  ops: Operator[]
  requireCarry: boolean | null
  requireBorrow: boolean | null
  mulMax: number
}>({
  min: 0,
  max: 20,
  count: 12,
  columns: 4,
  chainRatio: 0.4,
  mode: 'fill',
  ops: ['+', '-'],
  requireCarry: null,
  requireBorrow: null,
  mulMax: 9,
})
const fontOptions = ref<string[]>([...FALLBACK_FONTS])
const grouped = ref(templatesByGroup())
const gradeTree = ref(gradeTreeTemplates())
const templateGroups = TEMPLATE_GROUPS
const fragmentTemplates = ref<FragmentTemplate[]>(loadFragmentTemplates())
const canvasSelection = ref<string[]>([])
const marqueeMode = ref(false)

function refreshFragments() {
  fragmentTemplates.value = loadFragmentTemplates()
}

function onCanvasSelect(ids: string[]) {
  canvasSelection.value = ids
}

function onCanvasChange() {
  canvasSelection.value = previewRef.value?.getCanvasSelection?.() || canvasSelection.value
}

function addTextBox() {
  previewRef.value?.addCanvasTextBox?.(0)
  flash('已添加文本框：可拖动位置、拖角缩放，双击编辑')
}

function addImageBox() {
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = 'image/png,image/jpeg,image/gif,image/bmp,image/webp'
  input.onchange = async () => {
    const file = input.files?.[0]
    if (!file) return
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result || ''))
      reader.onerror = () => reject(reader.error)
      reader.readAsDataURL(file)
    })
    ensureCanvas(paper.value)
    const box = createTextBox({
      kind: 'image',
      content: '',
      imageDataUrl: dataUrl,
      pageIndex: 0,
      x: 60,
      y: 80,
      width: 220,
      height: 160,
      style: { showBorder: true },
    })
    paper.value.canvasBoxes!.push(box)
    paper.value.meta.canvasLayout = true
    canvasSelection.value = [box.id]
    flash('已添加图片文本框')
  }
  input.click()
}

function addSvgBox() {
  const sample = '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="80" viewBox="0 0 120 80"><rect x="10" y="10" width="100" height="60" fill="none" stroke="#333" stroke-width="2"/><text x="60" y="48" text-anchor="middle" font-size="14">图形</text></svg>'
  const raw = prompt('粘贴 SVG 标记（可直接回车使用示例方框）', sample)
  if (raw == null) return
  const svg = raw.trim() || sample
  ensureCanvas(paper.value)
  const box = createTextBox({
    kind: 'svg',
    content: '',
    svg,
    pageIndex: 0,
    x: 80,
    y: 100,
    width: 160,
    height: 100,
    style: { showBorder: true },
  })
  paper.value.canvasBoxes!.push(box)
  paper.value.meta.canvasLayout = true
  canvasSelection.value = [box.id]
  flash('已添加矢量文本框')
}

function toggleMarqueeMode() {
  marqueeMode.value = !marqueeMode.value
  if (previewRef.value?.canvasMarqueeMode) {
    previewRef.value.canvasMarqueeMode.value = marqueeMode.value
  }
  flash(marqueeMode.value ? '框选模式：在画布空白处拖动选框' : '已退出框选模式')
}

function groupSelection() {
  const ids = expandSelectionWithGroups(paper.value, canvasSelection.value)
  if (ids.length < 2) {
    flash('请至少选中 2 个文本框再组合')
    return
  }
  const gid = groupBoxes(paper.value, ids)
  if (gid) {
    canvasSelection.value = ids
    flash('已组合选中文本框')
  }
}

function saveSelectionAsMyTemplate() {
  const ids = new Set(expandSelectionWithGroups(paper.value, canvasSelection.value))
  const boxes = (paper.value.canvasBoxes || []).filter((b) => ids.has(b.id))
  if (!boxes.length) {
    flash('请先选中画布上的文本框')
    return
  }
  const name = prompt('模板名称', '我的文本框模板')
  if (!name) return
  const tpl = saveSelectionAsFragment(name, '用户设计的文本框组合', boxes)
  if (tpl) {
    refreshFragments()
    flash(`已保存到「我的模板」：${tpl.name}`)
  }
}

function insertFragment(ft: FragmentTemplate) {
  insertFragmentIntoPaper(paper.value, ft, { pageIndex: 0, offsetX: 24 })
  flash(`已插入模板「${ft.name}」（未替换当前试卷）`)
}

function removeFragment(id: string) {
  if (!confirm('删除该「我的模板」？')) return
  deleteFragmentTemplate(id)
  refreshFragments()
}

function startBlankCanvas() {
  if ((paper.value.blocks.length || (paper.value.canvasBoxes?.length ?? 0)) && !confirm('打开空白画布？（将清空当前试卷）')) return
  store.setPaper(createBlankCanvasPaper('空白画布'))
  canvasSelection.value = []
  flash('空白画布：用「＋ 文本框」自行设计，保存选中为「我的模板」')
}

function ensurePaperChrome() {
  if (!paper.value.meta.chrome) {
    paper.value.meta.chrome = createDefaultChrome()
  }
}
ensurePaperChrome()

const chrome = computed({
  get(): PaperChrome {
    ensurePaperChrome()
    return paper.value.meta.chrome!
  },
  set(v: PaperChrome) {
    paper.value.meta.chrome = v
  },
})

const pinyinTargetOptions = PINYIN_TARGET_OPTIONS

function ensurePinyinTargets() {
  if (paper.value.meta.showPinyin && (!paper.value.meta.pinyinTargets || paper.value.meta.pinyinTargets.length === 0)) {
    paper.value.meta.pinyinTargets = [...DEFAULT_PINYIN_TARGETS]
  }
}

function isPinyinTargetOn(id: PinyinTarget): boolean {
  ensurePinyinTargets()
  const t = paper.value.meta.pinyinTargets || DEFAULT_PINYIN_TARGETS
  if (id === 'all') return t.includes('all')
  return t.includes('all') || t.includes(id)
}

function togglePinyinTarget(id: PinyinTarget, on: boolean) {
  ensurePinyinTargets()
  let t = [...(paper.value.meta.pinyinTargets || DEFAULT_PINYIN_TARGETS)]
  if (id === 'all') {
    paper.value.meta.pinyinTargets = on ? ['all'] : [...DEFAULT_PINYIN_TARGETS]
    return
  }
  t = t.filter((x) => x !== 'all')
  if (on && !t.includes(id)) t.push(id)
  if (!on) t = t.filter((x) => x !== id)
  if (t.length === 0) t = [...DEFAULT_PINYIN_TARGETS]
  paper.value.meta.pinyinTargets = t
}

function toggleOp(op: Operator, on: boolean) {
  if (on && !mental.ops.includes(op)) mental.ops.push(op)
  if (!on) mental.ops = mental.ops.filter((x) => x !== op)
  if (!mental.ops.length) mental.ops = ['+']
}

const selectedTitleKey = computed(() =>
  selected.value ? fieldRangeKey('block', selected.value.id, 'title') : '',
)
const selectedStemKey = computed(() =>
  selected.value ? fieldRangeKey('block', selected.value.id, 'stem') : '',
)

function rangeInputFor(key: string): string {
  if (!key) return ''
  const ranges = getFieldRanges(paper.value.meta, key)
  if (ranges === undefined) return ''
  if (ranges.length === 0) return 'none'
  return formatRangeInput(ranges)
}

function onRangeInput(key: string, raw: string, text: string) {
  if (!key) return
  const v = raw.trim()
  if (!v) {
    setFieldRanges(paper.value.meta, key, undefined)
    return
  }
  if (v === 'none' || v === '-' || v === 'off') {
    setFieldRanges(paper.value.meta, key, [])
    return
  }
  setFieldRanges(paper.value.meta, key, parseRangeInput(v, [...text].length))
}

watch(
  () => paper.value.meta.showPinyin,
  (on) => {
    if (on) ensurePinyinTargets()
  },
)

watch(
  () => paper.value.meta,
  () => ensurePaperChrome(),
  { deep: true },
)

function flash(m: string) {
  status.value = m
  setTimeout(() => {
    if (status.value === m) status.value = ''
  }, 3200)
}

function refreshTemplates() {
  grouped.value = templatesByGroup()
  gradeTree.value = gradeTreeTemplates()
  refreshFragments()
}

async function loadFonts() {
  try {
    if (window.electronAPI?.listFonts) {
      const res = await window.electronAPI.listFonts()
      if (res.fonts?.length) {
        const preferred = FALLBACK_FONTS.filter((f) => res.fonts.includes(f) || res.fonts.some((x) => x.includes(f)))
        fontOptions.value = [...new Set([...preferred, ...FALLBACK_FONTS, ...res.fonts])].slice(0, 200)
        return
      }
    }
  } catch {
    /* ignore */
  }
  fontOptions.value = [...FALLBACK_FONTS]
}

function add(kind: string) {
  const seed = Date.now()
  let b: PaperBlock | null = null
  switch (kind) {
    case 'mental':
      b = createMentalBlock({
        min: mental.min,
        max: mental.max,
        count: mental.count,
        columns: mental.columns,
        chainRatio: mental.mode === 'fill' ? mental.chainRatio : 0,
        mode: mental.mode,
        ops: [...mental.ops],
        requireCarry: mental.requireCarry,
        requireBorrow: mental.requireBorrow,
        mulMax: mental.mulMax,
        seed,
        dedupe: true,
      })
      break
    case 'train':
      b = createTrainBlock({ seed })
      break
    case 'connect':
      b = createConnectBlock({ seed })
      break
    case 'solids':
      b = generateSolidsBlock({ seed })
      break
    case 'match':
      b = generateBlocksMatchBlock({ seed })
      break
    case 'compose':
      b = generateComposeBlock({ seed })
      break
    case 'pack':
      b = generatePackagingBlock({ seed })
      break
    case 'pattern':
      b = generatePatternBlock({ seed })
      break
    case 'layers':
      b = generateBlocksLayersBlock({ seed })
      break
    case 'bconnect':
      b = generateBlocksConnectBlock({ seed })
      break
    case 'blocks':
      b = createBlocksBlock({ seed, count: 5, minCubes: 4, maxCubes: 10 })
      break
    case 'add':
      b = generateBlocksAddBlock({ seed })
      break
    case 'custom':
      b = createCustomBlock({
        title: '自定义题目',
        stem: '请根据图意或题意作答。',
        score: 10,
      })
      break
  }
  if (b) {
    store.pushBlock(b)
    flash('已加入题块')
    if (kind === 'custom') {
      store.selectedId = b.id
      editorOpen.value = true
    }
  }
}

function addCustomToSection(sectionId: string) {
  const b = createCustomBlock({
    title: '自定义题目',
    stem: '',
    score: 5,
  })
  store.pushBlock(b, sectionId)
  store.selectedId = b.id
  editorOpen.value = true
  flash('已在大题中加入自定义题')
}

function removeSec(id: string) {
  if (!confirm('删除该大题分组？题块仍会保留在试卷中。')) return
  store.removeSection(id, false)
}

function sectionIdOf(blockId: string): string {
  return paper.value.sections?.find((s) => s.blockIds.includes(blockId))?.id || ''
}

function onMoveToSection(blockId: string, sectionId: string) {
  if (!sectionId) {
    if (paper.value.sections) {
      for (const s of paper.value.sections) s.blockIds = s.blockIds.filter((x) => x !== blockId)
    }
    return
  }
  store.attachBlockToSection(blockId, sectionId)
}

function remove(id: string) {
  store.removeBlock(id)
}

function onReorder(blocks: PaperBlock[]) {
  store.reorderBlocks(blocks)
}

function openEditor(id: string) {
  store.selectedId = id
  editorOpen.value = true
}

function onEditorSave(next: PaperBlock) {
  store.replaceBlock(next.id, next)
  editorOpen.value = false
  flash('题目已更新')
}

function regen(id: string) {
  const idx = paper.value.blocks.findIndex((b) => b.id === id)
  if (idx < 0) return
  const b = paper.value.blocks[idx]
  const seed = Date.now()
  let next: PaperBlock | null = null
  switch (b.type) {
    case 'mental':
      next = regenerateMentalBlock(b, seed)
      break
    case 'train':
      next = regenerateTrainBlock(b, seed)
      break
    case 'connect':
      next = regenerateConnectBlock(b, seed)
      break
    case 'solids':
      next = { ...generateSolidsBlock({ seed, title: b.title, score: b.score, pinyin: b.pinyin }), id: b.id }
      break
    case 'blocks-match':
      next = { ...generateBlocksMatchBlock({ seed, title: b.title, score: b.score, mode: b.config.mode }), id: b.id }
      break
    case 'compose':
      next = { ...generateComposeBlock({ seed, title: b.title, score: b.score }), id: b.id }
      break
    case 'packaging':
      next = { ...generatePackagingBlock({ seed, title: b.title, score: b.score }), id: b.id }
      break
    case 'pattern':
      next = { ...generatePatternBlock({ seed, title: b.title, score: b.score }), id: b.id }
      break
    case 'blocks-layers':
      next = { ...generateBlocksLayersBlock({ seed, title: b.title, score: b.score }), id: b.id }
      break
    case 'blocks-connect':
      next = { ...generateBlocksConnectBlock({ seed, title: b.title, score: b.score }), id: b.id }
      break
    case 'blocks':
      next = regenerateBlocksBlock(b, seed)
      break
    case 'blocks-add':
      next = { ...generateBlocksAddBlock({ seed, title: b.title, score: b.score }), id: b.id }
      break
    case 'custom':
      flash('自定义题请用编辑面板或页面内输入框修改')
      return
  }
  if (next) {
    next.stem = b.stem
    next.layout = b.layout
    store.replaceBlock(id, next)
    flash('已重新生成')
  }
}

function loadGrade1Lower() {
  if (paper.value.blocks.length && !confirm('将替换当前试卷，继续？')) return
  const doc = buildGrade1LowerFinal()
  store.setPaper(doc)
  flash('已载入一年级下册期末练习（一）')
}
function newPaper() {
  if (paper.value.blocks.length && !confirm('清空当前试卷？')) return
  store.setPaper(createEmptyPaper())
}
function applyTemplate(tpl: PaperTemplate) {
  if (paper.value.blocks.length && !confirm(`应用模板「${tpl.name}」并替换当前试卷？`)) return
  store.setPaper(instantiateTemplate(tpl))
  flash(`已应用模板：${tpl.name}`)
}
function saveCurrentAsTemplate() {
  const name = prompt('模板名称', paper.value.meta.title || '我的模板')
  if (!name) return
  const group = (prompt('分组：计算 / 图形与几何 / 观察物体/积木 / 找规律 / 综合卷', '综合卷') ||
    '综合卷') as TemplateGroup
  savePaperAsTemplate(name, '用户保存', paper.value, TEMPLATE_GROUPS.includes(group) ? group : '综合卷')
  refreshTemplates()
  flash('模板已保存')
}
function removeTemplate(id: string) {
  if (!confirm('删除该模板？')) return
  deleteUserTemplate(id)
  refreshTemplates()
}

async function savePaper() {
  const json = JSON.stringify(paper.value, null, 2)
  if (window.electronAPI?.savePaper) {
    const res = await window.electronAPI.savePaper(json, `${paper.value.meta.title || '试卷'}.json`)
    if (!res.canceled) flash(res.ok ? `已保存：${res.path}` : `失败：${res.error}`)
    return
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }))
  a.download = `${paper.value.meta.title || '试卷'}.json`
  a.click()
}
async function openPaper() {
  if (window.electronAPI?.openPaper) {
    const res = await window.electronAPI.openPaper()
    if (res.canceled || !res.content) return
    const doc = JSON.parse(res.content)
    if (!doc.meta.chrome) doc.meta.chrome = createDefaultChrome()
    store.setPaper(doc)
    flash(`已打开：${res.path}`)
    return
  }
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = '.json'
  input.onchange = async () => {
    const f = input.files?.[0]
    if (f) {
      const doc = JSON.parse(await f.text())
      if (!doc.meta.chrome) doc.meta.chrome = createDefaultChrome()
      store.setPaper(doc)
      flash(`已打开：${f.name}`)
    }
  }
  input.click()
}

async function exportPdf() {
  if (window.electronAPI?.exportPdf) {
    const res = await window.electronAPI.exportPdf(`${paper.value.meta.title || '试卷'}.pdf`)
    if (!res.canceled) flash(res.ok ? `PDF：${res.path}` : `失败：${res.error}`)
    return
  }
  window.print()
}

async function exportWord() {
  try {
    // 与预览实测分页对齐（含大题/小题标题高度）
    await previewRef.value?.measureHeights?.()
    // 画布布局：重新按 DOM 实测（含选项文字宽），避免选项互叠
    if (paper.value.meta.canvasLayout) {
      await previewRef.value?.promoteFlowToCanvas?.(true)
    }
    const pag = previewRef.value?.getPagination?.()
    let pageImages: Array<{ png: Uint8Array; widthPx: number; heightPx: number }> | undefined
    if (paper.value.meta.canvasLayout) {
      pageImages = await previewRef.value?.capturePagesForExport?.()
      if (!pageImages?.length) {
        throw new Error('画布整页截图失败：无法导出与预览一致的 Word（已禁用有叠字风险的文本框回退）')
      }
    }
    const blob = await exportPaperToDocxBlob(paper.value, {
      ...(pag
        ? { measuredHeightsPx: pag.measuredPx, pageBlockIds: pag.pages, heightsMm: pag.heightsMm }
        : {}),
      ...(pageImages && pageImages.length ? { pageImages } : {}),
    })
    const name = `${paper.value.meta.title || '试卷'}.docx`
    if (window.electronAPI?.saveBinary) {
      const bytes = new Uint8Array(await blob.arrayBuffer())
      let s = ''
      for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i])
      const res = await window.electronAPI.saveBinary(btoa(s), name, [{ name: 'Word', extensions: ['docx'] }])
      if (!res.canceled) flash(res.ok ? `Word：${res.path}` : `失败：${res.error}`)
      return
    }
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = name
    a.click()
  } catch (e) {
    flash(`Word 失败：${e}`)
  }
}

function onKey(e: KeyboardEvent) {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
    e.preventDefault()
    if (e.shiftKey) store.redo()
    else store.undo()
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
    e.preventDefault()
    store.redo()
  }
}

onMounted(() => {
  loadFonts()
  refreshTemplates()
  window.addEventListener('keydown', onKey)
  if (!paper.value.blocks.length) {
    store.setPaper(buildGrade1LowerFinal(20261212))
  }
})
onUnmounted(() => window.removeEventListener('keydown', onKey))
</script>

<style scoped>
.app { display:flex; flex-direction:column; height:100vh; font-family: "Microsoft YaHei", sans-serif; }
.topbar { display:flex; align-items:center; gap:12px; padding:8px 12px; background:#1b5e20; color:#fff; flex-wrap:wrap; }
.brand .ver { margin-left:8px; opacity:.85; font-size:12px; }
.actions { display:flex; gap:6px; flex-wrap:wrap; }
.actions button, .panel button, .wordbar button { padding:6px 10px; border:1px solid #c5c5c5; background:#fff; border-radius:6px; cursor:pointer; font-size:13px; }
.actions button.primary, .panel button.primary { background:#2e7d32; color:#fff; border-color:#2e7d32; }
.actions button:disabled { opacity:.45; cursor:not-allowed; }
.status { margin-left:auto; font-size:13px; color:#c8e6c9; }
.wordbar { display:flex; gap:10px; align-items:center; padding:6px 12px; background:#f1f8e9; border-bottom:1px solid #c5e1a5; flex-wrap:wrap; font-size:13px; }
.wordbar select, .wordbar input { padding:2px 4px; }
.layout { flex:1; display:flex; min-height:0; }
.panel { width:280px; padding:10px; background:#fafafa; overflow:auto; border-right:1px solid #e0e0e0; }
.right { border-right:none; border-left:1px solid #e0e0e0; width:300px; }
.center { flex:1; overflow:auto; background:#cfd8dc; }
.panel h3 { margin:8px 0; font-size:14px; }
.mt { margin-top:16px!important; }
.panel h4 { margin:8px 0 4px; font-size:12px; color:#555; }
.add-btn { width:100%; margin:3px 0; background:#e8f5e9!important; border-color:#a5d6a7!important; text-align:left; }
.add-btn.unit { background:#fff8e1!important; border-color:#ffe082!important; font-size:12px; }
.add-btn.custom { background:#e3f2fd!important; border-color:#90caf9!important; font-weight:600; }
.gen-card { background:#fff; border:1px solid #e0e0e0; border-radius:8px; padding:8px; margin:8px 0; }
.nested { margin:4px 0 4px 6px; }
.units { margin-top:4px; }
.field { display:flex; flex-direction:column; gap:4px; margin:6px 0; font-size:13px; }
.field.check { flex-direction:row; align-items:center; gap:8px; }
.field input, .field select, .field textarea { padding:4px 6px; border:1px solid #ccc; border-radius:4px; }
.row2 { display:grid; grid-template-columns:1fr 1fr; gap:6px; font-size:13px; }
.row2 input, .row3 input, .row2 select { width:100%; box-sizing:border-box; padding:4px; border:1px solid #ccc; border-radius:4px; }
.row3 { display:grid; grid-template-columns:1fr 1fr 1fr; gap:4px; margin-bottom:6px; }
.ops { display:flex; gap:8px; flex-wrap:wrap; margin:6px 0; }
.sep { color:#bbb; margin:0 4px; }
.primary-lite { background:#e3f2fd; border-color:#90caf9; }
button.on { background:#1976d2; color:#fff; border-color:#1565c0; }
.hint { font-size:12px; color:#777; }
.danger { color:#c62828!important; }
.tiny { padding:2px 6px!important; font-size:12px!important; }
.tpl-row { display:flex; gap:4px; align-items:center; }
.tpl-row .add-btn { flex:1; }
.pinyin-targets { display:flex; flex-direction:column; gap:2px; margin:4px 0 8px; padding:6px 8px; background:#f7f7f7; border-radius:6px; }
.pinyin-targets .tiny { font-size:12px; margin:0; }
.sec-row { display:grid; grid-template-columns:1fr 48px auto auto auto auto; gap:4px; align-items:center; margin:4px 0; }
.sec-title { width:100%; padding:3px 4px; border:1px solid #ccc; border-radius:4px; font-size:12px; }
.sec-score { width:100%; padding:3px 4px; border:1px solid #ccc; border-radius:4px; font-size:12px; }
</style>
