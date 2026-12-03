<template>
  <div class="scheme-page">
    <div class="page-head">
      <h3>方案生成</h3>
      <p class="desc">整理或生成硬件方案，生成的方案可直接拿去生成代码。</p>
    </div>

    <el-alert v-if="loginTip" type="warning" :closable="false" show-icon class="login-tip">
      <template #title>
        <span>{{ loginTip }}</span>
        <el-button type="primary" size="small" style="margin-left: 12px" @click="goLogin">去登录</el-button>
      </template>
    </el-alert>

    <el-row :gutter="16" class="cols">
      <!-- ① 复杂方案整理 -->
      <el-col :xs="24" :md="8">
        <el-card shadow="never" class="col-card">
          <template #header>
            <div class="col-head">
              <span class="block-title">① 方案一键整理</span>
            </div>
          </template>
          <p class="intro">粘贴开题报告、任务书或一大段需求，AI 帮你一键整理成简洁可用的方案。</p>
          <el-input v-model="store.scheme.rawContent" type="textarea" :rows="14" placeholder="粘贴开题报告、任务书或复杂需求描述……" />
          <div class="actions">
            <el-button type="warning" :loading="simplifying" @click="simplify">开始整理</el-button>
          </div>
          <div v-if="store.scheme.simplified" class="result-box">
            <div class="result-head"><span>整理结果</span></div>
            <div class="markdown" v-html="simplifiedHtml"></div>
            <div class="result-actions">
              <el-button type="primary" size="small" @click="useSimplified">用这个方案生成代码</el-button>
              <el-button type="success" size="small" @click="toReport(store.scheme.simplified)">去生成报告</el-button>
              <el-button size="small" @click="copy(store.scheme.simplified, '方案')">一键复制</el-button>
            </div>
          </div>
        </el-card>
      </el-col>

      <!-- ② 选择模块 / 题目生成（合并） -->
      <el-col :xs="24" :md="16">
        <el-card shadow="never" class="col-card">
          <template #header>
            <div class="col-head">
              <span class="block-title">② 选择模块 / 题目生成</span>
            </div>
          </template>
          <p class="intro">勾选用到的模块、或输入题目，AI 生成完整方案。题目和模块至少选一个，也可以都填。</p>

          <!-- 题目 -->
          <div class="topic-row">
            <span class="label">题目（选填）</span>
            <el-input v-model="store.scheme.topic" placeholder="例如：基于单片机的智能大棚环境监测系统" clearable />
          </div>

          <!-- 预设模块 -->
          <div v-for="(items, cat) in materials" :key="cat" class="cat-section">
            <div class="cat-name">
              {{ cat }}
              <span class="cat-count">{{ selectedIn(cat) }}/{{ items.length }}</span>
            </div>
            <div class="chip-list">
              <div
                v-for="m in items"
                :key="m"
                class="chip"
                :class="{ active: store.scheme.selectedMaterials.includes(m) }"
                @click="toggle(m)"
              >{{ m }}</div>
            </div>
          </div>

          <!-- 自定义模块 -->
          <div class="custom-box">
            <div class="custom-head" @click="customOpen = !customOpen">
              <span>自定义模块（选填）</span>
              <el-icon><ArrowDown v-if="!customOpen" /><ArrowUp v-else /></el-icon>
            </div>
            <div v-show="customOpen" class="custom-body">
              <div class="custom-item">
                <span class="label">补充材料</span>
                <el-input v-model="store.scheme.extraMaterials" type="textarea" :rows="2" placeholder="直接输入需要的材料，如：舵机 SG90、继电器模块、蓝牙模块" class="full" />
              </div>
              <div class="custom-item">
                <span class="label">想法与需求</span>
                <el-input v-model="store.scheme.idea" type="textarea" :rows="4" placeholder="大致想法、额外要求，如：低功耗、带蓝牙、成本控制在 xx 元内……" class="full" />
              </div>
            </div>
          </div>

          <div class="actions">
            <el-button type="warning" :loading="recommending" :disabled="!hasAnyInput" @click="recommend">生成方案</el-button>
            <span v-if="store.scheme.selectedMaterials.length" class="sel-count">已选 {{ store.scheme.selectedMaterials.length }} 个模块</span>
            <span v-else-if="!hasAnyInput" class="sel-count">请先输入题目或选择模块</span>
          </div>

          <div v-if="store.scheme.moduleResult" class="result-box">
            <div class="result-head"><span>生成方案</span></div>
            <div class="markdown" v-html="moduleResultHtml"></div>
            <div class="result-actions">
              <el-button type="primary" size="small" @click="useModuleResult">用这个方案生成代码</el-button>
              <el-button type="success" size="small" @click="toReport(store.scheme.moduleResult)">去生成报告</el-button>
              <el-button size="small" @click="copy(store.scheme.moduleResult, '方案')">一键复制</el-button>
            </div>
          </div>
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { marked } from 'marked'
import { ElMessage } from 'element-plus'
import { ArrowDown, ArrowUp } from '@element-plus/icons-vue'
import { store, useAsRequirement, useAsReport, authHeaders, copyText } from '../store'

const router = useRouter()

const materials = ref({})
const simplifying = ref(false)
const recommending = ref(false)
const customOpen = ref(false)
const loginTip = ref('')   // 未登录 / 登录失效 / 积分不足 的提示文案

// 未登录时统一提示并阻止请求，避免"点了没反应"
function requireLogin() {
  if (store.token) return false
  loginTip.value = '该功能需要登录后使用，请先登录账号'
  ElMessage.warning('请先登录后再使用')
  return true
}

function goLogin() {
  store.loginDialogOpen = true
}

const moduleResultHtml = computed(() => (store.scheme.moduleResult ? marked.parse(store.scheme.moduleResult) : ''))
const simplifiedHtml = computed(() => (store.scheme.simplified ? marked.parse(store.scheme.simplified) : ''))

// 是否至少有一样输入（题目 / 模块 / 自定义）
const hasAnyInput = computed(() =>
  store.scheme.topic.trim() ||
  store.scheme.selectedMaterials.length ||
  store.scheme.extraMaterials.trim() ||
  store.scheme.idea.trim()
)

onMounted(async () => {
  if (!Object.keys(materials.value).length) {
    try {
      const resp = await fetch('/api/materials')
      materials.value = await resp.json()
    } catch (e) {
      console.error('加载材料清单失败', e)
    }
  }
})

function selectedIn(cat) {
  const items = materials.value[cat] || []
  return items.filter(m => store.scheme.selectedMaterials.includes(m)).length
}

function toggle(m) {
  const i = store.scheme.selectedMaterials.indexOf(m)
  if (i >= 0) store.scheme.selectedMaterials.splice(i, 1)
  else store.scheme.selectedMaterials.push(m)
}

async function copy(text, label) {
  const ok = await copyText(text)
  if (ok) ElMessage.success('已复制' + label)
  else ElMessage.warning('复制失败，请手动全选复制')
}

async function simplify() {
  if (!store.scheme.rawContent.trim()) { ElMessage.warning('请先粘贴内容'); return }
  if (requireLogin()) return
  simplifying.value = true
  store.scheme.simplified = ''
  loginTip.value = ''
  try {
    const resp = await fetch('/api/simplify', { method: 'POST', headers: { 'Content-Type': 'application/json', ...authHeaders() }, body: JSON.stringify({ content: store.scheme.rawContent }) })
    if (resp.status === 401) { loginTip.value = '登录已失效，请重新登录'; ElMessage.error('登录已失效，请重新登录'); return }
    const data = await resp.json()
    if (data.code === 'INSUFFICIENT_POINTS') { loginTip.value = data.error; ElMessage.error(data.error); return }
    store.scheme.simplified = data.result || data.error || ''
  } catch (e) { ElMessage.error('整理失败：' + e.message) } finally { simplifying.value = false }
}

function useSimplified() {
  useAsRequirement(store.scheme.simplified, '')
  router.push('/build')
}

async function recommend() {
  if (!hasAnyInput.value) { ElMessage.warning('请输入题目或选择模块'); return }
  if (requireLogin()) return
  recommending.value = true
  store.scheme.moduleResult = ''
  loginTip.value = ''
  try {
    const body = {
      topic: store.scheme.topic,
      materials: store.scheme.selectedMaterials,
      custom: {
        materials: store.scheme.extraMaterials,
        idea: store.scheme.idea
      }
    }
    const resp = await fetch('/api/recommend', { method: 'POST', headers: { 'Content-Type': 'application/json', ...authHeaders() }, body: JSON.stringify(body) })
    if (resp.status === 401) { loginTip.value = '登录已失效，请重新登录'; ElMessage.error('登录已失效，请重新登录'); return }
    const data = await resp.json()
    if (data.code === 'INSUFFICIENT_POINTS') { loginTip.value = data.error; ElMessage.error(data.error); return }
    store.scheme.moduleResult = data.result || data.error || ''
  } catch (e) { ElMessage.error('生成失败：' + e.message) } finally { recommending.value = false }
}

function useModuleResult() {
  // 题目作为项目名传给代码生成页（题目为空则留空，由用户自己填）
  useAsRequirement(store.scheme.moduleResult, store.scheme.topic.trim())
  router.push('/build')
}

function toReport(text) {
  useAsReport(text)
  router.push('/report')
}
</script>

<style scoped>
.scheme-page { max-width: 1400px; margin: 0 auto; }
.page-head { margin-bottom: 20px; }
.page-head h3 { margin: 0 0 6px; font-size: 20px; }
.desc { color: #909399; font-size: 13px; margin: 0; }
.login-tip { margin-bottom: 16px; }

.cols { align-items: flex-start; }
.col-card { margin-bottom: 20px; }
.col-head { line-height: 1.4; }
.block-title { font-weight: 600; font-size: 15px; }
.intro { color: #909399; font-size: 13px; margin: 0 0 14px; line-height: 1.6; }

.label { font-size: 13px; color: #606266; font-weight: 600; flex-shrink: 0; width: 84px; }
.topic-row { display: flex; align-items: center; gap: 10px; margin-bottom: 16px; }

.actions { margin-top: 14px; display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
.sel-count { color: #909399; font-size: 13px; }

/* 模块分类 + 胶囊按钮 */
.cat-section { margin-bottom: 14px; }
.cat-name { font-weight: 600; font-size: 13px; color: #303133; margin-bottom: 8px; }
.cat-count { color: #909399; font-weight: 400; font-size: 12px; margin-left: 6px; }
.chip-list { display: flex; flex-wrap: wrap; gap: 8px; }
.chip {
  display: inline-flex; align-items: center; justify-content: center;
  padding: 8px 14px;
  border-radius: 8px;
  border: 1.5px solid #dcdfe6;
  background: #fff;
  color: #606266;
  font-size: 13px;
  line-height: 1.3;
  cursor: pointer;
  user-select: none;
  transition: all .15s;
  white-space: nowrap;
}
.chip:hover { border-color: #409eff; color: #409eff; }
.chip.active { background: #409eff; border-color: #409eff; color: #fff; font-weight: 600; }

/* 自定义模块 */
.custom-box { margin: 16px 0 4px; border: 1px dashed #dcdfe6; border-radius: 8px; background: #fafbfc; }
.custom-head {
  display: flex; align-items: center; justify-content: space-between;
  padding: 10px 14px; cursor: pointer; font-size: 13px; font-weight: 600; color: #303133;
}
.custom-body { padding: 0 14px 14px; }
.custom-item { display: flex; align-items: flex-start; gap: 10px; margin-bottom: 12px; }
.custom-item .label { margin-top: 6px; }
.full { flex: 1; }

.result-box { margin-top: 16px; border-top: 1px dashed #dcdfe6; padding-top: 14px; }
.result-head { font-weight: 600; margin-bottom: 10px; color: #303133; font-size: 14px; }
.result-actions { display: flex; align-items: center; gap: 10px; }
.scheme-text { white-space: pre-wrap; background: #f5f7fa; padding: 12px; border-radius: 8px; font-size: 13px; line-height: 1.7; margin: 0 0 10px; max-height: 380px; overflow-y: auto; }
.markdown { font-size: 13px; line-height: 1.7; margin-bottom: 10px; max-height: 480px; overflow-y: auto; }
.markdown :deep(table) { border-collapse: collapse; margin: 10px 0; }
.markdown :deep(th), .markdown :deep(td) { border: 1px solid #dcdfe6; padding: 5px 10px; font-size: 12px; }
.markdown :deep(th) { background: #f5f7fa; }
.markdown :deep(h1), .markdown :deep(h2), .markdown :deep(h3) { margin: 12px 0 8px; }

/* ============ 移动端 ============ */
@media (max-width: 768px) {
  .scheme-page .page-head h3 { font-size: 17px; }
  .topic-row, .custom-item { flex-direction: column; align-items: stretch; gap: 6px; }
  .topic-row .label, .custom-item .label { width: auto; margin: 0; }
  .chip { padding: 7px 10px; font-size: 12px; }
  .result-actions { flex-wrap: wrap; }
  .intro { font-size: 12px; }
}
</style>
