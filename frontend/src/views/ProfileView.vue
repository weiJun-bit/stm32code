<template>
  <div class="profile-page">
    <div class="page-head">
      <h3>个人信息</h3>
      <p class="desc">账号信息与个人用量。</p>
    </div>

    <!-- 账号信息 -->
    <el-card shadow="never" class="block">
      <template #header><span class="block-title">账号信息</span></template>
      <el-descriptions v-if="username" :column="2" border>
        <el-descriptions-item label="用户名">{{ username }}</el-descriptions-item>
        <el-descriptions-item label="状态"><el-tag type="success">已登录</el-tag></el-descriptions-item>
        <el-descriptions-item label="手机号">{{ phone || '未填写' }}</el-descriptions-item>
        <el-descriptions-item label="积分">{{ store.points }}</el-descriptions-item>
      </el-descriptions>
      <div v-if="username" class="phone-actions">
        <el-button size="small" type="primary" @click="openPhoneDialog">修改手机号</el-button>
      </div>
      <div v-else class="not-login">
        <span>尚未登录。</span>
        <el-button type="primary" size="small" @click="goLogin">去登录 / 注册</el-button>
      </div>
    </el-card>

    <!-- 修改手机号弹窗 -->
    <el-dialog v-model="phoneVisible" title="修改手机号" width="380px">
      <el-alert type="info" :closable="false" style="margin-bottom: 14px" title="输入新手机号并验证登录密码后即可修改" />
      <el-form label-width="80px">
        <el-form-item label="新手机号"><el-input v-model="phoneForm.phone" maxlength="11" placeholder="11 位手机号" /></el-form-item>
        <el-form-item label="登录密码"><el-input v-model="phoneForm.password" type="password" show-password placeholder="请输入登录密码" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="phoneVisible = false">取消</el-button>
        <el-button type="primary" :loading="phoneSaving" @click="doUpdatePhone">确定</el-button>
      </template>
    </el-dialog>

    <!-- 我的积分用量 -->
    <el-card shadow="never" class="block">
      <template #header><span class="block-title">我的积分用量</span></template>

      <template v-if="username">
        <el-row :gutter="16" class="stat-row">
          <el-col :xs="12" :md="8"><div class="stat"><div class="stat-num">{{ usage.total_points }}</div><div class="stat-label">累计消耗积分</div></div></el-col>
          <el-col :xs="12" :md="8"><div class="stat"><div class="stat-num">{{ usage.records_count }}</div><div class="stat-label">消耗记录数</div></div></el-col>
          <el-col :xs="12" :md="8"><div class="stat"><div class="stat-num">{{ store.points }}</div><div class="stat-label">当前积分</div></div></el-col>
        </el-row>

        <el-table v-if="usage.by_category && usage.by_category.length" :data="usage.by_category" size="small" class="purpose-table">
          <el-table-column prop="category" label="分类" />
          <el-table-column prop="points" label="累计积分" width="120" align="right" />
          <el-table-column prop="count" label="次数" width="90" align="right" />
        </el-table>

        <el-table v-if="usage.records && usage.records.length" :data="usage.records" size="small" class="purpose-table">
          <el-table-column prop="time" label="时间" width="170" />
          <el-table-column prop="project" label="项目" show-overflow-tooltip />
          <el-table-column prop="category" label="分类" width="110" />
          <el-table-column prop="points" label="扣除积分" width="100" align="right">
            <template #default="s"><span class="minus">-{{ s.row.points }}</span></template>
          </el-table-column>
        </el-table>
        <el-empty v-else description="暂无积分消耗记录" :image-size="60" />
      </template>
      <el-empty v-else description="登录后查看你的积分用量" :image-size="60" />
    </el-card>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { store, authHeader } from '../store'

const router = useRouter()
const username = computed(() => store.username)

const phone = ref('')
const phoneVisible = ref(false)
const phoneSaving = ref(false)
const phoneForm = ref({ phone: '', password: '' })

const usage = ref({ total_points: 0, records_count: 0, by_category: [], records: [] })

async function loadProfile() {
  if (!store.token) { phone.value = ''; return }
  try {
    const resp = await fetch('/api/me', { headers: authHeader() })
    const data = await resp.json()
    if (data.username) { phone.value = data.phone || ''; store.points = data.points || 0 }
  } catch (e) { /* 忽略 */ }
}

async function loadUsage() {
  if (!store.token) { usage.value = { total_points: 0, records_count: 0, by_category: [], records: [] }; return }
  try {
    const resp = await fetch('/api/points/usage', { headers: authHeader() })
    const data = await resp.json()
    if (resp.ok && !data.detail) usage.value = data
  } catch (e) { console.error('加载积分用量失败', e) }
}

onMounted(() => { loadProfile(); loadUsage() })
watch(username, () => { loadProfile(); loadUsage() })

function goLogin() { router.push('/scheme') }

function openPhoneDialog() {
  phoneForm.value = { phone: phone.value || '', password: '' }
  phoneVisible.value = true
}

async function doUpdatePhone() {
  const f = phoneForm.value
  if (!/^1\d{10}$/.test(f.phone)) { ElMessage.warning('请输入正确的 11 位手机号'); return }
  if (!f.password) { ElMessage.warning('请输入登录密码'); return }
  phoneSaving.value = true
  try {
    const resp = await fetch('/api/update_phone', { method: 'POST', headers: { 'Content-Type': 'application/json', ...authHeader() }, body: JSON.stringify({ phone: f.phone, password: f.password }) })
    const data = await resp.json()
    if (data.ok) { phone.value = data.phone; phoneVisible.value = false; ElMessage.success('手机号已更新') }
    else ElMessage.error(data.detail || data.error || '修改失败')
  } catch (e) { ElMessage.error('修改失败：' + e.message) } finally { phoneSaving.value = false }
}

</script>

<style scoped>
.profile-page { max-width: 800px; margin: 0 auto; }
.page-head { margin-bottom: 20px; }
.page-head h3 { margin: 0 0 6px; font-size: 20px; }
.desc { color: #909399; font-size: 13px; margin: 0; }
.block { margin-bottom: 20px; }
.block-title { font-weight: 600; font-size: 15px; }
.not-login { display: flex; align-items: center; gap: 16px; color: #909399; }
.phone-actions { margin-top: 14px; }

.stat-row { text-align: center; }
.stat { padding: 12px 0; background: #f5f7fa; border-radius: 8px; }
.stat-num { font-size: 24px; font-weight: 700; color: #409eff; }
.stat-label { color: #909399; font-size: 13px; margin-top: 4px; }

.purpose-table { margin-top: 16px; }
.minus { color: #f56c6c; font-weight: 600; }
</style>
