<template>
  <div class="report-page">
    <div class="page-head">
      <h3>报告生成</h3>
      <p class="desc">输入方案，选好章节配方，逐章节生成开题报告 / 任务书 / 设计报告，导出 Word。</p>
    </div>

    <el-row :gutter="24">
      <!-- 左列：输入 + 配置 -->
      <el-col :xs="24" :md="13">
        <el-card shadow="never" class="block">
          <template #header><span class="block-title">① 项目信息</span></template>
          <div class="form-item">
            <span class="label">题目</span>
            <el-input v-model="store.report.projectName" placeholder="报告题目（写进 Word 封面）" clearable />
          </div>
          <div class="form-item">
            <span class="label">方案</span>
            <el-input v-model="store.report.userInput" type="textarea" :rows="10" placeholder="粘贴项目方案，越详细 AI 生成越贴合" />
          </div>
        </el-card>

        <el-card shadow="never" class="block">
          <template #header>
            <div class="head-row">
              <span class="block-title">② 章节配置</span>
            </div>
          </template>

          <div class="recipe-picker">
            <span class="recipe-label">报告类型</span>
            <el-radio-group :model-value="store.report.recipeName" size="large" @update:model-value="applyRecipe">
              <el-radio-button v-for="r in allRecipes" :key="r.name" :label="r.name" :value="r.name">{{ r.name }}</el-radio-button>
            </el-radio-group>
          </div>

          <div class="sec-row sec-head">
            <span style="width: 34px"></span>
            <span class="grow">章节标题</span>
            <span style="width: 66px">字数</span>
            <span style="width: 72px"></span>
          </div>
          <div v-for="(s, i) in store.report.sections" :key="i" class="sec-row">
            <el-checkbox v-model="s.enabled" style="width: 34px" />
            <el-input v-model="s.title" class="grow" size="small" placeholder="章节标题" />
            <el-input-number v-model="s.words" :min="0" :step="100" size="small" controls-position="right" style="width: 66px" />
            <span style="width: 72px" class="row-btns">
              <el-button size="small" text @click="moveSection(i, -1)" :disabled="i === 0">↑</el-button>
              <el-button size="small" text @click="moveSection(i, 1)" :disabled="i === store.report.sections.length - 1">↓</el-button>
              <el-button size="small" text type="danger" @click="removeSection(i)">删</el-button>
            </span>
          </div>

          <div class="sec-actions">
            <el-button size="small" @click="addSection">新增章节</el-button>
            <el-button size="small" :disabled="!missingDefaults.length" @click="restoreDeleted">
              恢复删除的章节{{ missingDefaults.length ? `（${missingDefaults.length}）` : '' }}
            </el-button>
            <el-button size="small" @click="resetSections">恢复默认</el-button>
          </div>
          <p class="tip">标题里含「参考文献」的行自动按 GB/T 7714 排版；含「进度 / 时间」的行按周排列。</p>
        </el-card>
      </el-col>

      <!-- 右列：预览 + 下载 -->
      <el-col :xs="24" :md="11">
        <el-card shadow="never" class="block">
          <template #header>
            <div class="head-row">
              <span class="block-title">③ 生成与预览</span>
              <div class="head-actions">
                <el-button v-if="done" size="small" type="success" @click="downloadWord">下载 Word</el-button>
                <el-button size="small" type="primary" :loading="generating" :disabled="!canGenerate" @click="generate">
                  {{ generating ? '生成中…' : '开始生成' }}
                </el-button>
              </div>
            </div>
          </template>

          <div v-if="!preview.length && !generating" class="empty-hint">填写左侧方案并选好章节后，点「开始生成」。</div>

          <div v-if="generating || preview.length" class="preview-box">
            <div v-for="(sec, i) in preview" :key="i" class="preview-sec">
              <div class="preview-sec-title">{{ i + 1 }}. {{ sec.title }}</div>
              <div class="markdown" v-html="renderMd(sec.content)"></div>
            </div>

            <div v-if="generating" class="generating-tip">
              <el-icon class="is-loading"><Loading /></el-icon>
              正在生成：{{ currentTitle }}（{{ doneCount }}/{{ totalCount }}）
            </div>

            <div v-if="refs.length" class="preview-sec">
              <div class="preview-sec-title">主要参考文献</div>
              <ol class="ref-list">
                <li v-for="(r, i) in refs" :key="i">{{ formatRef(r, i + 1) }}</li>
              </ol>
            </div>

            <div v-if="errorMsg" class="error-box">
              <el-alert type="error" :closable="false" show-icon :title="errorMsg" />
            </div>
          </div>
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, toRefs } from 'vue'
import { marked } from 'marked'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Loading } from '@element-plus/icons-vue'
import { store, takeReport, authHeaders, authHeader } from '../store'

const defaultRecipes = ref([])

// 生成状态放在 store.report.result 里（localStorage 持久化），
// 这样切到其他页面或刷新后，已生成的章节和进度都还在
const {
  generating, preview, refs, currentTitle, doneCount, totalCount, done, downloadFile, errorMsg
} = toRefs(store.report.result)

const allRecipes = computed(() => defaultRecipes.value)
const canGenerate = computed(() =>
  store.report.userInput.trim() && store.report.sections.some(s => s.enabled && s.title.trim())
)

onMounted(async () => {
  const v = takeReport()
  if (v && !store.report.userInput) store.report.userInput = v
  await loadRecipes()
})

async function loadRecipes() {
  try {
    const resp = await fetch('/api/report/recipes')
    const data = await resp.json()
    defaultRecipes.value = data.default || []
    if (!store.report.sections.length && defaultRecipes.value.length) {
      applyRecipe(store.report.recipeName || defaultRecipes.value[0].name)
    }
  } catch (e) {
    console.error('加载配方失败', e)
  }
}

function applyRecipe(name) {
  const r = allRecipes.value.find(x => x.name === name)
  if (!r) return
  // 如果已有自定义章节且与目标配方不同，提示确认（配置只存在本地，不会影响服务器或其他用户）
  const hasCustom = store.report.sections.some(s => s.enabled && s.title.trim()) &&
    store.report.recipeName !== name
  if (hasCustom) {
    ElMessageBox.confirm('切换配方会覆盖当前已配置的章节（仅影响你本机浏览器），确定继续？', '提示', {
      confirmButtonText: '确定', cancelButtonText: '取消', type: 'warning'
    }).then(() => {
      store.report.recipeName = name
      store.report.template = r.template || ''
      store.report.sections = r.sections.map(s => ({ ...s }))
    }).catch(() => {
      // 用户取消，恢复下拉选中值
      store.report.recipeName = store.report.recipeName
    })
  } else {
    store.report.recipeName = name
    store.report.template = r.template || ''
    store.report.sections = r.sections.map(s => ({ ...s }))
  }
}

function addSection() {
  store.report.sections.push({ title: '新章节', words: 600, enabled: true })
}

// 恢复到当前报告类型的默认章节（只影响本机浏览器）
function resetSections() {
  const r = allRecipes.value.find(x => x.name === store.report.recipeName)
  if (!r) return
  ElMessageBox.confirm(`将「${r.name}」的章节恢复为默认配置？当前修改会丢失（仅影响本机浏览器）。`, '恢复默认', {
    confirmButtonText: '恢复', cancelButtonText: '取消', type: 'warning'
  }).then(() => {
    store.report.sections = r.sections.map(s => ({ ...s }))
    store.report.template = r.template || ''
    ElMessage.success('已恢复默认章节')
  }).catch(() => {})
}

function removeSection(i) {
  store.report.sections.splice(i, 1)
}

// 当前配方里被删掉（标题不在列表中）的默认章节
const missingDefaults = computed(() => {
  const r = allRecipes.value.find(x => x.name === store.report.recipeName)
  if (!r) return []
  const have = new Set(store.report.sections.map(s => (s.title || '').trim()).filter(Boolean))
  return r.sections.filter(d => !have.has((d.title || '').trim()))
})

// 只补回被删掉的章节，已有章节（含改过的标题）保持不动，按默认顺序插回原位
function restoreDeleted() {
  const n = missingDefaults.value.length
  if (!n) return
  const r = allRecipes.value.find(x => x.name === store.report.recipeName)
  if (!r) return
  const have = new Set(store.report.sections.map(s => (s.title || '').trim()).filter(Boolean))
  r.sections.forEach((d, idx) => {
    if (have.has((d.title || '').trim())) return
    store.report.sections.splice(Math.min(idx, store.report.sections.length), 0, { ...d })
  })
  ElMessage.success(`已恢复 ${n} 个章节`)
}

function moveSection(i, d) {
  const j = i + d
  if (j < 0 || j >= store.report.sections.length) return
  const t = store.report.sections[i]
  store.report.sections[i] = store.report.sections[j]
  store.report.sections[j] = t
}

function renderMd(text) {
  return text ? marked.parse(text) : ''
}

async function generate() {
  if (!canGenerate.value) return
  generating.value = true
  done.value = false
  downloadFile.value = ''
  errorMsg.value = ''
  preview.value = []
  refs.value = []
  doneCount.value = 0

  const sections = store.report.sections.filter(s => s.title.trim())
  try {
    const resp = await fetch('/api/report/generate', {
      method: 'POST', headers: { 'Content-Type': 'application/json', ...authHeaders(), ...authHeader() },
      body: JSON.stringify({
        user_input: store.report.userInput,
        project_name: store.report.projectName,
        sections,
        ref_count: store.report.refCount
      })
    })
    if (!resp.ok) {
      const err = await resp.json().catch(() => ({}))
      if (resp.status === 401) { errorMsg.value = '请先登录后再生成报告'; ElMessage.warning('请先登录后再生成报告') }
      else { errorMsg.value = err.detail || '生成失败，请稍后重试' }
      return
    }
    const reader = resp.body.getReader()
    const decoder = new TextDecoder()
    let buf = ''
    while (true) {
      const { done: d, value } = await reader.read()
      if (d) break
      buf += decoder.decode(value, { stream: true })
      let idx
      while ((idx = buf.indexOf('\n\n')) >= 0) {
        const raw = buf.slice(0, idx)
        buf = buf.slice(idx + 2)
        const line = raw.trim()
        if (!line.startsWith('data:')) continue
        try {
          handleEvent(JSON.parse(line.slice(5).trim()))
        } catch (e) { /* 忽略解析失败 */ }
      }
    }
  } catch (e) {
    errorMsg.value = '生成失败：' + e.message
  } finally {
    generating.value = false
  }
}

function handleEvent(ev) {
  if (ev.type === 'section_start') {
    currentTitle.value = ev.title
    totalCount.value = ev.total
  } else if (ev.type === 'section_done') {
    preview.value.push({ title: ev.title, content: ev.content })
    doneCount.value = ev.index
  } else if (ev.type === 'refs') {
    refs.value = ev.refs || []
  } else if (ev.type === 'done') {
    done.value = true
    if (ev.points_left !== undefined) store.points = ev.points_left
  } else if (ev.type === 'error') {
    errorMsg.value = ev.error
  }
}

async function downloadWord() {
  const sections = preview.value.map(s => ({ title: s.title, raw: s.content }))
  try {
    const resp = await fetch('/api/report/download', {
      method: 'POST', headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify({ project_name: store.report.projectName || '报告', sections, references: refs.value, template: store.report.template })
    })
    const data = await resp.json()
    if (data.file) {
      downloadFile.value = data.file
      // 带鉴权下载（fetch + blob）
      const fresp = await fetch('/api/report/file/' + data.file, { headers: authHeader() })
      if (!fresp.ok) { ElMessage.error('下载失败，请先登录'); return }
      const blob = await fresp.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = data.file
      a.click()
      URL.revokeObjectURL(url)
    } else {
      ElMessage.error(data.error || '下载失败')
    }
  } catch (e) { ElMessage.error('下载失败：' + e.message) }
}

function formatRef(r, idx) {
  const au = Array.isArray(r.authors) ? r.authors.join(', ') : (r.authors || '')
  const ti = (r.title || '').replace(/[.。]$/, '')
  const y = r.year || ''
  const t = (r.type || 'J').toUpperCase()
  if (t === 'J') {
    let s = `[J]. ${r.journal || ''}` + (y ? `, ${y}` : '')
    if (r.volume) s += `, ${r.volume}`
    if (r.issue) s += `(${r.issue})`
    if (r.pages) s += `: ${r.pages}`
    return `${au}. ${ti}${s}.`
  }
  if (t === 'M') {
    let s = '[M].' + (r.place ? ` ${r.place}` : '') + (r.publisher ? `: ${r.publisher}` : '') + (y ? `, ${y}` : '')
    return `${au}. ${ti}${s}.`
  }
  if (t === 'D') {
    let s = '[D].' + (r.place ? ` ${r.place}` : '') + (r.school ? `: ${r.school}` : '') + (y ? `, ${y}` : '')
    return `${au}. ${ti}${s}.`
  }
  let s = `[${t}].` + (y ? ` ${y}` : '')
  return `${au}. ${ti}${s}.`
}
</script>

<style scoped>
.report-page { max-width: 1400px; margin: 0 auto; }
.page-head { margin-bottom: 20px; }
.page-head h3 { margin: 0 0 6px; font-size: 20px; }
.desc { color: #909399; font-size: 13px; margin: 0; }
.block { margin-bottom: 20px; }
.block-title { font-weight: 600; font-size: 15px; }
.head-row { display: flex; align-items: center; justify-content: space-between; }
.head-actions { display: flex; align-items: center; gap: 8px; }

/* 报告类型选择（开题报告 / 任务书 / 设计报告） */
.recipe-picker { display: flex; align-items: center; gap: 14px; margin-bottom: 18px; flex-wrap: wrap; }
.recipe-label { font-size: 13px; color: #606266; font-weight: 600; }
.recipe-picker :deep(.el-radio-button__inner) { padding: 13px 26px; font-size: 15px; font-weight: 600; }

.form-item { display: flex; align-items: flex-start; gap: 10px; margin-bottom: 14px; }
.form-item .label { font-size: 13px; color: #606266; font-weight: 600; width: 50px; flex-shrink: 0; margin-top: 6px; }

.sec-row { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; }
.sec-head { color: #909399; font-size: 12px; margin-bottom: 4px; }
.grow { flex: 1; }
.row-btns { display: inline-flex; align-items: center; }
.row-btns :deep(.el-button + .el-button) { margin-left: 0; }
.row-btns :deep(.el-button) { padding: 5px 4px; }
.sec-actions { margin-top: 12px; display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.tip { color: #909399; font-size: 12px; margin: 10px 0 0; line-height: 1.6; }

.empty-hint { color: #c0c4cc; text-align: center; padding: 60px 0; }
.preview-box { max-height: 640px; overflow-y: auto; }
.preview-sec { margin-bottom: 16px; }
.preview-sec-title { font-weight: 600; color: #303133; margin-bottom: 8px; font-size: 14px; }
.generating-tip { display: flex; align-items: center; gap: 6px; color: #409eff; font-size: 13px; padding: 8px 0; }
.error-box { margin-top: 10px; }
.ref-list { padding-left: 20px; line-height: 1.8; font-size: 13px; color: #606266; }

.markdown { font-size: 14px; line-height: 1.8; color: #303133; }
.markdown :deep(h2) { font-size: 15px; margin: 12px 0 6px; }
.markdown :deep(p) { margin: 6px 0; }

/* ============ 移动端 ============ */
@media (max-width: 768px) {
  .report-page .page-head h3 { font-size: 17px; }
  .report-page .desc { font-size: 12px; }
  .form-item { flex-direction: column; align-items: stretch; gap: 6px; }
  .form-item .label { width: auto; margin: 0; }
  .sec-row { flex-wrap: wrap; }
  .sec-head span { font-size: 11px; }
  .grow { flex-basis: 100%; }
  .head-row { flex-wrap: wrap; gap: 8px; }
  .head-actions { width: 100%; justify-content: flex-end; }
}
</style>
