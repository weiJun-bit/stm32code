<template>
  <div class="job-page">
    <div class="page-head">
      <h3>
        {{ job?.project_name || '任务详情' }}
        <el-tag v-if="status" :type="statusType" size="small" class="status-tag">{{ statusText }}</el-tag>
      </h3>
      <div class="head-actions">
        <el-button size="small" @click="router.push('/build')">返回列表</el-button>
        <el-button v-if="canCancel" size="small" type="warning" :loading="canceling" @click="cancelJob">取消任务</el-button>
        <el-button v-if="canRetry" size="small" type="primary" :loading="retrying" @click="retryJob">重试</el-button>
        <el-button v-if="doneInfo" size="small" type="success" :loading="downloading" @click="download">
          下载代码包（{{ doneInfo.zip }}）
        </el-button>
      </div>
    </div>

    <el-alert v-if="status === 'queued'" type="info" :closable="false" show-icon class="block"
      :title="queuePosition > 0 ? `排队中：前面还有 ${queuePosition - 1} 个任务` : '排队中，等待空闲 worker…'" />

    <!-- 进度：回放里程碑事件 + token 缓冲快照，刷新/断开后重连仍能恢复 -->
    <el-card v-if="progressLines.length || preview" shadow="never" class="block">
      <template #header><span class="block-title">生成进度</span></template>
      <el-progress :percentage="percent" :stroke-width="18" :show-text="true" />
      <div class="progress-lines">
        <div v-for="(s, i) in progressLines" :key="i" :class="['progress-line', s.done ? 'done' : s.current ? 'current' : 'pending']">
          <span class="step-icon">{{ s.done ? '✓' : s.current ? '▶' : '·' }}</span>
          <span class="step-title">{{ s.title }}</span>
          <span v-if="s.current && s.thinking" class="thinking-tag">
            AI 思考中{{ s.elapsed != null ? `（已等待 ${s.elapsed} 秒）` : '…' }}
          </span>
        </div>
      </div>

      <el-collapse v-if="preview" class="stream-collapse" :value="['preview']">
        <el-collapse-item :title="streamTitle" name="preview">
          <el-alert v-if="fixNotice" type="warning" :closable="false" show-icon :title="fixNotice" class="fix-alert" />
          <pre class="streaming-code">{{ preview }}</pre>
        </el-collapse-item>
      </el-collapse>
    </el-card>

    <!-- 完成 -->
    <el-card v-if="doneInfo" shadow="never" class="block">
      <template #header><span class="block-title">生成结果</span></template>
      <el-alert type="success" :closable="false" show-icon
        :title="doneInfo.compile && doneInfo.compile.fix_rounds > 0
          ? `代码生成完成（编译自检中 AI 自动修复了 ${doneInfo.compile.fix_rounds} 轮）`
          : '代码生成完成'" />
      <div v-if="doneInfo.compile" class="compile-result">
        <el-alert :type="doneInfo.compile.ok ? 'success' : 'error'" :closable="false" show-icon
          :title="doneInfo.compile.ok ? '编译自检通过：代码可正常编译' : '编译自检未通过，建议「重试」或继续反馈优化'" />
        <pre v-if="!doneInfo.compile.ok" class="compile-msg">{{ doneInfo.compile.message }}</pre>
      </div>
      <!-- 确定性校验（引脚/API 由代码判定，不交给模型） -->
      <div v-if="checkIssues.length" class="check-box">
        <div class="check-title">确定性校验（引脚 / API）</div>
        <div v-for="(it, i) in checkIssues" :key="i" class="check-item">
          <el-tag :type="it.level === 'error' ? 'danger' : 'warning'" size="small">
            {{ it.level === 'error' ? '必须修复' : '建议' }}
          </el-tag>
          <span class="check-text">{{ it.line ? `第 ${it.line} 行：` : '' }}{{ it.message }}</span>
        </div>
      </div>
      <div v-if="doneInfo.points_consumed !== undefined" class="points-info">
        本次消耗积分 {{ doneInfo.points_consumed }}，剩余 {{ doneInfo.points_left }}
      </div>
    </el-card>

    <!-- 失败 / 取消 -->
    <el-card v-if="errorText && status !== 'succeeded'" shadow="never" class="block">
      <template #header><span class="block-title">{{ status === 'canceled' ? '任务已取消' : '任务失败' }}</span></template>
      <el-alert type="error" :closable="false" show-icon :title="errorText" />
      <div class="points-info">预扣积分已全额退还。</div>
    </el-card>

    <!-- 任务信息 -->
    <el-card shadow="never" class="block">
      <template #header><span class="block-title">任务信息</span></template>
      <el-descriptions :column="3" size="small" border>
        <el-descriptions-item label="任务 ID">{{ jobId }}</el-descriptions-item>
        <el-descriptions-item label="创建时间">{{ job?.created_at || '—' }}</el-descriptions-item>
        <el-descriptions-item label="开始时间">{{ job?.started_at || '—' }}</el-descriptions-item>
        <el-descriptions-item label="完成时间">{{ job?.finished_at || '—' }}</el-descriptions-item>
        <el-descriptions-item label="预扣积分">{{ job?.points_reserved ?? '—' }}</el-descriptions-item>
        <el-descriptions-item label="实际消耗">{{ job?.points_charged ?? '—' }}</el-descriptions-item>
        <el-descriptions-item label="生成路线">{{ routeText }}</el-descriptions-item>
        <el-descriptions-item label="命中配方">{{ job?.recipe || '—' }}</el-descriptions-item>
      </el-descriptions>
    </el-card>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { store, authHeader, setActiveJob } from '../store'

const route = useRoute()
const router = useRouter()
const jobId = route.params.id

const job = ref(null)
const queuePosition = ref(0)
const progressLines = ref([])
const preview = ref('')
const fixNotice = ref('')
const streamTitle = ref('AI 实时生成的 main.c 预览')
const doneInfo = ref(null)
const checkIssues = ref([])
const errorText = ref('')
const downloading = ref(false)
const canceling = ref(false)
const retrying = ref(false)

let controller = null
let retryTimer = null
let reconnectTimer = null
let polls = 0

const status = computed(() => job.value?.status || '')
const FINISHED = ['succeeded', 'failed', 'canceled']
const isFinished = computed(() => FINISHED.includes(status.value))
const canCancel = computed(() => ['queued', 'running'].includes(status.value))
const canRetry = computed(() => ['failed', 'canceled'].includes(status.value))

const statusText = computed(() => ({
  queued: '排队中', running: '生成中', succeeded: '已完成', failed: '失败', canceled: '已取消'
}[status.value] || status.value))

const routeText = computed(() => ({
  L1: 'L1 配方直出', L2: 'L2 配方变体', L3: 'L3 自由生成'
}[job.value?.route] || '—'))

const statusType = computed(() => ({
  queued: 'info', running: 'primary', succeeded: 'success', failed: 'danger', canceled: 'info'
}[status.value] || 'info'))

const percent = computed(() => {
  const total = job.value?.total_steps || 8
  const done = progressLines.value.filter(s => s.done).length
  return Math.round((done / total) * 100)
})

async function loadJob() {
  try {
    const resp = await fetch('/api/jobs/' + jobId, { headers: authHeader() })
    if (resp.status === 401) { ElMessage.warning('请先登录'); return }
    if (!resp.ok) { ElMessage.error('任务不存在或无权访问'); return }
    const data = await resp.json()
    job.value = data.job
    queuePosition.value = data.queue_position || 0
    if (data.points !== undefined) store.points = data.points
    if (data.snapshot && data.snapshot.text && !preview.value) preview.value = data.snapshot.text
    if (status.value === 'succeeded') {
      doneInfo.value = doneInfo.value || {
        zip: (data.job.result_zip || '').split('/').pop(),
        compile: { ok: !!data.job.compile_ok, message: data.job.compile_msg || '', fix_rounds: data.job.turns || 0 },
        points_consumed: data.job.points_charged,
        points_left: data.points
      }
      if (store.activeJobId === jobId) setActiveJob('')
    }
    if (status.value === 'failed') {
      errorText.value = errorText.value || data.job.error || '任务执行失败'
    }
    if (status.value === 'canceled') {
      errorText.value = errorText.value || '任务已取消'
    }
  } catch (e) { /* 忽略轮询失败 */ }
}

// 订阅事件流：里程碑回放 + 快照 + 增量 token；结束后自动收尾
async function connect() {
  if (controller) controller.abort()
  controller = new AbortController()
  try {
    const resp = await fetch('/api/jobs/' + jobId + '/events?from=0', {
      headers: authHeader(), signal: controller.signal
    })
    if (!resp.ok || !resp.body) return
    const reader = resp.body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      let idx
      while ((idx = buffer.indexOf('\n\n')) !== -1) {
        const raw = buffer.slice(0, idx)
        buffer = buffer.slice(idx + 2)
        if (raw.startsWith(':')) continue
        const dataLine = raw.split('\n').find(l => l.startsWith('data: '))
        if (!dataLine) continue
        try { handleEvent(JSON.parse(dataLine.slice(6))) } catch (e) { /* 忽略单条解析错误 */ }
      }
    }
  } catch (e) {
    if (e.name !== 'AbortError') { /* 网络抖动，稍后重连 */ }
  } finally {
    controller = null
    await loadJob()
    if (!isFinished.value && polls < 20) scheduleReconnect()
  }
}

function scheduleReconnect() {
  polls += 1
  if (reconnectTimer) clearTimeout(reconnectTimer)
  reconnectTimer = setTimeout(() => { connect() }, 2000)
}

function updateProgress(event) {
  const idx = event.index || 0
  const title = event.title || ''
  if (event.type === 'thinking') {
    progressLines.value = progressLines.value.map((s, i) =>
      i === idx - 1
        ? { ...s, title, current: true, thinking: true, done: false, elapsed: event.elapsed }
        : { ...s, current: false, thinking: false }
    )
    if (!progressLines.value[idx - 1]) {
      progressLines.value[idx - 1] = { title, current: true, thinking: true, done: false, elapsed: event.elapsed }
    }
    return
  }
  if (event.type === 'step') {
    progressLines.value = progressLines.value.map((s, i) => ({ ...s, current: false, done: i <= idx - 2, thinking: false, elapsed: null }))
    progressLines.value[idx - 1] = { title, current: true, done: false, thinking: false, elapsed: null }
  }
}

function handleEvent(event) {
  if (event.type === 'snapshot') {
    preview.value = event.text || ''
  } else if (event.type === 'token') {
    preview.value += event.text || ''
  } else if (event.type === 'fix') {
    fixNotice.value = event.error
      ? `第 ${event.attempt} 轮修复：编译报错 → ${String(event.error).slice(0, 120)}…`
      : event.title
    if ((event.title || '').includes('正在修复')) {
      preview.value = ''
      streamTitle.value = `AI 正在修复 main.c（第 ${event.attempt}/${event.max} 轮）`
    } else if ((event.title || '').includes('重新编译')) {
      fixNotice.value = `第 ${event.attempt} 轮修复完成，正在重新编译验证…`
    }
    updateProgress({ type: 'thinking', index: event.index, total: event.total, title: event.title })
  } else if (event.type === 'check') {
    // 确定性校验结果（引脚冲突/禁用脚/不存在的 API），由后端代码判定
    checkIssues.value = event.issues || []
  } else if (event.type === 'step' || event.type === 'thinking') {
    updateProgress(event)
  } else if (event.type === 'done') {
    doneInfo.value = {
      zip: event.zip,
      compile: event.compile,
      points_consumed: event.points_consumed,
      points_left: event.points_left
    }
    if (event.points_left !== undefined) store.points = event.points_left
    if (event.compile && event.compile.checks) checkIssues.value = event.compile.checks
    progressLines.value = progressLines.value.map(s => ({ ...s, current: false, done: true, thinking: false }))
    if (job.value) job.value.status = 'succeeded'
    if (store.activeJobId === jobId) setActiveJob('')
  } else if (event.type === 'error') {
    errorText.value = event.error || '生成失败'
    if (event.points_left !== undefined) store.points = event.points_left
    if (job.value) job.value.status = 'failed'
    if (store.activeJobId === jobId) setActiveJob('')
  } else if (event.type === 'canceled') {
    errorText.value = event.error || '任务已取消'
    if (event.points_left !== undefined) store.points = event.points_left
    if (job.value) job.value.status = 'canceled'
    if (store.activeJobId === jobId) setActiveJob('')
  }
}

async function cancelJob() {
  canceling.value = true
  try {
    const resp = await fetch('/api/jobs/' + jobId + '/cancel', { method: 'POST', headers: authHeader() })
    const data = await resp.json().catch(() => ({}))
    if (!resp.ok) { ElMessage.error(data.detail || data.error || '取消失败'); return }
    if (data.points_left !== undefined) store.points = data.points_left
    ElMessage.success(data.message || '任务已取消')
    await loadJob()
  } catch (e) { ElMessage.error('取消失败：' + e.message) }
  finally { canceling.value = false }
}

async function retryJob() {
  retrying.value = true
  try {
    const resp = await fetch('/api/jobs/' + jobId + '/retry', { method: 'POST', headers: authHeader() })
    const data = await resp.json().catch(() => ({}))
    if (!resp.ok || !data.ok) { ElMessage.error(data.error || '重试失败'); return }
    if (data.points_left !== undefined) store.points = data.points_left
    setActiveJob(data.job.id)
    ElMessage.success('已提交重试任务')
    router.push('/jobs/' + data.job.id)
  } catch (e) { ElMessage.error('重试失败：' + e.message) }
  finally { retrying.value = false }
}

async function download() {
  downloading.value = true
  try {
    const resp = await fetch('/api/jobs/' + jobId + '/download', { headers: authHeader() })
    if (!resp.ok) { ElMessage.error('下载失败：文件不存在或已过期清理'); return }
    const ct = resp.headers.get('content-type') || ''
    if (!ct.includes('zip')) { ElMessage.error('下载内容异常，请重新生成'); return }
    const blob = await resp.blob()
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = doneInfo.value?.zip || (job.value?.project_name || 'project') + '.zip'
    a.click()
    URL.revokeObjectURL(url)
  } catch (e) { ElMessage.error('下载失败：' + e.message) }
  finally { downloading.value = false }
}

onMounted(async () => {
  if (store.activeJobId === jobId) setActiveJob(jobId)
  await loadJob()
  connect()
  // 排队阶段每 5 秒刷新一次排队位置（事件流此时没有新事件）
  retryTimer = setInterval(() => {
    if (!isFinished.value) loadJob()
  }, 5000)
})

onBeforeUnmount(() => {
  if (controller) controller.abort()
  if (retryTimer) clearInterval(retryTimer)
  if (reconnectTimer) clearTimeout(reconnectTimer)
})
</script>

<style scoped>
.job-page { max-width: 1000px; margin: 0 auto; }
.page-head { display: flex; align-items: center; gap: 12px; margin-bottom: 20px; flex-wrap: wrap; }
.page-head h3 { margin: 0; font-size: 20px; display: flex; align-items: center; gap: 10px; }
.status-tag { font-weight: 500; }
.head-actions { margin-left: auto; display: flex; gap: 8px; }
.block { margin-bottom: 20px; }
.block-title { font-weight: 600; font-size: 15px; }
.progress-lines { margin-top: 12px; display: flex; flex-direction: column; gap: 6px; }
.progress-line { display: flex; align-items: center; gap: 8px; font-size: 13px; }
.step-icon { width: 18px; text-align: center; }
.step-title { flex: 1; }
.progress-line.done { color: #67c23a; }
.progress-line.current { color: #409eff; font-weight: 500; }
.progress-line.pending { color: #c0c4cc; }
.thinking-tag {
  background: #ecf5ff; color: #409eff; padding: 2px 8px; border-radius: 10px;
  font-size: 11px; animation: pulse 1.5s ease-in-out infinite;
}
@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.5; }
}
.stream-collapse { margin-top: 14px; border: 1px solid #ebeef5; border-radius: 6px; }
.fix-alert { margin-bottom: 10px; }
.streaming-code {
  background: #1e1e2e; color: #cdd6f4; padding: 14px 16px; margin: 0;
  font-family: Consolas, "Courier New", monospace; font-size: 12px; line-height: 1.6;
  max-height: 420px; overflow-y: auto; white-space: pre-wrap; word-break: break-all;
  border-radius: 6px;
}
.compile-result { margin-top: 14px; }
.compile-msg {
  white-space: pre-wrap; background: #fef0f0; border: 1px solid #fde2e2; border-radius: 6px;
  padding: 10px; font-size: 12px; line-height: 1.6; max-height: 260px; overflow-y: auto;
  color: #c45656; margin: 8px 0 0;
}
.points-info { margin-top: 8px; font-size: 12px; color: #909399; }
.check-box { margin-top: 12px; border: 1px solid #ebeef5; border-radius: 6px; padding: 10px 12px; }
.check-title { font-size: 13px; font-weight: 600; color: #606266; margin-bottom: 8px; }
.check-item { display: flex; align-items: flex-start; gap: 8px; font-size: 12px; line-height: 1.7; color: #606266; }
.check-text { flex: 1; word-break: break-all; }
</style>
