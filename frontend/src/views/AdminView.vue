<template>
  <div class="admin-page">
    <!-- 顶栏 -->
    <div class="admin-header">
      <div class="admin-brand">管理后台</div>
      <template v-if="isLoggedIn">
        <span class="admin-name">{{ adminStore.adminName }}</span>
        <el-button size="small" @click="router.push('/')">返回网站</el-button>
        <el-button size="small" type="danger" @click="doLogout">退出登录</el-button>
      </template>
    </div>

    <!-- 未登录：登录卡片 -->
    <div v-if="!isLoggedIn" class="login-wrap">
      <el-card shadow="never" class="login-card">
        <template #header><span class="block-title">管理员登录</span></template>
        <el-form label-width="60px" @keyup.enter="doAdminLogin">
          <el-form-item label="账号"><el-input v-model="loginForm.username" placeholder="管理员账号" /></el-form-item>
          <el-form-item label="密码"><el-input v-model="loginForm.password" type="password" show-password placeholder="管理员密码" /></el-form-item>
          <el-form-item>
            <el-button type="primary" :loading="loggingIn" @click="doAdminLogin">登录</el-button>
          </el-form-item>
        </el-form>
        <el-alert type="info" :closable="false" title="默认账号 admin / admin123（在 backend/.env 里修改，商用前务必改）" />
      </el-card>
    </div>

    <!-- 已登录：管理内容 -->
    <el-tabs v-else v-model="tab" class="admin-tabs">
      <!-- 概览 -->
      <el-tab-pane label="概览" name="overview">
        <el-row :gutter="16" class="stat-row">
          <el-col :span="6"><div class="stat"><div class="stat-num">{{ overview.user_count }}</div><div class="stat-label">用户数</div></div></el-col>
          <el-col :span="6"><div class="stat"><div class="stat-num">{{ fmt(usage.total_tokens) }}</div><div class="stat-label">总 Token</div></div></el-col>
          <el-col :span="6"><div class="stat"><div class="stat-num">{{ usage.calls }}</div><div class="stat-label">总调用次数</div></div></el-col>
          <el-col :span="6"><div class="stat"><div class="stat-num">{{ overview.total_points }}</div><div class="stat-label">总积分</div></div></el-col>
        </el-row>

        <el-card shadow="never" class="block">
          <template #header><span class="block-title">服务器状态</span></template>
          <div class="server-row"><span class="server-label">CPU</span><el-progress :percentage="server.cpu_percent || 0" :color="levelColor(server.cpu_percent)" class="server-bar" /></div>
          <div class="server-row"><span class="server-label">内存</span><el-progress :percentage="server.memory ? server.memory.percent : 0" :color="levelColor(server.memory && server.memory.percent)" class="server-bar" /></div>
          <div class="server-row"><span class="server-label">磁盘</span><el-progress :percentage="server.disk ? server.disk.percent : 0" :color="levelColor(server.disk && server.disk.percent)" class="server-bar" /></div>
          <div class="server-meta" v-if="server.memory">
            内存 {{ bytes(server.memory.used) }}/{{ bytes(server.memory.total) }} ｜ 磁盘 {{ bytes(server.disk.used) }}/{{ bytes(server.disk.total) }} ｜ 运行 {{ uptime(server.uptime_seconds) }}
          </div>
        </el-card>

        <el-card shadow="never" class="block">
          <template #header><span class="block-title">Token 用量（按用途）</span></template>
          <el-table v-if="usage.by_purpose && usage.by_purpose.length" :data="usage.by_purpose" size="small">
            <el-table-column prop="purpose" label="用途" />
            <el-table-column prop="tokens" label="Token" width="140" align="right">
              <template #default="s">{{ fmt(s.row.tokens) }}</template>
            </el-table-column>
            <el-table-column prop="calls" label="调用次数" width="120" align="right" />
          </el-table>
          <el-empty v-else description="暂无用量" :image-size="60" />
        </el-card>
      </el-tab-pane>

      <!-- 用户管理 -->
      <el-tab-pane label="用户管理" name="users">
        <el-card shadow="never" class="block">
          <template #header>
            <span class="block-title">用户列表</span>
            <el-button size="small" type="primary" style="margin-left: 12px" @click="loadUsers">刷新</el-button>
          </template>
          <el-table :data="users" size="small" border>
            <el-table-column prop="username" label="用户名" min-width="140" show-overflow-tooltip />
            <el-table-column prop="phone" label="手机号" width="130">
              <template #default="s">{{ s.row.phone || '-' }}</template>
            </el-table-column>
            <el-table-column prop="points" label="积分" width="90" align="right" />
            <el-table-column prop="total_tokens" label="Token 用量" width="120" align="right">
              <template #default="s">{{ fmt(s.row.total_tokens) }}</template>
            </el-table-column>
            <el-table-column prop="calls" label="调用次数" width="100" align="right" />
            <el-table-column prop="created_at" label="注册时间" width="180" />
            <el-table-column label="操作" width="200" align="center">
              <template #default="s">
                <el-button size="small" @click="openPoints(s.row)">加积分</el-button>
                <el-button size="small" type="danger" @click="delUser(s.row)">删除</el-button>
              </template>
            </el-table-column>
          </el-table>
        </el-card>

        <el-card shadow="never" class="block">
          <template #header><span class="block-title">积分设置（四种服务单独定价）</span></template>
          <el-form label-width="160px" style="max-width: 560px">
            <el-form-item v-for="(label, tier) in pointsLabels" :key="tier" :label="label">
              <el-input-number v-model="pointsConfig.rates[tier]" :min="1" :step="100" controls-position="right" />
              <span class="rate-unit">token = 1 积分</span>
            </el-form-item>
            <div class="points-hint">生成对应服务时，按实际 token 用量扣积分（向上取整）；积分不足会拦截并提示联系客服充值。</div>
            <el-form-item style="margin-top: 8px">
              <el-button type="primary" @click="savePointsConfig">保存</el-button>
            </el-form-item>
          </el-form>
        </el-card>
      </el-tab-pane>

      <!-- 踩坑审核 -->
      <el-tab-pane label="踩坑审核" name="pits">
        <el-card shadow="never" class="block">
          <template #header>
            <span class="block-title">AI 自动采集的踩坑候选</span>
            <el-tag size="small" type="warning" style="margin-left: 10px">{{ pits.length }} 条待审核</el-tag>
          </template>
          <el-alert type="info" :closable="false" class="tip" title="生成代码时编译失败等异常会自动留档到这里。采纳后写入《库问题与补丁.md》，下次生成 AI 会自动避开；忽略则丢弃。" />
          <el-table v-if="pits.length" :data="pits" size="small" style="margin-top: 12px">
            <el-table-column prop="id" label="ID" width="60" />
            <el-table-column prop="source" label="来源" width="100" />
            <el-table-column prop="project_name" label="项目" width="180" show-overflow-tooltip />
            <el-table-column prop="content" label="内容" show-overflow-tooltip />
            <el-table-column prop="created_at" label="时间" width="160" />
            <el-table-column label="操作" width="150" align="center">
              <template #default="s">
                <el-button size="small" type="success" @click="approvePit(s.row)">采纳</el-button>
                <el-button size="small" type="danger" @click="rejectPit(s.row)">忽略</el-button>
              </template>
            </el-table-column>
          </el-table>
          <el-empty v-else description="暂无待审核的踩坑记录" :image-size="60" />
        </el-card>
      </el-tab-pane>

      <!-- 设置 -->
      <el-tab-pane label="设置" name="settings">
        <el-alert type="info" :closable="false" class="tip" title="四个档位可分别接不同的 AI：便宜档做方案整理/推荐、默认档做需求分析、强档写代码、报告档生成开题/任务书/设计报告。切换服务商只需选预设 + 填 key。" />

        <el-card v-for="(label, tier) in tierLabels" :key="tier" shadow="never" class="block">
          <template #header>
            <span class="block-title">{{ label }}</span>
            <el-tag size="small" style="margin-left: 10px">{{ tier }}</el-tag>
          </template>

          <el-form label-width="80px" style="max-width: 640px">
            <el-form-item label="服务商">
              <el-select v-model="tierForms[tier].preset" placeholder="选择预设（自动填地址和模型）" clearable @change="applyPreset(tier)">
                <el-option v-for="p in presets" :key="p.name" :label="p.name" :value="p.name" />
              </el-select>
            </el-form-item>
            <el-form-item label="Base URL">
              <el-input v-model="tierForms[tier].base_url" placeholder="https://api.deepseek.com" />
            </el-form-item>
            <el-form-item label="模型">
              <el-autocomplete
                v-model="tierForms[tier].model"
                :fetch-suggestions="(q, cb) => modelSuggestions(tier, q, cb)"
                placeholder="点击选择或直接输入模型名"
                clearable
                style="width: 100%"
              />
              <div class="field-hint">输入框内容即为生效值（无需回车）；点击下拉项可直接选择。</div>
            </el-form-item>
            <el-form-item label="API Key">
              <el-input v-model="tierForms[tier].api_key" type="password" show-password placeholder="sk-..." />
            </el-form-item>
            <el-form-item label="备用 Key">
              <el-input
                v-model="tierForms[tier].api_keys"
                type="textarea"
                :rows="2"
                placeholder="可选，一行一个或逗号分隔；与主 Key 轮询，遇限流自动切换"
              />
            </el-form-item>
            <el-form-item>
              <el-button type="primary" :loading="savingTier === tier" @click="saveTier(tier)">保存</el-button>
              <el-button :loading="testingTier === tier" @click="testTier(tier)">测试连接</el-button>
              <span v-if="testResults[tier]" class="test-result" :class="{ ok: testResults[tier].ok }">
                {{ testResults[tier].ok
                  ? '✓ ' + (testResults[tier].reply || '连接正常（思考型模型本次返回空内容，属正常）')
                  : '✗ ' + testResults[tier].error }}
              </span>
            </el-form-item>
          </el-form>
        </el-card>

        <el-card shadow="never" class="block">
          <template #header><span class="block-title">报告模板管理</span></template>
          <el-alert type="info" :closable="false" class="tip" title="上传学校的 .docx 模板替换对应报告类型。模板要求：正文格只写 __CONTENT__、题目格写 {{ project_name }}。" />
          <div v-for="t in templates" :key="t.name" class="tpl-row">
            <span class="tpl-name">{{ t.name }}</span>
            <el-tag :type="t.exists ? 'success' : 'info'" size="small">{{ t.exists ? '已上传' : '未上传（用默认）' }}</el-tag>
            <span class="tpl-size" v-if="t.size">{{ (t.size / 1024).toFixed(1) }} KB</span>
            <el-upload
              :show-file-list="false"
              :before-upload="(f) => beforeUploadTpl(t.name, f)"
              :http-request="(opt) => uploadTpl(t.name, opt)"
              style="margin-left: auto"
            >
              <el-button size="small" type="primary">上传替换</el-button>
            </el-upload>
          </div>
        </el-card>

        <el-card shadow="never" class="block">
          <template #header><span class="block-title">网站公告弹窗</span></template>
          <el-form label-width="70px" style="max-width: 640px">
            <el-form-item label="标题">
              <el-input v-model="announceForm.title" placeholder="弹窗标题，如：9年项目积累、代码一键生成" />
            </el-form-item>
            <el-form-item label="正文">
              <el-input v-model="announceForm.content" type="textarea" :rows="5" placeholder="弹窗正文（换行会保留）" />
            </el-form-item>
            <el-form-item>
              <el-button type="primary" @click="saveAnnouncement">保存</el-button>
            </el-form-item>
          </el-form>
        </el-card>

        <el-card shadow="never" class="block">
          <template #header><span class="block-title">左下角宣传栏（营销位）</span></template>
          <el-form label-width="70px" style="max-width: 640px">
            <el-form-item label="显示">
              <el-switch v-model="promoForm.enabled" />
              <span style="margin-left: 10px; color: #909399; font-size: 12px">关闭后侧边栏左下角不显示</span>
            </el-form-item>
            <el-form-item label="角标">
              <el-input v-model="promoForm.badge" maxlength="12" placeholder="如：毕设季 / 限时优惠" />
            </el-form-item>
            <el-form-item label="标题">
              <el-input v-model="promoForm.title" maxlength="40" placeholder="一句话卖点，如：3 天交出能跑的成品" />
            </el-form-item>
            <el-form-item label="文案">
              <el-input v-model="promoForm.text" type="textarea" :rows="3" maxlength="160" show-word-limit
                placeholder="1~2 句宣传文案（侧边栏空间小，别太长）" />
            </el-form-item>
            <el-form-item>
              <el-button type="primary" @click="savePromo">保存</el-button>
            </el-form-item>
          </el-form>
        </el-card>
      </el-tab-pane>

      <!-- 网站主页（网站说明页） -->
      <el-tab-pane label="网站主页" name="homepage">
        <el-card shadow="never" class="block">
          <template #header><span class="block-title">主页说明文字</span></template>
          <el-alert type="info" :closable="false" class="tip"
            title="这是网站首页（/）显示的内容，可写 1000~2000 字介绍。空行分段；以「一、二、三、」开头的行会自动显示为小标题。保存后刷新首页即可看到。" />
          <el-form label-width="70px" style="margin-top: 16px">
            <el-form-item label="标题">
              <el-input v-model="homepageForm.title" maxlength="80" show-word-limit placeholder="主页大标题" />
            </el-form-item>
            <el-form-item label="正文">
              <el-input v-model="homepageForm.content" type="textarea" :rows="20" maxlength="20000" show-word-limit
                placeholder="网站介绍、服务介绍等，空行分段" />
            </el-form-item>
            <el-form-item>
              <el-button type="primary" @click="saveHomepage">保存</el-button>
              <span class="field-hint" style="margin-left: 10px">当前 {{ homepageForm.content.length }} 字</span>
            </el-form-item>
          </el-form>
        </el-card>
      </el-tab-pane>

      <!-- 账号安全 -->
      <el-tab-pane label="账号安全" name="security">
        <el-card shadow="never" class="block">
          <template #header><span class="block-title">修改管理员密码</span></template>
          <el-alert type="warning" :closable="false" class="tip" title="密码至少 6 位。修改后当前登录状态不受影响，但请务必记录好新密码，旧密码将立即失效。" />
          <el-form label-width="100px" style="max-width: 480px; margin-top: 16px" @keyup.enter="doChangePwd">
            <el-form-item label="旧密码">
              <el-input v-model="pwdForm.old" type="password" show-password placeholder="当前管理员密码" />
            </el-form-item>
            <el-form-item label="新密码">
              <el-input v-model="pwdForm.next" type="password" show-password placeholder="至少 6 位" />
            </el-form-item>
            <el-form-item label="确认密码">
              <el-input v-model="pwdForm.confirm" type="password" show-password placeholder="再次输入新密码" />
            </el-form-item>
            <el-form-item>
              <el-button type="primary" :loading="changingPwd" @click="doChangePwd">确认修改</el-button>
            </el-form-item>
          </el-form>
        </el-card>
      </el-tab-pane>
    </el-tabs>

    <!-- 加积分弹窗 -->
    <el-dialog v-model="pointsVisible" title="调整积分" width="360px">
      <p class="points-user">用户：{{ pointsTarget }}</p>
      <el-form label-width="80px">
        <el-form-item label="积分增减">
          <el-input-number v-model="pointsDelta" :min="-99999" :max="99999" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="pointsVisible = false">取消</el-button>
        <el-button type="primary" @click="doAddPoints">确定</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { adminStore, setAdmin, clearAdmin, adminHeaders } from '../store'

const router = useRouter()
const tab = ref('overview')
const isLoggedIn = computed(() => !!adminStore.adminToken)

const loginForm = ref({ username: '', password: '' })
const loggingIn = ref(false)

const overview = ref({ user_count: 0, total_points: 0 })
const usage = ref({ total_tokens: 0, calls: 0, by_purpose: [] })
const server = ref({})
const users = ref([])

const tierLabels = ref({})
const tierForms = reactive({})
const tierPresetModels = reactive({})  // 每个 tier 当前预设对应的模型候选列表
const presets = ref([])
const savingTier = ref('')
const testingTier = ref('')
const testResults = reactive({})

const pointsVisible = ref(false)
const pointsTarget = ref('')
const pointsDelta = ref(10)

const templates = ref([])
const pointsConfig = ref({ rates: {} })
const pointsLabels = { cheap: '方案整理/推荐', normal: '需求分析', strong: '代码生成', report: '报告生成' }
const announceForm = ref({ title: '', content: '' })
const promoForm = ref({ enabled: true, badge: '', title: '', text: '' })
const homepageForm = ref({ title: '', content: '' })
const pits = ref([])
const pwdForm = ref({ old: '', next: '', confirm: '' })
const changingPwd = ref(false)

let timer = null

async function api(path, options = {}) {
  const resp = await fetch(path, { ...options, headers: { ...(options.headers || {}), ...adminHeaders() } })
  return resp
}

async function loadOverview() { try { overview.value = await (await api('/api/admin/overview')).json() } catch (e) {} }
async function loadUsage() { try { usage.value = await (await api('/api/usage')).json() } catch (e) {} }
async function loadServer() { try { server.value = await (await api('/api/server/status')).json() } catch (e) {} }
async function loadUsers() { try { users.value = await (await api('/api/admin/users')).json() } catch (e) {} }

async function loadLlm() {
  try {
    const d = await (await api('/api/admin/llm')).json()
    tierLabels.value = d.tier_labels || {}
    for (const t of Object.keys(d.tiers || {})) {
      const cfg = d.tiers[t] || {}
      tierForms[t] = {
        base_url: cfg.base_url || '', model: cfg.model || '',
        api_key: cfg.api_key || '', api_keys: cfg.api_keys || '', preset: ''
      }
    }
  } catch (e) { console.error(e) }
}
async function loadPresets() {
  try {
    presets.value = await (await api('/api/admin/llm/presets')).json()
    // 预设加载完后，把已有的 tier 配置匹配上 preset + 候选模型
    for (const t of Object.keys(tierForms)) autoMatchPreset(t)
  } catch (e) {}
}
async function loadTemplates() { try { templates.value = await (await api('/api/admin/templates')).json() } catch (e) {} }
async function loadPointsConfig() {
  try {
    const d = await (await api('/api/admin/points/config')).json()
    if (d.rates) pointsConfig.value.rates = d.rates
  } catch (e) {}
}
async function savePointsConfig() {
  try {
    const resp = await api('/api/admin/points/config', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ rates: pointsConfig.value.rates }) })
    const data = await resp.json()
    if (data.ok) ElMessage.success('已保存')
    else ElMessage.error(data.error || '保存失败')
  } catch (e) { ElMessage.error('保存失败：' + e.message) }
}

async function loadAnnouncement() {
  try {
    const d = await (await api('/api/admin/announcement')).json()
    announceForm.value = { title: d.title || '', content: d.content || '' }
  } catch (e) {}
}
async function saveAnnouncement() {
  try {
    const resp = await api('/api/admin/announcement', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(announceForm.value) })
    const data = await resp.json()
    if (data.ok) ElMessage.success('公告已保存')
    else ElMessage.error(data.error || '保存失败')
  } catch (e) { ElMessage.error('保存失败：' + e.message) }
}

async function loadPromo() {
  try {
    const d = await (await api('/api/admin/promo')).json()
    promoForm.value = {
      enabled: d.promo_enabled !== '0',
      badge: d.promo_badge || '',
      title: d.promo_title || '',
      text: d.promo_text || ''
    }
  } catch (e) {}
}
async function savePromo() {
  try {
    const resp = await api('/api/admin/promo', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(promoForm.value) })
    const data = await resp.json()
    if (data.ok) ElMessage.success('宣传栏已保存（刷新页面生效）')
    else ElMessage.error(data.error || '保存失败')
  } catch (e) { ElMessage.error('保存失败：' + e.message) }
}

async function loadHomepage() {
  try {
    const d = await (await api('/api/admin/homepage')).json()
    homepageForm.value = { title: d.homepage_title || '', content: d.homepage_content || '' }
  } catch (e) {}
}
async function saveHomepage() {
  try {
    const resp = await api('/api/admin/homepage', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(homepageForm.value) })
    const data = await resp.json()
    if (data.ok) ElMessage.success('主页已保存（刷新首页生效）')
    else ElMessage.error(data.error || '保存失败')
  } catch (e) { ElMessage.error('保存失败：' + e.message) }
}

function beforeUploadTpl(name, file) {
  if (!file.name.toLowerCase().endsWith('.docx')) {
    ElMessage.warning('只支持 .docx 文件')
    return false
  }
  return true
}

async function uploadTpl(name, opt) {
  const fd = new FormData()
  fd.append('name', name)
  fd.append('file', opt.file)
  try {
    const resp = await fetch('/api/admin/template/upload', { method: 'POST', headers: adminHeaders(), body: fd })
    const data = await resp.json()
    if (data.ok) { ElMessage.success(`「${name}」已更新`); loadTemplates() }
    else ElMessage.error(data.detail || data.error || '上传失败')
  } catch (e) { ElMessage.error('上传失败：' + e.message) }
}

function loadAll() {
  loadOverview()
  loadUsage()
  loadServer()
  loadUsers()
  loadLlm()
  loadPresets()
  loadTemplates()
  loadPointsConfig()
  loadAnnouncement()
  loadPromo()
  loadHomepage()
  loadPits()
}

async function loadPits() {
  try {
    const d = await (await api('/api/admin/pits')).json()
    pits.value = d.pits || []
  } catch (e) { console.error(e) }
}

async function approvePit(row) {
  try {
    const resp = await api(`/api/admin/pits/${row.id}/approve`, { method: 'POST' })
    const data = await resp.json()
    if (data.ok) { ElMessage.success('已采纳并写入《库问题与补丁.md》'); loadPits() }
    else ElMessage.error(data.error || '采纳失败')
  } catch (e) { ElMessage.error('采纳失败：' + e.message) }
}

async function rejectPit(row) {
  try {
    await api(`/api/admin/pits/${row.id}/reject`, { method: 'POST' })
    ElMessage.success('已忽略')
    loadPits()
  } catch (e) { ElMessage.error('操作失败：' + e.message) }
}

async function doAdminLogin() {
  if (!loginForm.value.username || !loginForm.value.password) { ElMessage.warning('请输入账号密码'); return }
  loggingIn.value = true
  try {
    const resp = await fetch('/api/admin/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(loginForm.value) })
    const data = await resp.json()
    if (data.ok) {
      setAdmin(data.username, data.token)
      loginForm.value = { username: '', password: '' }
      ElMessage.success('登录成功')
      loadAll()
      timer = setInterval(loadServer, 5000)
    } else { ElMessage.error(data.detail || '登录失败') }
  } catch (e) { ElMessage.error('登录失败：' + e.message) } finally { loggingIn.value = false }
}

function doLogout() {
  clearAdmin()
  if (timer) clearInterval(timer)
  tab.value = 'overview'
  ElMessage.success('已退出')
}

async function doChangePwd() {
  const { old: oldPwd, next: nextPwd, confirm: confirmPwd } = pwdForm.value
  if (!oldPwd || !nextPwd || !confirmPwd) { ElMessage.warning('请完整填写三项'); return }
  if (nextPwd.length < 6) { ElMessage.warning('新密码至少 6 位'); return }
  if (nextPwd !== confirmPwd) { ElMessage.warning('两次输入的新密码不一致'); return }
  if (nextPwd === oldPwd) { ElMessage.warning('新密码不能和旧密码相同'); return }
  changingPwd.value = true
  try {
    const resp = await fetch('/api/admin/password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...adminHeaders() },
      body: JSON.stringify({ old_password: oldPwd, new_password: nextPwd })
    })
    const data = await resp.json()
    if (resp.ok && data.ok) {
      ElMessage.success('密码修改成功')
      pwdForm.value = { old: '', next: '', confirm: '' }
    } else {
      ElMessage.error(data.detail || data.error || '修改失败')
    }
  } catch (e) { ElMessage.error('修改失败：' + e.message) } finally { changingPwd.value = false }
}

onMounted(() => {
  if (isLoggedIn.value) {
    loadAll()
    timer = setInterval(loadServer, 5000)
  }
})
onUnmounted(() => { if (timer) clearInterval(timer) })

function applyPreset(tier) {
  const name = tierForms[tier].preset
  if (!name) return
  const p = presets.value.find(x => x.name === name)
  if (p) {
    tierForms[tier].base_url = p.base_url
    tierPresetModels[tier] = p.models || []
    // 优先沿用当前模型（如果在候选里），否则选第一个
    if (!p.models.includes(tierForms[tier].model)) {
      tierForms[tier].model = p.models[0] || ''
    }
  }
}

// 当后端返回当前配置时，自动匹配 preset 并填充候选模型
function autoMatchPreset(tier) {
  const cfg = tierForms[tier]
  if (!cfg || !cfg.base_url) return
  const p = presets.value.find(x => x.base_url === cfg.base_url)
  if (p) {
    cfg.preset = p.name
    tierPresetModels[tier] = p.models || []
  }
}

// el-autocomplete 的候选模型：按当前 tier 的预设模型过滤
function modelSuggestions(tier, query, cb) {
  const list = tierPresetModels[tier] || []
  const q = (query || '').toLowerCase()
  cb(list.filter(m => !q || m.toLowerCase().includes(q)).map(m => ({ value: m })))
}

async function saveTier(tier) {
  savingTier.value = tier
  try {
    const resp = await api('/api/admin/llm', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tier, ...tierForms[tier] }) })
    const data = await resp.json()
    if (data.ok) { ElMessage.success('已保存并生效') } else { ElMessage.error(data.error || '保存失败') }
  } catch (e) { ElMessage.error('保存失败：' + e.message) } finally { savingTier.value = '' }
}

async function testTier(tier) {
  testingTier.value = tier
  testResults[tier] = null
  try {
    const resp = await api('/api/admin/llm/test', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tier }) })
    testResults[tier] = await resp.json()
  } catch (e) { testResults[tier] = { ok: false, error: e.message } } finally { testingTier.value = '' }
}

function openPoints(row) {
  pointsTarget.value = row.username
  pointsDelta.value = 10
  pointsVisible.value = true
}

async function doAddPoints() {
  try {
    const resp = await api('/api/admin/points', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: pointsTarget.value, delta: pointsDelta.value }) })
    const data = await resp.json()
    if (data.ok) {
      ElMessage.success(`已调整，当前积分 ${data.points}`)
      pointsVisible.value = false
      loadUsers()
      loadOverview()
    } else { ElMessage.error(data.error || '操作失败') }
  } catch (e) { ElMessage.error('操作失败：' + e.message) }
}

async function delUser(row) {
  try {
    await ElMessageBox.confirm(`确定删除用户「${row.username}」？该操作不可恢复。`, '删除确认', { type: 'warning', confirmButtonText: '删除', cancelButtonText: '取消' })
  } catch (e) { return }
  try {
    const resp = await api('/api/admin/user/delete', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: row.username }) })
    const data = await resp.json()
    if (data.ok) { ElMessage.success('已删除'); loadUsers(); loadOverview() }
    else ElMessage.error(data.error || '删除失败')
  } catch (e) { ElMessage.error('删除失败：' + e.message) }
}

function fmt(n) {
  n = n || 0
  if (n >= 1000000) return (n / 1000000).toFixed(2) + 'M'
  if (n >= 1000) return (n / 1000).toFixed(1) + 'K'
  return String(n)
}
function bytes(b) {
  if (!b) return '0 B'
  const gb = 1024 * 1024 * 1024, mb = 1024 * 1024
  if (b >= gb) return (b / gb).toFixed(1) + ' GB'
  if (b >= mb) return (b / mb).toFixed(0) + ' MB'
  return (b / 1024).toFixed(0) + ' KB'
}
function uptime(s) {
  if (!s) return '-'
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60)
  if (d > 0) return d + ' 天 ' + h + ' 小时'
  if (h > 0) return h + ' 小时 ' + m + ' 分'
  return m + ' 分钟'
}
function levelColor(p) {
  p = p || 0
  if (p >= 80) return '#f56c6c'
  if (p >= 60) return '#e6a23c'
  return '#409eff'
}
</script>

<style scoped>
.admin-page { min-height: 100vh; background: #f5f7fa; }
.admin-header { height: 56px; background: #fff; border-bottom: 1px solid #e4e7ed; display: flex; align-items: center; gap: 12px; padding: 0 24px; }
.admin-brand { font-size: 16px; font-weight: 700; color: #303133; flex: 1; }
.admin-name { color: #409eff; font-size: 13px; }

.login-wrap { display: flex; justify-content: center; padding: 80px 0; }
.login-card { width: 380px; }
.block-title { font-weight: 600; font-size: 15px; }

.admin-tabs { padding: 0 24px 24px; }
.tip { margin-bottom: 16px; }
.stat-row { text-align: center; margin-bottom: 8px; }
.stat { padding: 18px 0; background: #fff; border-radius: 8px; box-shadow: 0 1px 3px rgba(0,0,0,.06); }
.stat-num { font-size: 26px; font-weight: 700; color: #409eff; }
.stat-label { color: #909399; font-size: 13px; margin-top: 4px; }
.block { margin-top: 16px; }
.server-row { display: flex; align-items: center; gap: 12px; margin-bottom: 14px; }
.server-label { width: 50px; color: #606266; font-size: 13px; flex-shrink: 0; }
.server-bar { flex: 1; }
.server-meta { color: #909399; font-size: 12px; margin-top: 6px; }
.points-user { margin: 0 0 12px; color: #303133; }
.test-result { margin-left: 12px; font-size: 13px; }
.test-result.ok { color: #67c23a; }
.test-result:not(.ok) { color: #f56c6c; }
.field-hint { font-size: 12px; color: #909399; line-height: 1.5; }
.tpl-row { display: flex; align-items: center; gap: 12px; padding: 10px 0; border-bottom: 1px solid #f0f2f5; }
.tpl-row:last-child { border-bottom: none; }
.tpl-name { font-weight: 600; color: #303133; width: 130px; }
.tpl-size { color: #909399; font-size: 12px; }
.points-hint { color: #909399; font-size: 12px; line-height: 1.6; margin-top: -8px; }
.rate-unit { color: #909399; font-size: 12px; margin-left: 8px; }
</style>
