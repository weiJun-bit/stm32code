<template>
  <div class="home-page">
    <div class="hero">
      <h1 class="hero-title">{{ title || '迈斯格项目助手' }}</h1>
      <p class="hero-sub">方案 · 报告 · 教学，一站式单片机项目助手</p>
    </div>

    <el-row :gutter="16" class="quick-row">
      <el-col v-for="q in quick" :key="q.path" :xs="24" :sm="12" :md="8">
        <el-card shadow="hover" class="quick-card" @click="go(q.path)">
          <div class="quick-icon" :style="{ background: q.color }">
            <el-icon :size="22"><component :is="q.icon" /></el-icon>
          </div>
          <div class="quick-body">
            <div class="quick-title">{{ q.title }}</div>
            <div class="quick-desc">{{ q.desc }}</div>
          </div>
        </el-card>
      </el-col>
    </el-row>

    <el-card shadow="never" class="content-card">
      <div class="article">
        <template v-for="(line, i) in lines" :key="i">
          <h2 v-if="isHeading(line)" class="art-h2">{{ line }}</h2>
          <p v-else class="art-p">{{ line }}</p>
        </template>
      </div>
      <div v-if="!lines.length" class="loading">加载中…</div>
    </el-card>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { Document, Cpu, EditPen } from '@element-plus/icons-vue'

const router = useRouter()
const title = ref('')
const content = ref('')

const quick = [
  { path: '/scheme', title: '方案生成', desc: '复制报告，自动给出项目介绍、功能介绍与材料清单。同时支持自选模块生成。', icon: Document, color: '#409eff' },
  { path: '/build', title: '代码生成', desc: '根据多年项目经验和ai训练，实现单片机代码的自动生成和编写。', icon: Cpu, color: '#67c23a' },
  { path: '/report', title: '报告生成', desc: '开题报告 / 任务书 / 设计报告，逐章生成导出 Word', icon: EditPen, color: '#e6a23c' }
]

const lines = computed(() =>
  (content.value || '').split('\n').map(s => s.trim()).filter(Boolean)
)

function isHeading(line) {
  return /^[一二三四五六七八九十]+、/.test(line)
}

function go(path) {
  router.push(path)
}

onMounted(async () => {
  try {
    const d = await (await fetch('/api/homepage')).json()
    title.value = d.homepage_title || ''
    content.value = d.homepage_content || ''
  } catch (e) { /* 忽略，保持空态 */ }
})
</script>

<style scoped>
.home-page { max-width: 1000px; margin: 0 auto; }

.hero {
  padding: 36px 24px;
  margin-bottom: 20px;
  border-radius: 12px;
  background: linear-gradient(135deg, #1f2d3d 0%, #2c4a6e 100%);
  color: #fff;
  text-align: center;
}
.hero-title { margin: 0 0 10px; font-size: 26px; line-height: 1.4; }
.hero-sub { margin: 0; font-size: 14px; opacity: .85; }

.quick-row { margin-bottom: 4px; }
.quick-card { margin-bottom: 16px; cursor: pointer; }
.quick-card :deep(.el-card__body) { display: flex; align-items: flex-start; gap: 12px; padding: 16px; }
.quick-icon {
  width: 40px; height: 40px; border-radius: 10px; flex-shrink: 0;
  display: flex; align-items: center; justify-content: center; color: #fff;
}
.quick-title { font-size: 15px; font-weight: 600; color: #303133; margin-bottom: 4px; }
.quick-desc { font-size: 12px; color: #909399; line-height: 1.6; }

.content-card { margin-bottom: 24px; }
.article { line-height: 1.95; color: #303133; font-size: 14px; }
.art-h2 { margin: 22px 0 10px; font-size: 16px; color: #1f2d3d; }
.art-h2:first-child { margin-top: 0; }
.art-p { margin: 0 0 14px; text-align: justify; }
.loading { color: #c0c4cc; text-align: center; padding: 40px 0; }

@media (max-width: 768px) {
  .hero { padding: 26px 16px; }
  .hero-title { font-size: 20px; }
  .hero-sub { font-size: 13px; }
  .article { font-size: 13px; line-height: 1.85; }
}
</style>
