<template>
  <div class="about-page">
    <div class="redirect-box">
      <div class="redirect-icon">🔗</div>
      <h3>正在跳转到迈斯格官网...</h3>
      <p class="desc">案例展示已迁移到 <a href="https://www.maisige.com" target="_blank">www.maisige.com</a></p>
      <el-button type="primary" @click="go" style="margin-top: 16px">立即前往</el-button>
      <div class="tip">3 秒后自动跳转</div>
    </div>
  </div>
</template>

<script setup>
import { onMounted } from 'vue'

const URL = 'https://www.maisige.com'
const go = () => window.location.href = URL

onMounted(() => {
  setTimeout(go, 3000)
})
</script>

<style scoped>
.about-page {
  max-width: 600px;
  margin: 60px auto;
  text-align: center;
}
.redirect-box {
  padding: 40px;
}
.redirect-icon {
  font-size: 56px;
  margin-bottom: 16px;
}
.redirect-box h3 {
  margin: 0 0 12px;
  font-size: 20px;
}
.desc {
  color: #909399;
  font-size: 14px;
  margin: 0;
}
.desc a {
  color: #409eff;
  text-decoration: none;
}
.tip {
  margin-top: 12px;
  color: #c0c4cc;
  font-size: 12px;
}
</style>
