import { reactive, watch } from 'vue'

// 从 localStorage 读 JSON（失败回退默认值）
function loadJSON(key, def) {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : def
  } catch (e) { return def }
}

// 页面间共享状态（方案页 / 代码生成页输入，切换页面不丢）
export const store = reactive({
  // 登录状态
  username: localStorage.getItem('username') || '',
  token: localStorage.getItem('token') || '',
  points: 0,   // 积分余额（登录后从 /api/me 拉取）
  loginDialogOpen: false,  // 登录/注册弹窗开关（任意页面都可唤起）

  // 当前任务 id（提交后写入 localStorage：刷新/关闭浏览器后仍能找回进度）
  activeJobId: localStorage.getItem('stm32web_active_job') || '',

  // 方案页状态（持久化）
  scheme: loadJSON('stm32web_scheme', {
    rawContent: '',        // 复杂方案整理输入
    simplified: '',        // 复杂方案整理结果
    topic: '',             // 题目（选填）
    selectedMaterials: [], // 选中的预设模块
    moduleResult: '',      // 选择模块/题目 生成的结果
    extraMaterials: '',    // 自定义：补充材料（文本）
    idea: ''               // 自定义：大概想法 + 需求补充
  }),

  // 代码生成页状态（持久化）
  build: loadJSON('stm32web_build', {
    requirement: '',       // 需求描述
    projectName: '',       // 项目名
    reply: '',             // 问题回复
    feedback: ''           // 继续讨论反馈
  }),

  // 报告生成页状态（持久化）
  // result 保存生成结果与进度：切换页面/刷新后不丢失
  report: (() => {
    const saved = loadJSON('stm32web_report', {
      projectName: '',       // 报告题目（写进 Word 封面）
      userInput: '',         // 项目方案
      recipeName: '开题报告', // 当前配方名
      template: '',          // 模板文件名（如 任务书.docx）
      sections: [],          // 章节列表 [{title, words, enabled}]
      refCount: 15           // 参考文献条数
    })
    saved.result = Object.assign({
      preview: [],           // 已生成章节 [{title, content}]
      refs: [],              // 参考文献
      currentTitle: '',      // 正在生成的章节
      doneCount: 0,
      totalCount: 0,
      done: false,           // 是否全部生成完
      downloadFile: '',
      errorMsg: '',
      generating: false
    }, saved.result || {})
    saved.result.generating = false   // 刷新后不会有残留的连接在跑
    return saved
  })(),

  // 方案页 → 代码生成页 一次性传递（跳转时写入，读取后清空）
  pendingRequirement: '',
  pendingProjectName: '',
  // 方案页 → 报告生成页 一次性传递
  pendingReport: ''
})

// 自动持久化（deep watch）
watch(() => store.scheme, (v) => { localStorage.setItem('stm32web_scheme', JSON.stringify(v)) }, { deep: true })
watch(() => store.build, (v) => { localStorage.setItem('stm32web_build', JSON.stringify(v)) }, { deep: true })
watch(() => store.report, (v) => { localStorage.setItem('stm32web_report', JSON.stringify(v)) }, { deep: true })

export function setLogin(username, token) {
  store.username = username
  store.token = token || ''
  localStorage.setItem('username', username)
  if (token) localStorage.setItem('token', token)
}

export function setActiveJob(jobId) {
  store.activeJobId = jobId || ''
  if (jobId) localStorage.setItem('stm32web_active_job', jobId)
  else localStorage.removeItem('stm32web_active_job')
}

export function clearLogin() {
  store.username = ''
  store.token = ''
  localStorage.removeItem('username')
  localStorage.removeItem('token')
}

// 方案页调用：把方案填入代码生成页的需求框；可同时带项目名（题目）
export function useAsRequirement(text, projectName) {
  store.pendingRequirement = text || ''
  store.pendingProjectName = projectName || ''
}

// 代码生成页读取后清空
export function takeRequirement() {
  const r = { requirement: store.pendingRequirement, projectName: store.pendingProjectName }
  store.pendingRequirement = ''
  store.pendingProjectName = ''
  return r
}

// 方案页调用：把方案文本带到报告生成页
export function useAsReport(text) {
  store.pendingReport = text || ''
}

// 报告生成页读取后清空
export function takeReport() {
  const v = store.pendingReport
  store.pendingReport = ''
  return v
}

// 调用 LLM 接口时带上身份：
//   X-Username    —— 用于 token 用量统计
//   Authorization —— 登录鉴权（后端 require_user 需要，缺失会 401）
export function authHeaders() {
  const h = {}
  if (store.username) h['X-Username'] = store.username
  if (store.token) h['Authorization'] = 'Bearer ' + store.token
  return h
}

// 登录鉴权（下载等需要登录的接口用）
export function authHeader() {
  return store.token ? { 'Authorization': 'Bearer ' + store.token } : {}
}

// 一键复制（带降级，兼容非 https 局域网环境）
export async function copyText(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch (e) { /* 走降级 */ }
  try {
    const ta = document.createElement('textarea')
    ta.value = text
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    const ok = document.execCommand('copy')
    document.body.removeChild(ta)
    return ok
  } catch (e) { return false }
}

// ---- 管理员（管理后台登录）----
export const adminStore = reactive({
  adminName: localStorage.getItem('adminName') || '',
  adminToken: localStorage.getItem('adminToken') || ''
})

export function setAdmin(name, token) {
  adminStore.adminName = name
  adminStore.adminToken = token || ''
  localStorage.setItem('adminName', name)
  if (token) localStorage.setItem('adminToken', token)
}

export function clearAdmin() {
  adminStore.adminName = ''
  adminStore.adminToken = ''
  localStorage.removeItem('adminName')
  localStorage.removeItem('adminToken')
}

export function adminHeaders() {
  return adminStore.adminToken ? { 'Authorization': 'Bearer ' + adminStore.adminToken } : {}
}
