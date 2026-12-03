import { createRouter, createWebHistory } from 'vue-router'

const routes = [
  { path: '/', name: 'home', component: () => import('../views/HomeView.vue'), meta: { title: '网站介绍' } },
  { path: '/scheme', name: 'scheme', component: () => import('../views/SchemeView.vue'), meta: { title: '方案生成' } },
  { path: '/build', name: 'build', component: () => import('../views/BuildView.vue'), meta: { title: '代码生成' } },
  { path: '/jobs', redirect: '/build' },
  { path: '/jobs/:id', name: 'job-detail', component: () => import('../views/JobDetailView.vue'), meta: { title: '任务详情' } },
  { path: '/report', name: 'report', component: () => import('../views/ReportView.vue'), meta: { title: '报告生成' } },
  { path: '/about', name: 'about', component: { template: '' }, meta: { title: '实物展示' },
    beforeEnter: () => {
      // 新标签页打开外部站点，避免当前页跳转触发浏览器"离开不安全页面"提示
      window.open('https://www.maisige.com', '_blank', 'noopener,noreferrer')
      return false
    } },
  { path: '/teach', name: 'teach', component: () => import('../views/TeachView.vue'), meta: { title: '教学栏目' } },
  { path: '/profile', name: 'profile', component: () => import('../views/ProfileView.vue'), meta: { title: '个人信息' } },
  { path: '/admin', name: 'admin', component: () => import('../views/AdminView.vue'), meta: { title: '管理后台' } }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

export default router
