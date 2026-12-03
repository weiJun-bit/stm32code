<template>
  <router-view v-if="isAdmin" />
  <el-container v-else class="app">
    <!-- 移动端遮罩层 -->
    <div v-if="mobileMenuOpen" class="mobile-mask" @click="mobileMenuOpen = false"></div>

    <!-- 侧边栏 -->
    <el-aside :width="asideWidth" class="aside" :class="{ 'aside-mobile': isMobile, 'aside-mobile-open': isMobile && mobileMenuOpen }">
      <div class="brand">
        <svg class="logo" viewBox="0 0 40 40" width="30" height="30">
          <rect x="9" y="9" width="22" height="22" rx="3" fill="#409eff"/>
          <rect x="15" y="15" width="10" height="10" rx="1.5" fill="#ffffff"/>
          <g stroke="#409eff" stroke-width="2.5" stroke-linecap="round">
            <line x1="14" y1="9" x2="14" y2="3"/><line x1="20" y1="9" x2="20" y2="3"/>
            <line x1="26" y1="9" x2="26" y2="3"/><line x1="14" y1="31" x2="14" y2="37"/>
            <line x1="20" y1="31" x2="20" y2="37"/><line x1="26" y1="31" x2="26" y2="37"/>
            <line x1="9" y1="14" x2="3" y2="14"/><line x1="9" y1="20" x2="3" y2="20"/>
            <line x1="9" y1="26" x2="3" y2="26"/><line x1="31" y1="14" x2="37" y2="14"/>
            <line x1="31" y1="20" x2="37" y2="20"/><line x1="31" y1="26" x2="37" y2="26"/>
          </g>
        </svg>
        <span class="brand-name">迈斯格项目助手</span>
      </div>

      <el-menu :default-active="activeMenu" router class="menu" background-color="transparent" text-color="#c0c4cc" active-text-color="#409eff" @select="onMenuSelect">
        <el-menu-item index="/">
          <el-icon><House /></el-icon><span>网站介绍</span>
        </el-menu-item>
        <el-menu-item index="/scheme">
          <el-icon><Document /></el-icon><span>方案生成</span>
        </el-menu-item>
        <el-menu-item index="/build">
          <el-icon><Cpu /></el-icon><span>代码生成</span>
        </el-menu-item>
        <el-menu-item index="/report">
          <el-icon><Document /></el-icon><span>报告生成</span>
        </el-menu-item>
        <el-menu-item index="/about">
          <el-icon><Picture /></el-icon><span>实物展示</span>
        </el-menu-item>
        <el-menu-item index="/teach">
          <el-icon><VideoPlay /></el-icon><span>教学栏目</span>
        </el-menu-item>
        <el-menu-item index="/profile">
          <el-icon><User /></el-icon><span>个人信息</span>
        </el-menu-item>
      </el-menu>

      <!-- 左下角宣传栏 -->
      <div v-if="promo && promo.enabled" class="promo">
        <span v-if="promo.badge" class="promo-badge">{{ promo.badge }}</span>
        <div class="promo-title">{{ promo.title }}</div>
        <div class="promo-text">{{ promo.text }}</div>
      </div>
    </el-aside>

    <el-container class="main">
      <el-header class="header">
        <el-button v-if="isMobile" class="menu-toggle" text @click="mobileMenuOpen = !mobileMenuOpen">
          <el-icon :size="20"><Menu /></el-icon>
        </el-button>
        <span class="page-title">{{ currentTitle }}</span>
        <div class="user-area">
          <template v-if="username">
            <span class="uname">{{ username }}</span>
            <span class="points" title="积分余额">积分 {{ store.points }}</span>
            <el-button size="small" @click="logout">退出</el-button>
          </template>
          <el-button v-else size="small" type="primary" @click="store.loginDialogOpen = true">登录 / 注册</el-button>
        </div>
      </el-header>

      <el-main class="content">
        <keep-alive include="BuildView">
          <router-view />
        </keep-alive>
      </el-main>
    </el-container>

    <!-- 登录 / 注册 -->
    <el-dialog v-model="store.loginDialogOpen" :title="authMode === 'login' ? '登录' : '注册'" width="400px">
      <el-form label-width="70px">
        <el-form-item label="用户名"><el-input v-model="loginForm.username" placeholder="请输入用户名" /></el-form-item>
        <el-form-item v-if="authMode === 'register'" label="手机号"><el-input v-model="loginForm.phone" placeholder="11 位手机号，用于找回密码" maxlength="11" /></el-form-item>
        <el-form-item label="密码"><el-input v-model="loginForm.password" type="password" show-password placeholder="请输入密码（至少 6 位）" /></el-form-item>
        <el-form-item v-if="authMode === 'register'" label="确认密码"><el-input v-model="loginForm.confirmPassword" type="password" show-password placeholder="再次输入密码" /></el-form-item>
      </el-form>
      <template #footer>
        <div class="auth-footer">
          <el-button text type="primary" @click="toggleMode">
            {{ authMode === 'login' ? '没有账号？去注册' : '已有账号？去登录' }}
          </el-button>
          <el-button type="primary" @click="submitAuth">{{ authMode === 'login' ? '登录' : '注册' }}</el-button>
        </div>
      </template>
    </el-dialog>

    <!-- 网站公告弹窗（打开时显示，后台可改标题/正文） -->
    <el-dialog v-model="announceVisible" :title="announceTitle" width="480px" :close-on-click-modal="false" align-center>
      <div class="announce-content">{{ announceContent }}</div>
      <template #footer>
        <el-button type="primary" @click="announceVisible = false">知道了</el-button>
      </template>
    </el-dialog>

    <!-- 全局悬浮窗：客服联系方式（微信 4 个 + QQ 2 个；改下面 contacts 数组即可维护） -->
    <div class="float-bar">
      <el-popover v-for="c in contacts" :key="c.label" placement="left" trigger="hover" :width="200">
        <template #reference>
          <div class="float-btn" :style="{ background: c.color }">
            <el-icon :size="20"><Service /></el-icon>
            <span>{{ c.label }}</span>
          </div>
        </template>
        <div class="float-card">
          <img v-if="c.qr" :src="c.qr" class="float-qr-img" :alt="c.label" />
          <div class="float-tip" :class="{ copyable: c.qq }" @click="copyQQ(c)">{{ c.tip }}<span v-if="c.qq" class="copy-hint">点击复制</span></div>
        </div>
      </el-popover>
    </div>
  </el-container>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { Document, Cpu, VideoPlay, Picture, User, Service, Menu, House } from '@element-plus/icons-vue'
import { store, setLogin, clearLogin, copyText } from './store'

const route = useRoute()
const router = useRouter()

const activeMenu = computed(() => route.path)
const currentTitle = computed(() => route.meta.title || '迈斯格项目助手')
const username = computed(() => store.username)
const isAdmin = computed(() => route.path.startsWith('/admin'))

// 移动端响应式
const isMobile = ref(false)
const mobileMenuOpen = ref(false)
const asideWidth = computed(() => isMobile.value ? (mobileMenuOpen.value ? '220px' : '0') : '220px')

function checkMobile() {
  isMobile.value = window.innerWidth <= 768
  if (!isMobile.value) mobileMenuOpen.value = false
}
function onMenuSelect() {
  if (isMobile.value) mobileMenuOpen.value = false
}

onMounted(() => { checkMobile(); window.addEventListener('resize', checkMobile) })
onUnmounted(() => { window.removeEventListener('resize', checkMobile) })

// 客服联系方式（微信 4 个 + QQ 2 个；二维码图片放 frontend/public/qrcode/）
const contacts = [
  { label: '客服刘老师', color: '#07c160', qr: '/qrcode/liu.png', tip: '微信扫码添加' },
  { label: '客服庄老师', color: '#07c160', qr: '/qrcode/zhuang.png', tip: '微信扫码添加' },
  { label: '客服江老师', color: '#07c160', qr: '/qrcode/jiang.jpg', tip: '微信扫码添加' },
  { label: '客服赵老师', color: '#07c160', qr: '/qrcode/zhao.png', tip: '微信扫码添加' },
  { label: '售后张老师', color: '#12b7f5', qr: '', qq: '3579193445', tip: 'QQ：3579193445' },
  { label: '售后窦老师', color: '#12b7f5', qr: '', qq: '2725611028', tip: 'QQ：2725611028' }
]

async function copyQQ(c) {
  if (!c.qq) return
  const ok = await copyText(c.qq)
  if (ok) ElMessage.success('已复制 QQ 号：' + c.qq)
  else ElMessage.warning('复制失败，请手动复制：' + c.qq)
}

const authMode = ref('login')   // 'login' | 'register'
const loginForm = ref({ username: '', password: '', phone: '', confirmPassword: '' })

function toggleMode() {
  authMode.value = authMode.value === 'login' ? 'register' : 'login'
}

function submitAuth() {
  if (authMode.value === 'login') doLogin()
  else doRegister()
}

async function doLogin() {
  try {
    const resp = await fetch('/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: loginForm.value.username, password: loginForm.value.password }) })
    const data = await resp.json()
    if (data.ok) {
      setLogin(data.username, data.token)
      store.loginDialogOpen = false
      loginForm.value = { username: '', password: '', phone: '', confirmPassword: '' }
      authMode.value = 'login'
      ElMessage.success('登录成功')
      loadPoints()
    } else { ElMessage.error(data.detail || '登录失败') }
  } catch (e) { ElMessage.error('登录失败：' + e.message) }
}

async function doRegister() {
  const f = loginForm.value
  if (!f.username.trim() || !f.password) { ElMessage.warning('请输入用户名和密码'); return }
  if (!/^1\d{10}$/.test(f.phone)) { ElMessage.warning('请输入正确的 11 位手机号'); return }
  if (f.password.length < 6) { ElMessage.warning('密码至少 6 位'); return }
  if (f.password !== f.confirmPassword) { ElMessage.warning('两次输入的密码不一致'); return }
  try {
    const resp = await fetch('/api/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: f.username, password: f.password, phone: f.phone }) })
    const data = await resp.json()
    if (data.ok) {
      ElMessage.success('注册成功，请登录')
      authMode.value = 'login'
      loginForm.value = { username: '', password: '', phone: '', confirmPassword: '' }
    } else { ElMessage.error(data.detail || '注册失败') }
  } catch (e) { ElMessage.error('注册失败：' + e.message) }
}

function logout() {
  clearLogin()
  store.points = 0
  ElMessage.success('已退出')
}

async function loadPoints() {
  if (!store.token) return
  try {
    const resp = await fetch('/api/me', { headers: { 'Authorization': 'Bearer ' + store.token } })
    const data = await resp.json()
    if (data.username) store.points = data.points || 0
  } catch (e) { /* 忽略 */ }
}

const announceVisible = ref(false)
const announceTitle = ref('')
const announceContent = ref('')

async function loadAnnouncement() {
  try {
    const resp = await fetch('/api/announcement')
    const data = await resp.json()
    if (data.title && data.content) {
      announceTitle.value = data.title
      announceContent.value = data.content
      announceVisible.value = true
    }
  } catch (e) { /* 忽略 */ }
}

const promo = ref(null)

async function loadPromo() {
  try {
    const d = await (await fetch('/api/promo')).json()
    promo.value = {
      enabled: d.promo_enabled !== '0',
      badge: d.promo_badge || '',
      title: d.promo_title || '',
      text: d.promo_text || ''
    }
  } catch (e) { /* 忽略 */ }
}

onMounted(() => {
  if (store.token) loadPoints()
  loadAnnouncement()
  loadPromo()
})
</script>

<style scoped>
.app { height: 100vh; }
.aside { background: #1f2d3d; display: flex; flex-direction: column; }
.brand { display: flex; align-items: center; gap: 10px; padding: 18px 16px; border-bottom: 1px solid rgba(255,255,255,.06); }
.brand-name { color: #fff; font-size: 15px; font-weight: 600; }
.menu { border-right: none; flex: 1; min-height: 0; overflow-y: auto; }

/* 左下角宣传栏 */
.promo {
  position: relative; overflow: hidden;
  margin: 12px; padding: 14px 12px 12px; border-radius: 10px;
  background: linear-gradient(135deg, #ff8a1f 0%, #f5484f 100%);
  color: #fff; box-shadow: 0 6px 18px rgba(245, 72, 79, .3);
}
.promo-badge {
  display: inline-block; margin-bottom: 6px; padding: 1px 8px;
  font-size: 11px; letter-spacing: .5px; border-radius: 9px;
  background: rgba(255, 255, 255, .24);
}
.promo-title { position: relative; font-size: 15px; font-weight: 700; line-height: 1.35; margin-bottom: 6px; }
.promo-text { position: relative; font-size: 12px; line-height: 1.6; opacity: .94; }
.main { background: #f5f7fa; }
.header { display: flex; align-items: center; gap: 12px; background: #fff; border-bottom: 1px solid #e4e7ed; }
.page-title { font-size: 16px; font-weight: 600; color: #303133; }
.user-area { margin-left: auto; display: flex; align-items: center; gap: 8px; }
.uname { color: #409eff; font-size: 13px; }
.points { color: #e6a23c; font-size: 13px; font-weight: 600; cursor: default; }
.auth-footer { display: flex; align-items: center; justify-content: space-between; width: 100%; }
.announce-content { white-space: pre-line; line-height: 1.8; color: #303133; font-size: 14px; }
.content { padding: 20px; }

/* 全局悬浮窗 */
.float-bar { position: fixed; right: 16px; top: 50%; transform: translateY(-50%); display: flex; flex-direction: column; gap: 14px; z-index: 2000; }
.float-btn {
  width: 56px; height: 56px; border-radius: 50%;
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px;
  color: #fff; cursor: pointer; box-shadow: 0 4px 12px rgba(0,0,0,.18);
  font-size: 11px; transition: transform .15s;
}
.float-btn:hover { transform: scale(1.08); }
.float-card { text-align: center; }
.float-qr-img { width: 140px; height: 140px; margin: 0 auto 10px; display: block; object-fit: contain; border-radius: 6px; }
.float-tip { color: #606266; font-size: 13px; line-height: 1.7; }
.float-tip.copyable { cursor: pointer; color: #12b7f5; font-weight: 600; }
.float-tip.copyable:hover { text-decoration: underline; }
.copy-hint { color: #909399; font-size: 11px; font-weight: 400; margin-left: 4px; }

/* ============ 移动端响应式 ============ */
@media (max-width: 768px) {
  .aside {
    position: fixed; left: 0; top: 0; bottom: 0; z-index: 3000;
    transform: translateX(-100%); transition: transform .25s ease;
    width: 220px !important;
  }
  .aside.aside-mobile-open { transform: translateX(0); }
  .mobile-mask {
    position: fixed; inset: 0; background: rgba(0,0,0,.4); z-index: 2999;
  }
  .header { padding: 0 12px; gap: 8px; }
  .menu-toggle { padding: 8px; margin-right: 4px; }
  .page-title { font-size: 15px; }
  .user-area .uname, .user-area .points { display: none; }
  .content { padding: 12px; }
  /* 悬浮窗缩小并靠边 */
  .float-bar { right: 8px; gap: 8px; }
  .float-btn { width: 44px; height: 44px; font-size: 10px; }
  .float-btn span { display: none; }
}
</style>
