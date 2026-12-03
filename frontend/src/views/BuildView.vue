<template>
  <div class="build-page">
    <div class="page-head">
      <h3>代码生成</h3>
      <p class="desc">描述需求 → 分析出确认单 → 生成可编译的 Keil 工程代码包。任务在后台运行，关闭页面也不影响。</p>
    </div>

    <!-- 有进行中的任务时给出快捷入口（刷新/关闭浏览器后也能找回） -->
    <el-alert v-if="store.activeJobId" type="info" :closable="false" show-icon class="active-job">
      <template #title>
        你有一个生成任务（{{ store.activeJobId.slice(0, 8) }}…）
        <el-link type="primary" :underline="false" @click="goJob(store.activeJobId)">查看进度 →</el-link>
      </template>
    </el-alert>

    <!-- 描述需求 -->
    <el-card shadow="never" class="block">
      <template #header><span class="block-title">描述需求</span></template>
      <el-input v-model="store.build.requirement" type="textarea" :rows="7" placeholder="例如：做一个温湿度检测项目，用 DHT11 采集温湿度，OLED 屏显示，温度超过 30 度时蜂鸣器报警" />
      <div class="actions">
        <el-button type="primary" :loading="loading" @click="analyze">{{ loading ? '分析中…' : '分析需求' }}</el-button>
      </div>
    </el-card>

    <!-- 需求确认单 -->
    <el-card v-if="result" shadow="never" class="block">
      <template #header><span class="block-title">需求确认单</span></template>
      <div class="markdown markdown-scroll" v-html="rendered"></div>
    </el-card>

    <!-- 提交生成任务 -->
    <el-card shadow="never" class="block">
      <template #header><span class="block-title">提交生成任务</span></template>
      <el-form label-width="80px">
        <el-form-item label="项目名">
          <el-input v-model="store.build.projectName" placeholder="例如：温湿度检测" />
        </el-form-item>
        <el-form-item label="外设">
          <template v-if="peripherals.length">
            <el-tag v-for="p in peripherals" :key="p.name" class="ptag">{{ p.name }}</el-tag>
          </template>
          <span v-else class="hint">（分析需求后自动生成）</span>
        </el-form-item>
        <el-form-item label="问题回复">
          <el-input v-model="store.build.reply" type="textarea" :rows="3" placeholder="把确认单里需要你拍板的问题，逐条回复在这里" />
        </el-form-item>
        <el-form-item>
          <el-button type="success" :loading="submitting" :disabled="!store.build.projectName.trim() || !peripherals.length" @click="build">
            {{ submitting ? '提交中…' : '生成代码包' }}
          </el-button>
        </el-form-item>
      </el-form>

      <el-alert type="info" :closable="false" show-icon
        title="提交后任务进入后台队列，可以关闭浏览器；稍后回到本页下方的「我的任务」查看进度并下载结果。" />

      <div v-if="submitError" class="submit-error">
        <el-alert type="error" :closable="false" show-icon :title="submitError" />
        <div v-if="needLogin" style="margin-top: 10px;">
          <el-button type="primary" size="small" @click="goLogin">去登录</el-button>
        </div>
      </div>

      <!-- 生成完成后：复用最近一次成功任务的结果 -->
      <div v-if="lastDone" class="last-done">
        <el-divider>最近一次生成结果</el-divider>
        <el-button type="primary" size="small" @click="goJob(lastDone.id)">查看并下载（{{ lastDone.project_name }}）</el-button>
        <el-input v-model="store.build.feedback" type="textarea" :rows="3" style="margin-top: 12px"
          placeholder="对生成的代码有意见？在这里反馈，例如：编译报错 xxx、DHT11 换成 PB5、OLED 显示要加单位" />
        <div class="actions">
          <el-button type="warning" :loading="submitting" @click="continueOptimize">继续优化（提交新任务）</el-button>
        </div>
      </div>
    </el-card>

    <!-- 我的任务：本页提交的生成任务都在这里，点行进入详情 -->
    <el-card shadow="never" class="block">
      <template #header>
        <div class="block-head">
          <span class="block-title">我的任务</span>
          <div class="head-right">
            <span v-if="points !== null" class="points">当前积分：{{ points }}</span>
            <el-button size="small" :loading="jobsLoading" @click="loadJobs">刷新</el-button>
          </div>
        </div>
      </template>

      <el-table v-if="jobs.length" :data="jobs" style="width: 100%" class="job-table" @row-click="openJob">
        <el-table-column prop="project_name" label="项目名" min-width="160" show-overflow-tooltip />
        <el-table-column label="状态" width="100">
          <template #default="{ row }">
            <el-tag :type="statusType(row.status)" size="small">{{ statusText(row.status) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="进度" min-width="200">
          <template #default="{ row }">
            <span class="progress-text">{{ row.progress_text || '—' }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="created_at" label="创建时间" width="170" />
        <el-table-column label="操作" width="140">
          <template #default="{ row }">
            <el-button link type="primary" size="small" @click.stop="openJob(row)">查看</el-button>
            <el-button v-if="row.status === 'succeeded'" link type="success" size="small" @click.stop="download(row)">下载</el-button>
          </template>
        </el-table-column>
      </el-table>

      <el-empty v-else description="还没有任务，在上方提交一个生成任务吧" />
    </el-card>
  </div>
</template>

<script setup>
import { ref, computed, onActivated, onDeactivated, onBeforeUnmount, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { marked } from 'marked'
import { ElMessage } from 'element-plus'
import { store, takeRequirement, authHeaders, authHeader, setActiveJob } from '../store'

// 组件名用于 App.vue 中 <keep-alive include="BuildView"> 匹配（保留表单输入）
defineOptions({ name: 'BuildView' })

const router = useRouter()

const result = ref('')
const loading = ref(false)
const submitError = ref('')
const needLogin = ref(false)
const submitting = ref(false)
const peripherals = ref([])
const lastDone = ref(null)
const jobs = ref([])
const jobsLoading = ref(false)
const points = ref(null)
let timer = null

const rendered = computed(() => (result.value ? marked.parse(result.value) : ''))

onMounted(() => {
  loadJobs()
  startPolling()
})

onActivated(() => {
  const pending = takeRequirement()
  if (pending.requirement) store.build.requirement = pending.requirement
  if (pending.projectName && !store.build.projectName.trim()) store.build.projectName = pending.projectName
  loadJobs()
  startPolling()
})

onDeactivated(stopPolling)
onBeforeUnmount(stopPolling)

// 我的任务列表 + 最近一次成功任务（「继续优化」入口）
async function loadJobs() {
  if (!store.token) return
  jobsLoading.value = true
  try {
    const resp = await fetch('/api/jobs?limit=50', { headers: authHeader() })
    if (!resp.ok) return
    const data = await resp.json()
    jobs.value = data.jobs || []
    if (data.points !== undefined) { points.value = data.points; store.points = data.points }
    lastDone.value = jobs.value.find(j => j.status === 'succeeded') || null
  } catch (e) { /* 忽略 */ } finally {
    jobsLoading.value = false
  }
}

function startPolling() {
  if (timer || !store.token) return
  timer = setInterval(loadJobs, 10000)
}
function stopPolling() {
  if (timer) { clearInterval(timer); timer = null }
}

function statusText(s) {
  return { queued: '排队中', running: '生成中', succeeded: '已完成', failed: '失败', canceled: '已取消' }[s] || s
}
function statusType(s) {
  return { queued: 'info', running: 'primary', succeeded: 'success', failed: 'danger', canceled: 'info' }[s] || 'info'
}

function openJob(row) {
  router.push('/jobs/' + row.id)
}

async function download(row) {
  try {
    const resp = await fetch('/api/jobs/' + row.id + '/download', { headers: authHeader() })
    if (!resp.ok) { ElMessage.error('下载失败：文件不存在或已过期'); return }
    const ct = resp.headers.get('content-type') || ''
    if (!ct.includes('zip')) { ElMessage.error('下载内容异常，请重新生成'); return }
    const blob = await resp.blob()
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = (row.project_name || 'project') + '.zip'
    a.click()
    URL.revokeObjectURL(url)
  } catch (e) { ElMessage.error('下载失败：' + e.message) }
}

async function analyze() {
  if (!store.build.requirement.trim()) { ElMessage.warning('请先描述需求'); return }
  loading.value = true
  result.value = ''
  peripherals.value = []
  try {
    const resp = await fetch('/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders(), ...authHeader() },
      body: JSON.stringify({ requirement: store.build.requirement })
    })
    if (resp.status === 401) {
      submitError.value = '未登录，请先登录后再使用'
      needLogin.value = true
      ElMessage.error('请先登录')
      return
    }
    const data = await resp.json()
    if (data.code === 'INSUFFICIENT_POINTS') {
      ElMessage.error(data.error || '积分不足')
      return
    }
    result.value = data.result || JSON.stringify(data)
    peripherals.value = data.peripherals || []
  } catch (e) {
    result.value = '请求失败：' + e.message
  } finally {
    loading.value = false
  }
}

function buildSpec() {
  let spec = result.value
  if (store.build.reply) spec += '\n\n【用户对问题的回复】\n' + store.build.reply
  if (store.build.feedback) spec += '\n\n【用户对上一版代码的反馈】\n' + store.build.feedback
  return spec
}

async function build() {
  if (!store.build.projectName.trim() || !peripherals.value.length) return
  await submitJob(buildSpec())
}

async function continueOptimize() {
  if (!store.build.feedback.trim()) { ElMessage.warning('请先填写反馈'); return }
  await submitJob(buildSpec())
}

// 提交任务：只发一次 HTTP 请求，拿 job_id 后立刻跳详情页（生成在后台线程池里跑）
async function submitJob(spec) {
  submitting.value = true
  submitError.value = ''
  needLogin.value = false
  try {
    const resp = await fetch('/api/jobs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders(), ...authHeader() },
      body: JSON.stringify({
        project_name: store.build.projectName,
        spec,
        peripherals: peripherals.value
      })
    })
    if (resp.status === 401) {
      needLogin.value = true
      submitError.value = '请先登录后再生成代码'
      return
    }
    const data = await resp.json().catch(() => ({}))
    if (!resp.ok || !data.ok) {
      if (resp.status === 401 || data.code === 'UNAUTHORIZED') {
        needLogin.value = true
      }
      submitError.value = data.error || data.detail?.message || data.detail || ('提交失败：HTTP ' + resp.status)
      if (data.code === 'INSUFFICIENT_POINTS') ElMessage.error('积分不足，请联系客服充值')
      return
    }
    setActiveJob(data.job.id)
    if (data.points_left !== undefined) store.points = data.points_left
    store.build.feedback = ''
    ElMessage.success(data.queue_position > 1 ? `任务已提交，排队第 ${data.queue_position} 位` : '任务已提交，正在后台生成')
    router.push('/jobs/' + data.job.id)
  } catch (e) {
    submitError.value = '提交失败：' + e.message
  } finally {
    submitting.value = false
  }
}

function goJob(id) {
  router.push('/jobs/' + id)
}

function goLogin() {
  store.loginDialogOpen = true
}
</script>

<style scoped>
.build-page { max-width: 1000px; margin: 0 auto; }
.page-head { margin-bottom: 20px; }
.page-head h3 { margin: 0 0 6px; font-size: 20px; }
.desc { color: #909399; font-size: 13px; margin: 0; }
.active-job { margin-bottom: 16px; }
.block { margin-bottom: 20px; }
.block-title { font-weight: 600; font-size: 15px; }
.actions { margin-top: 14px; display: flex; gap: 12px; }
.markdown { font-size: 14px; line-height: 1.7; }
.markdown-scroll { max-height: 480px; overflow-y: auto; }
.markdown :deep(table) { border-collapse: collapse; margin: 12px 0; }
.markdown :deep(th), .markdown :deep(td) { border: 1px solid #dcdfe6; padding: 6px 12px; }
.markdown :deep(th) { background: #f5f7fa; }
.markdown :deep(h1), .markdown :deep(h2), .markdown :deep(h3) { margin: 16px 0 8px; }
.ptag { margin-right: 8px; }
.hint { color: #909399; font-size: 13px; }
.submit-error { margin-top: 14px; }
.last-done { margin-top: 8px; }
.block-head { display: flex; align-items: center; }
.block-head .head-right { margin-left: auto; display: flex; align-items: center; gap: 12px; }
.points { color: #e6a23c; font-size: 13px; font-weight: 600; }
.job-table { cursor: pointer; }
.progress-text { color: #606266; font-size: 13px; }
</style>
