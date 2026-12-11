<template>
  <div class="modal-mask" @click.self="$emit('close')">
    <div class="modal">
      <h3>编辑题目 · {{ block.type }}</h3>

      <div class="grid2">
        <label class="field">标题 <input v-model="local.title" /></label>
        <label class="field">分值 <input v-model.number="local.score" type="number" /></label>
      </div>
      <label class="field">拼音备注 <input v-model="local.pinyin" placeholder="可选备注" /></label>
      <label class="field">题干说明
        <textarea v-model="local.stem" rows="2" placeholder="显示在标题下方的说明文字" />
      </label>
      <div class="grid2">
        <label class="field">标题拼音区间
          <input v-model="titleRangeRaw" placeholder="如 0-2；空=整段；none=不标" />
        </label>
        <label class="field">题干拼音区间
          <input v-model="stemRangeRaw" placeholder="如 0-4；空=整段；none=不标" />
        </label>
      </div>
      <p class="hint">拼音区间按字（码位）半开区间 [起,止)，保存进试卷的 pinyinFieldRanges。</p>

      <details open class="card">
        <summary>布局</summary>
        <div class="grid3">
          <label class="field">每行列数
            <input v-model.number="layout.columns" type="number" min="1" max="8" />
          </label>
          <label class="field">图形缩放
            <input v-model.number="layout.figureScale" type="number" min="0.4" max="2.5" step="0.1" />
          </label>
          <label class="field">间距
            <input v-model.number="layout.gapMm" type="number" min="0" max="40" />
          </label>
          <label class="field">对齐
            <select v-model="layout.align">
              <option value="left">左</option>
              <option value="center">中</option>
              <option value="right">右</option>
            </select>
          </label>
          <label class="field">选项排列
            <select v-model="layout.optionLayout">
              <option value="row">横向</option>
              <option value="column">纵向</option>
              <option value="grid2">两列</option>
            </select>
          </label>
        </div>
      </details>

      <!-- 口算 -->
      <div v-if="local.type === 'mental'" class="card">
        <div class="grid3">
          <label class="field">列数 <input v-model.number="local.config.columns" type="number" min="1" max="8" /></label>
          <label class="field">模式
            <select v-model="local.config.mode">
              <option value="fill">填得数</option>
              <option value="unknown">求未知数</option>
              <option value="compare">比大小</option>
              <option value="vertical">竖式</option>
            </select>
          </label>
        </div>
        <div v-for="(it, idx) in local.items" :key="it.id" class="edit-row">
          <span>{{ idx + 1 }}.</span>
          <textarea v-model="it.text" rows="1" class="grow" />
          <input v-model="it.answer" class="ans" placeholder="答案" />
          <button type="button" class="danger tiny" @click="local.items.splice(idx, 1)">删</button>
        </div>
        <button type="button" @click="addMentalItem">加一题</button>
      </div>

      <!-- 自定义 -->
      <div v-else-if="local.type === 'custom'" class="card">
        <div v-for="(it, idx) in local.items" :key="it.id" class="custom-item">
          <div class="row-head">
            <strong>小题 {{ idx + 1 }}</strong>
            <button type="button" class="danger tiny" @click="local.items.splice(idx, 1)">删除小题</button>
          </div>
          <label class="field">题干 <textarea v-model="it.stem" rows="2" /></label>
          <label class="field">答案 <input v-model="it.answer" /></label>
          <label class="field">选项（逗号分隔）
            <input :value="(it.options || []).join('，')" @change="onOptionsChange(it, ($event.target as HTMLInputElement).value)" />
          </label>
          <div class="fig-row">
            <div v-if="previewCustomFig(it)" class="thumb" v-html="previewCustomFig(it)"></div>
            <label class="field check" style="flex-direction:row;align-items:center;gap:6px;margin:0">
              <input v-model="vectorizeOnInsert" type="checkbox" /> 转成矢量图（仅适合简笔画）
            </label>
            <label class="btn-file">插入图片
              <input type="file" accept="image/png,image/jpeg,image/jpg,image/webp" hidden @change="onCustomImage(it, $event)" />
            </label>
            <button v-if="it.imageDataUrl && it.svg" type="button" class="tiny" @click="toggleVector(it)">
              {{ it.preferVector ? '改回原图' : '改用矢量图' }}
            </button>
            <button v-if="it.svg || it.imageDataUrl" type="button" class="tiny" @click="clearCustomFig(it)">清除图</button>
          </div>
          <label class="field">或粘贴 SVG
            <textarea v-model="it.svg" rows="2" placeholder="<svg>...</svg>" />
          </label>
        </div>
        <button type="button" @click="local.items.push(emptyItem())">加小题</button>
        <p v-if="traceError" class="err">{{ traceError }}</p>
        <p v-if="tracing" class="hint">正在处理图片…</p>
      </div>

      <!-- 积木计数 -->
      <div v-else-if="local.type === 'blocks'" class="card">
        <div v-for="(it, idx) in local.items" :key="it.id" class="edit-row">
          <span>{{ idx + 1 }}.</span>
          <input v-model="it.prompt" class="grow" placeholder="提示语" />
          <input v-model.number="it.answer" class="ans" type="number" placeholder="答案" />
          <div class="thumb sm" v-html="it.svg"></div>
        </div>
      </div>

      <!-- 立体问答 -->
      <div v-else-if="local.type === 'solids'" class="card">
        <div class="thumb" v-html="local.svg"></div>
        <div v-for="(q, idx) in local.questions" :key="q.id" class="edit-row">
          <span>{{ idx + 1 }}.</span>
          <input v-model="q.text" class="grow" />
          <input v-model="q.answer" class="ans" placeholder="答案" />
        </div>
      </div>

      <!-- 找规律 -->
      <div v-else-if="local.type === 'pattern'" class="card">
        <div v-for="(it, idx) in local.items" :key="it.id" class="edit-row wrap">
          <span>{{ idx + 1 }}.</span>
          <label>正确选项序号
            <input v-model.number="it.answerIndex" type="number" min="0" class="ans" />
          </label>
          <div class="thumb sm" v-html="it.sequenceSvg"></div>
        </div>
      </div>

      <!-- 火车 -->
      <div v-else-if="local.type === 'train'" class="card">
        <div v-for="(it, idx) in local.items" :key="it.id" class="edit-row">
          <span>{{ idx + 1 }}.</span>
          <input v-model.number="it.start" type="number" class="ans" title="起点" />
          <input :value="it.answers.join(',')" class="grow" @change="onTrainAnswers(it, ($event.target as HTMLInputElement).value)" placeholder="答案，逗号分隔" />
        </div>
      </div>

      <!-- 连一连 -->
      <div v-else-if="local.type === 'connect'" class="card">
        <div v-for="(ex, idx) in local.item.expressions" :key="idx" class="edit-row">
          <span>{{ idx + 1 }}.</span>
          <input v-model="ex.text" class="grow" />
          <input v-model.number="ex.answer" class="ans" type="number" />
        </div>
        <label class="field">答案序列
          <input :value="local.item.answers.join(',')" @change="local.item.answers = parseNums(($event.target as HTMLInputElement).value)" />
        </label>
      </div>

      <!-- 积木拼合 / 分层 / 组合 / 包装 / 连线 / 补积木 -->
      <div v-else-if="isIndexAnswer" class="card">
        <label class="field">答案下标（逗号分隔，从 0 起）
          <input
            :value="indexAnswerText"
            @change="setIndexAnswers(($event.target as HTMLInputElement).value)"
          />
        </label>
        <label v-if="'labels' in local && local.labels" class="field">选项标签（逗号分隔）
          <input :value="(local.labels || []).join('，')" @change="local.labels = splitCN(($event.target as HTMLInputElement).value)" />
        </label>
        <p class="hint">图形 SVG 可在「高级」中直接改；也可用下方插入图片替换目标图。</p>
        <div v-if="hasTargetSvg" class="fig-row">
          <div class="thumb" v-html="targetSvgHtml"></div>
          <label class="field check" style="flex-direction:row;align-items:center;gap:6px;margin:0">
            <input v-model="vectorizeOnInsert" type="checkbox" /> 转成矢量图（仅适合简笔画）
          </label>
          <label class="btn-file">替换目标图
            <input type="file" accept="image/png,image/jpeg,image/jpg,image/webp" hidden @change="onReplaceTarget($event)" />
          </label>
        </div>
      </div>

      <!-- shapes / graphics -->
      <div v-else-if="local.type === 'shapes'" class="card">
        <div v-for="(it, idx) in local.items" :key="it.id" class="edit-row">
          <span>{{ idx + 1 }}.</span>
          <input v-model="it.prompt" class="grow" />
          <input v-model="it.answer" class="ans" />
        </div>
      </div>
      <div v-else-if="local.type === 'graphics'" class="card">
        <label class="field">提示 <input v-model="local.prompt" /></label>
      </div>

      <details class="card">
        <summary>高级：原始 SVG / JSON 片段</summary>
        <textarea v-model="advancedJson" rows="6" class="mono" />
        <button type="button" @click="applyAdvanced">应用 JSON 片段到当前题</button>
        <p class="hint">可粘贴修改后的 items/svg 等字段 JSON，谨慎使用。</p>
      </details>

      <div class="modal-actions">
        <button type="button" @click="$emit('close')">取消</button>
        <button type="button" class="primary" @click="save">保存</button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import type { PaperBlock, CustomItem, BlockLayout, TrainItem } from '../types/paper'
import { uid } from '../types/paper'
import { fileToLineSvg } from '../utils/image-to-svg'
import { readFileAsDataUrl, displayFigureHtml, rasterFigureHtml } from '../utils/image-insert'
import { createCustomItem, defaultCustomLayout } from '../generators/custom'
import { usePaperStore } from '../stores/paper'
import { fieldRangeKey, getFieldRanges, setFieldRanges } from '../utils/pinyin-scope'
import { parseRangeInput, formatRangeInput } from '../utils/pinyin'

const props = defineProps<{ block: PaperBlock }>()
const emit = defineEmits<{ close: []; save: [block: PaperBlock] }>()
const store = usePaperStore()

function rangesToRaw(key: string): string {
  const ranges = getFieldRanges(store.paper.meta, key)
  if (ranges === undefined) return ''
  if (ranges.length === 0) return 'none'
  return formatRangeInput(ranges)
}

const titleKey = fieldRangeKey('block', props.block.id, 'title')
const stemKey = fieldRangeKey('block', props.block.id, 'stem')
const titleRangeRaw = ref(rangesToRaw(titleKey))
const stemRangeRaw = ref(rangesToRaw(stemKey))

const local = reactive(JSON.parse(JSON.stringify(props.block)) as PaperBlock)
const layout = reactive<BlockLayout>({
  columns: 2,
  figureScale: 1,
  gapMm: 8,
  align: 'left',
  optionLayout: 'row',
  ...(props.block.layout || {}),
  ...(props.block.type === 'custom' ? props.block.layout : {}),
})
if (local.type === 'custom' && !local.layout) local.layout = defaultCustomLayout()
if (local.type === 'mental' && layout.columns == null) layout.columns = local.config.columns

const tracing = ref(false)
const traceError = ref('')
const advancedJson = ref('')
/** 插入图片时是否矢量化；默认关闭，保留原图 */
const vectorizeOnInsert = ref(false)
const lastRasterDataUrl = ref<string | null>(null)

watch(
  () => props.block,
  (b) => {
    Object.assign(local, JSON.parse(JSON.stringify(b)))
  },
)

function emptyItem(): CustomItem {
  return createCustomItem()
}

function splitCN(v: string): string[] {
  return v.split(/[,，]/).map((s) => s.trim()).filter(Boolean)
}
function parseNums(v: string): number[] {
  return v.split(/[,，\s]+/).map((s) => Number(s.trim())).filter((n) => !Number.isNaN(n))
}
function onOptionsChange(it: CustomItem, v: string) {
  it.options = splitCN(v)
}
function onTrainAnswers(it: TrainItem, v: string) {
  it.answers = parseNums(v)
}
function addMentalItem() {
  if (local.type !== 'mental') return
  local.items.push({
    id: uid('m'),
    left: 1,
    op: '+',
    right: 1,
    answer: 2,
    text: '1+1=____',
    mode: local.config.mode || 'fill',
  })
}

const isIndexAnswer = computed(() =>
  ['blocks-match', 'blocks-layers', 'blocks-add', 'blocks-connect', 'compose', 'packaging'].includes(local.type),
)

const indexAnswerText = computed(() => {
  const b = local as any
  if (b.answerIndexes) return (b.answerIndexes as number[]).join(',')
  if (b.answerMap) return (b.answerMap as number[]).join(',')
  if (local.type === 'blocks-add') return b.items.map((i: any) => i.need).join(',')
  return ''
})

function setIndexAnswers(v: string) {
  const nums = parseNums(v)
  const b = local as any
  if (local.type === 'blocks-add') {
    nums.forEach((n, i) => {
      if (b.items[i]) b.items[i].need = n
    })
  } else if (local.type === 'blocks-connect') {
    b.answerMap = nums
  } else if (b.answerIndexes) {
    b.answerIndexes = nums
  }
}

const hasTargetSvg = computed(() => 'targetSvg' in local || 'sourceSvg' in local || 'svg' in local)
const targetSvgHtml = computed(() => {
  const b = local as any
  return b.targetSvg || b.sourceSvg || b.svg || ''
})

function previewCustomFig(it: CustomItem): string {
  return displayFigureHtml(it) || ''
}

function clearCustomFig(it: CustomItem) {
  it.svg = undefined
  it.imageDataUrl = undefined
  it.preferVector = false
}

function toggleVector(it: CustomItem) {
  if (!it.svg || !it.imageDataUrl) return
  it.preferVector = !it.preferVector
}

async function onCustomImage(it: CustomItem, ev: Event) {
  const input = ev.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  tracing.value = true
  traceError.value = ''
  try {
    const dataUrl = await readFileAsDataUrl(file)
    it.imageDataUrl = dataUrl
    if (vectorizeOnInsert.value) {
      it.svg = await fileToLineSvg(file)
      it.preferVector = true
    } else {
      it.preferVector = false
      // 保留原有 svg 时不强制清掉，便于以后勾选矢量化再转
    }
  } catch (e) {
    traceError.value = `插入图片失败：${e}`
  } finally {
    tracing.value = false
    input.value = ''
  }
}

async function onReplaceTarget(ev: Event) {
  const input = ev.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  tracing.value = true
  traceError.value = ''
  try {
    const dataUrl = await readFileAsDataUrl(file)
    lastRasterDataUrl.value = dataUrl
    const b = local as any
    if (vectorizeOnInsert.value) {
      const svg = await fileToLineSvg(file)
      if ('targetSvg' in b) b.targetSvg = svg
      else if ('sourceSvg' in b) b.sourceSvg = svg
      else if ('svg' in b) b.svg = svg
    } else {
      const html = rasterFigureHtml(dataUrl)
      if ('targetSvg' in b) b.targetSvg = html
      else if ('sourceSvg' in b) b.sourceSvg = html
      else if ('svg' in b) b.svg = html
    }
  } catch (e) {
    traceError.value = `替换图片失败：${e}`
  } finally {
    tracing.value = false
    input.value = ''
  }
}

function applyAdvanced() {
  try {
    const patch = JSON.parse(advancedJson.value)
    Object.assign(local, patch)
  } catch (e) {
    traceError.value = `JSON 无效：${e}`
  }
}

function applyRangeRaw(key: string, raw: string, sourceText: string) {
  const v = raw.trim()
  if (!v) {
    setFieldRanges(store.paper.meta, key, undefined)
    return
  }
  if (v === 'none' || v === '-' || v === 'off') {
    setFieldRanges(store.paper.meta, key, [])
    return
  }
  setFieldRanges(store.paper.meta, key, parseRangeInput(v, [...sourceText].length))
}

function save() {
  const next = JSON.parse(JSON.stringify(local)) as PaperBlock
  next.layout = { ...layout }
  if (next.type === 'mental') {
    next.config.columns = layout.columns || next.config.columns
  }
  if (next.type === 'custom') {
    next.layout = { ...layout }
  }
  applyRangeRaw(titleKey, titleRangeRaw.value, next.title || '')
  applyRangeRaw(stemKey, stemRangeRaw.value, next.stem || '')
  emit('save', next)
}
</script>

<style scoped>
.modal-mask{position:fixed;inset:0;background:rgba(0,0,0,.4);display:flex;align-items:center;justify-content:center;z-index:60}
.modal{background:#fff;width:min(720px,94vw);max-height:88vh;overflow:auto;border-radius:10px;padding:16px}
.field{display:flex;flex-direction:column;gap:4px;margin:6px 0;font-size:13px}
.field input,.field select,.field textarea,.edit-row input,.edit-row textarea,.mono{padding:6px 8px;border:1px solid #ccc;border-radius:4px;font:inherit}
.grid2{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.grid3{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.card{border:1px solid #e0e0e0;border-radius:8px;padding:10px;margin:10px 0;background:#fafafa}
.edit-row{display:flex;gap:6px;align-items:center;margin:4px 0;flex-wrap:nowrap}
.edit-row.wrap{flex-wrap:wrap}
.grow{flex:1;min-width:120px}
.ans{width:88px;flex:none}
.tiny{padding:2px 8px!important;font-size:12px}
.danger{color:#c62828}
.primary{background:#2e7d32;color:#fff;border-color:#2e7d32}
.modal-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:12px}
.modal-actions button,.btn-file,button{padding:6px 12px;border:1px solid #c5c5c5;background:#fff;border-radius:6px;cursor:pointer;font-size:13px}
.btn-file{display:inline-flex;align-items:center}
.thumb{max-width:220px;border:1px solid #ddd;border-radius:6px;padding:4px;background:#fff;overflow:auto}
.thumb.sm{max-width:100px}
.thumb :deep(svg){max-width:100%;height:auto}
.fig-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:6px 0}
.custom-item{border-top:1px dashed #ddd;padding-top:8px;margin-top:8px}
.row-head{display:flex;justify-content:space-between;align-items:center}
.hint{font-size:12px;color:#777}.err{color:#c62828;font-size:13px}
.mono{font-family:ui-monospace,monospace;width:100%;box-sizing:border-box}
</style>
