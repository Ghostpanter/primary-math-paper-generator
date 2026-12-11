<template>
  <div class="app">
    <header class="topbar">
      <div class="brand"><strong>小学数学试卷生成器</strong><span class="ver">v1.2.1</span></div>
      <div class="actions">
        <button type="button" @click="loadSample">载入一年级参考卷</button>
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
    <div class="layout">
      <aside class="left panel">
        <h3>参考卷题型</h3>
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
            <label>最大 <input v-model.number="mental.max" type="number" /></label>
            <label>题量 <input v-model.number="mental.count" type="number" /></label>
          </div>
          <div class="row2">
            <label>列数 <input v-model.number="mental.columns" type="number" /></label>
            <label>连加连减比 <input v-model.number="mental.chainRatio" type="number" min="0" max="1" step="0.1" /></label>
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
        <h3 class="mt">按课程内容 · 考卷模型</h3>
        <details v-for="g in templateGroups" :key="g" class="gen-card" :open="g === '综合卷' || g === '计算'">
          <summary>{{ g }}（{{ grouped[g]?.length || 0 }}）</summary>
          <div v-for="tpl in grouped[g]" :key="tpl.id" class="tpl-row">
            <button type="button" class="add-btn" @click="applyTemplate(tpl)">{{ tpl.name }}</button>
            <button v-if="!tpl.builtin" type="button" class="danger tiny" @click="removeTemplate(tpl.id)">删</button>
          </div>
        </details>
        <button type="button" @click="saveCurrentAsTemplate">保存当前为模板</button>
      </aside>
      <main class="center">
        <PaperPreview
          :paper="paper"
          @select="store.selectedId = $event"
          @edit="openEditor"
          @regen="regen"
          @remove="remove"
          @reorder="onReorder"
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
import type { PaperBlock, MentalMode, PaperChrome, PinyinTarget } from './types/paper'
import { createEmptyPaper, FALLBACK_FONTS, createDefaultChrome, ensureChrome } from './types/paper'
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
import { buildReferenceSamplePaper } from './generators/sample-paper'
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
  TEMPLATE_GROUPS,
  type PaperTemplate,
  type TemplateGroup,
} from './utils/templates'

const store = usePaperStore()
const { paper, selected } = storeToRefs(store)
const editorOpen = ref(false)
const status = ref('')
const mental = reactive<{ max: number; count: number; columns: number; chainRatio: number; mode: MentalMode }>({
  max: 10,
  count: 12,
  columns: 4,
  chainRatio: 0.4,
  mode: 'fill',
})
const fontOptions = ref<string[]>([...FALLBACK_FONTS])
const grouped = ref(templatesByGroup())
const templateGroups = TEMPLATE_GROUPS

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
  setTimeout(() => { if (status.value === m) status.value = '' }, 3200)
}

function refreshTemplates() {
  grouped.value = templatesByGroup()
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
        max: mental.max,
        count: mental.count,
        columns: mental.columns,
        chainRatio: mental.mode === 'fill' ? mental.chainRatio : 0,
        mode: mental.mode,
        ops: ['+', '-'],
        min: 0,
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
    case 'mental': next = regenerateMentalBlock(b, seed); break
    case 'train': next = regenerateTrainBlock(b, seed); break
    case 'connect': next = regenerateConnectBlock(b, seed); break
    case 'solids': next = { ...generateSolidsBlock({ seed, title: b.title, score: b.score, pinyin: b.pinyin }), id: b.id }; break
    case 'blocks-match': next = { ...generateBlocksMatchBlock({ seed, title: b.title, score: b.score, mode: b.config.mode }), id: b.id }; break
    case 'compose': next = { ...generateComposeBlock({ seed, title: b.title, score: b.score }), id: b.id }; break
    case 'packaging': next = { ...generatePackagingBlock({ seed, title: b.title, score: b.score }), id: b.id }; break
    case 'pattern': next = { ...generatePatternBlock({ seed, title: b.title, score: b.score }), id: b.id }; break
    case 'blocks-layers': next = { ...generateBlocksLayersBlock({ seed, title: b.title, score: b.score }), id: b.id }; break
    case 'blocks-connect': next = { ...generateBlocksConnectBlock({ seed, title: b.title, score: b.score }), id: b.id }; break
    case 'blocks': next = regenerateBlocksBlock(b, seed); break
    case 'blocks-add': next = { ...generateBlocksAddBlock({ seed, title: b.title, score: b.score }), id: b.id }; break
    case 'custom':
      flash('自定义题请用编辑面板修改')
      return
  }
  if (next) {
    next.stem = b.stem
    next.layout = b.layout
    store.replaceBlock(id, next)
    flash('已重新生成')
  }
}

function loadSample() {
  if (paper.value.blocks.length && !confirm('将替换当前试卷，继续？')) return
  const doc = buildReferenceSamplePaper()
  doc.meta.chrome = createDefaultChrome()
  store.setPaper(doc)
  flash('已载入一年级参考卷')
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
  const group = (prompt('分组：计算 / 图形与几何 / 观察物体/积木 / 找规律 / 综合卷', '综合卷') || '综合卷') as TemplateGroup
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
    const blob = await exportPaperToDocxBlob(paper.value)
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
  const mod = e.ctrlKey || e.metaKey
  if (!mod) return
  const key = e.key.toLowerCase()
  if (key === 'z' && !e.shiftKey) {
    e.preventDefault()
    if (store.canUndo) store.undo()
  } else if (key === 'y' || (key === 'z' && e.shiftKey)) {
    e.preventDefault()
    if (store.canRedo) store.redo()
  }
}

onMounted(() => {
  loadFonts()
  ensureChrome(paper.value.meta)
  ensurePaperChrome()
  window.addEventListener('keydown', onKey)
})
onUnmounted(() => window.removeEventListener('keydown', onKey))

</script>

<style scoped>
.app{height:100vh;display:flex;flex-direction:column;background:#eceff1}
.topbar{display:flex;align-items:center;gap:12px;padding:8px 12px;background:#fff;border-bottom:1px solid #ddd;flex-wrap:wrap}
.brand{display:flex;gap:8px;align-items:baseline}.ver{color:#888;font-size:12px}
.actions{display:flex;gap:6px;flex-wrap:wrap}
.actions button,.panel button{padding:6px 10px;border:1px solid #c5c5c5;background:#fff;border-radius:6px;cursor:pointer;font-size:13px}
.actions button.primary,.panel button.primary{background:#2e7d32;color:#fff;border-color:#2e7d32}
.actions button:disabled{opacity:.45;cursor:not-allowed}
.status{margin-left:auto;font-size:13px;color:#1565c0}
.layout{flex:1;display:flex;min-height:0}
.panel{width:270px;padding:10px;background:#fafafa;overflow:auto;border-right:1px solid #e0e0e0}
.right{border-right:none;border-left:1px solid #e0e0e0;width:280px}
.center{flex:1;overflow:auto;background:#cfd8dc}
.panel h3{margin:8px 0;font-size:14px}.mt{margin-top:16px!important}
.panel h4{margin:8px 0 4px;font-size:12px;color:#555}
.add-btn{width:100%;margin:3px 0;background:#e8f5e9!important;border-color:#a5d6a7!important;text-align:left}
.add-btn.custom{background:#e3f2fd!important;border-color:#90caf9!important;font-weight:600}
.gen-card{background:#fff;border:1px solid #e0e0e0;border-radius:8px;padding:8px;margin:8px 0}
.field{display:flex;flex-direction:column;gap:4px;margin:6px 0;font-size:13px}
.field.check{flex-direction:row;align-items:center;gap:8px}
.field input,.field select,.field textarea{padding:4px 6px;border:1px solid #ccc;border-radius:4px}
.row2{display:grid;grid-template-columns:1fr 1fr;gap:6px;font-size:13px}
.row2 input,.row3 input{width:100%;box-sizing:border-box;padding:4px;border:1px solid #ccc;border-radius:4px}
.row3{display:grid;grid-template-columns:1fr 1fr 1fr;gap:4px;margin-bottom:6px}
.hint{font-size:12px;color:#777}.danger{color:#c62828!important}
.tiny{padding:2px 6px!important;font-size:12px!important}
.tpl-row{display:flex;gap:4px;align-items:center}
.tpl-row .add-btn{flex:1}
.pinyin-targets { display:flex; flex-direction:column; gap:2px; margin:4px 0 8px; padding:6px 8px; background:#f7f7f7; border-radius:6px; }
.pinyin-targets .tiny { font-size:12px; margin:0; }
</style>
