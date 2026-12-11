<template>
  <div class="app">
    <header class="topbar">
      <div class="brand"><strong>小学数学试卷生成器</strong><span class="ver">v1.2.0</span></div>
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
        <h3 class="mt">模板库</h3>
        <div v-for="tpl in templates" :key="tpl.id" class="tpl-row">
          <button type="button" class="add-btn" @click="applyTemplate(tpl)">{{ tpl.name }}</button>
          <button v-if="!tpl.builtin" type="button" class="danger tiny" @click="removeTemplate(tpl.id)">删</button>
        </div>
        <button type="button" @click="saveCurrentAsTemplate">保存当前为模板</button>
      </aside>
      <main class="center">
        <PaperPreview
          :paper="paper"
          @select="store.selectedId = $event"
          @edit="(id) => { store.selectedId = id; editorOpen = true }"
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
        <label class="field check"><input v-model="paper.meta.showPinyin" type="checkbox" /> 显示大题拼音（默认关闭）</label>
        <label class="field check"><input v-model="paper.meta.teacherEdition" type="checkbox" /> 教师卷（行内答案）</label>
        <label class="field check"><input v-model="paper.meta.showAnswerPage" type="checkbox" /> 附答案页</label>
        <template v-if="selected">
          <h3 class="mt">当前题块</h3>
          <label class="field">标题 <input v-model="selected.title" /></label>
          <label class="field">拼音 <input v-model="selected.pinyin" :disabled="!paper.meta.showPinyin" placeholder="开启拼音后自动用声调注音" /></label>
          <label class="field">分值 <input v-model.number="selected.score" type="number" /></label>
          <p class="hint">{{ selected.type }}</p>
          <button type="button" @click="regen(selected.id)">重新生成</button>
          <button type="button" class="danger" @click="remove(selected.id)">删除</button>
        </template>
      </aside>
    </div>
    <div v-if="editorOpen && selected" class="modal-mask" @click.self="editorOpen = false">
      <div class="modal">
        <h3>编辑</h3>
        <label class="field">标题 <input v-model="selected.title" /></label>
        <label class="field">分值 <input v-model.number="selected.score" type="number" /></label>
        <div v-if="selected.type === 'mental'" class="item-list">
          <div v-for="(it, idx) in selected.items" :key="it.id" class="edit-row">
            <span>{{ idx + 1 }}.</span>
            <input v-model="it.text" />
            <input v-model="it.answer" class="ans" />
          </div>
        </div>
        <div class="modal-actions"><button type="button" @click="editorOpen = false">完成</button></div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, reactive, ref } from 'vue'
import { storeToRefs } from 'pinia'
import PaperPreview from './components/PaperPreview.vue'
import type { PaperBlock, MentalMode } from './types/paper'
import { createEmptyPaper, FALLBACK_FONTS } from './types/paper'
import { createMentalBlock, regenerateMentalBlock } from './generators/mental-math'
import { createTrainBlock, regenerateTrainBlock } from './generators/train'
import { createConnectBlock, regenerateConnectBlock } from './generators/connect'
import { createBlocksBlock, regenerateBlocksBlock } from './generators/blocks'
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
import { usePaperStore } from './stores/paper'
import {
  listAllTemplates,
  instantiateTemplate,
  savePaperAsTemplate,
  deleteUserTemplate,
  type PaperTemplate,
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
const templates = ref<PaperTemplate[]>(listAllTemplates())

function flash(m: string) {
  status.value = m
  setTimeout(() => { if (status.value === m) status.value = '' }, 3200)
}

function refreshTemplates() {
  templates.value = listAllTemplates()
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
  }
  if (b) {
    store.pushBlock(b)
    flash('已加入题块')
  }
}

function remove(id: string) {
  store.removeBlock(id)
}

function onReorder(blocks: PaperBlock[]) {
  store.reorderBlocks(blocks)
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
  }
  if (next) {
    store.replaceBlock(id, next)
    flash('已重新生成')
  }
}

function loadSample() {
  if (paper.value.blocks.length && !confirm('将替换当前试卷，继续？')) return
  store.setPaper(buildReferenceSamplePaper())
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
  savePaperAsTemplate(name, '用户保存', paper.value)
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
    store.setPaper(JSON.parse(res.content))
    flash(`已打开：${res.path}`)
    return
  }
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = '.json'
  input.onchange = async () => {
    const f = input.files?.[0]
    if (f) store.setPaper(JSON.parse(await f.text()))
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
  window.addEventListener('keydown', onKey)
})
onUnmounted(() => window.removeEventListener('keydown', onKey))

</script>

<style scoped>
.app{height:100vh;display:flex;flex-direction:column;background:#eceff1}
.topbar{display:flex;align-items:center;gap:12px;padding:8px 12px;background:#fff;border-bottom:1px solid #ddd;flex-wrap:wrap}
.brand{display:flex;gap:8px;align-items:baseline}.ver{color:#888;font-size:12px}
.actions{display:flex;gap:6px;flex-wrap:wrap}
.actions button,.panel button,.modal button{padding:6px 10px;border:1px solid #c5c5c5;background:#fff;border-radius:6px;cursor:pointer;font-size:13px}
.actions button.primary{background:#2e7d32;color:#fff;border-color:#2e7d32}
.actions button:disabled{opacity:.45;cursor:not-allowed}
.status{margin-left:auto;font-size:13px;color:#1565c0}
.layout{flex:1;display:flex;min-height:0}
.panel{width:250px;padding:10px;background:#fafafa;overflow:auto;border-right:1px solid #e0e0e0}
.right{border-right:none;border-left:1px solid #e0e0e0}
.center{flex:1;overflow:auto;background:#cfd8dc}
.panel h3{margin:8px 0;font-size:14px}.mt{margin-top:16px!important}
.add-btn{width:100%;margin:3px 0;background:#e8f5e9!important;border-color:#a5d6a7!important;text-align:left}
.gen-card{background:#fff;border:1px solid #e0e0e0;border-radius:8px;padding:8px;margin:8px 0}
.field{display:flex;flex-direction:column;gap:4px;margin:6px 0;font-size:13px}
.field.check{flex-direction:row;align-items:center;gap:8px}
.field input,.field select,.edit-row input{padding:4px 6px;border:1px solid #ccc;border-radius:4px}
.row2{display:grid;grid-template-columns:1fr 1fr;gap:6px;font-size:13px}
.row2 input{width:100%;box-sizing:border-box;padding:4px;border:1px solid #ccc;border-radius:4px}
.hint{font-size:12px;color:#777}.danger{color:#c62828!important}
.tiny{padding:2px 6px!important;font-size:12px!important}
.tpl-row{display:flex;gap:4px;align-items:center}
.tpl-row .add-btn{flex:1}
.modal-mask{position:fixed;inset:0;background:rgba(0,0,0,.35);display:flex;align-items:center;justify-content:center;z-index:50}
.modal{background:#fff;width:min(560px,92vw);max-height:80vh;overflow:auto;border-radius:10px;padding:16px}
.edit-row{display:flex;gap:6px;margin:4px 0;align-items:center}.edit-row input{flex:1}.edit-row .ans{width:72px;flex:none}
.modal-actions{text-align:right;margin-top:12px}
</style>
