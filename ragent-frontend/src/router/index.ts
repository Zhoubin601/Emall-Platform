import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from '@/stores/authStore'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', redirect: '/chat' },
    { path: '/login', component: () => import('@/pages/LoginPage.vue'), meta: { guestOnly: true } },
    { path: '/chat/:sessionId?', component: () => import('@/components/common/EngineGate.vue'), meta: { requiresAuth: true } },
    { path: '/change-logs', component: () => import('@/pages/ChangeLogsPage.vue'), meta: { requiresAuth: true } },
    { path: '/preview/doc/:docId', component: () => import('@/pages/DocPreviewPage.vue'), meta: { requiresAuth: true } },
    {
      path: '/admin',
      component: () => import('@/pages/admin/AdminLayout').then(m => m.AdminLayout),
      meta: { requiresAuth: true, requiresAdmin: true },
      children: [
        { path: '', redirect: '/admin/dashboard' },
        { path: 'dashboard', component: () => import('@/pages/admin/dashboard/DashboardPage.vue') },
        { path: 'knowledge', component: () => import('@/pages/admin/knowledge/KnowledgeListPage').then(m => m.KnowledgeListPage) },
        { path: 'knowledge/:kbId', component: () => import('@/pages/admin/knowledge/KnowledgeDocumentsPage').then(m => m.KnowledgeDocumentsPage) },
        { path: 'knowledge/:kbId/docs/:docId', component: () => import('@/pages/admin/knowledge/KnowledgeChunksPage').then(m => m.KnowledgeChunksPage) },
        { path: 'knowledge-graph', component: () => import('@/pages/admin/knowledge-graph/KnowledgeGraphPage.vue') },
        { path: 'intent-tree', component: () => import('@/pages/admin/intent-tree/IntentTreePage').then(m => m.IntentTreePage) },
        { path: 'intent-list', component: () => import('@/pages/admin/intent-tree/IntentListPage.vue') },
        { path: 'intent-list/:id/edit', component: () => import('@/pages/admin/intent-tree/IntentEditPage').then(m => m.IntentEditPage) },
        { path: 'ingestion', component: () => import('@/pages/admin/ingestion/IngestionPage').then(m => m.IngestionPage) },
        { path: 'traces', component: () => import('@/pages/admin/traces/RagTracePage').then(m => m.RagTracePage) },
        { path: 'traces/:traceId', component: () => import('@/pages/admin/traces/RagTraceDetailPage').then(m => m.RagTraceDetailPage) },
        { path: 'change-logs', component: () => import('@/pages/admin/change-logs/BizChangeLogPage').then(m => m.BizChangeLogPage) },
        { path: 'settings', component: () => import('@/pages/admin/settings/SystemSettingsPage').then(m => m.SystemSettingsPage) },
        { path: 'sample-questions', component: () => import('@/pages/admin/sample-questions/SampleQuestionPage.vue') },
        { path: 'mappings', component: () => import('@/pages/admin/query-term-mapping/QueryTermMappingPage.vue') },
        { path: 'agents', component: () => import('@/pages/admin/agents/AgentProfilePage').then(m => m.AgentProfilePage) },
        { path: 'agents/:agentId', component: () => import('@/pages/admin/agents/AgentPromptPage').then(m => m.AgentPromptPage) },
        { path: 'agent-skills', component: () => import('@/pages/admin/agent-skills/AgentSkillPage.vue') },
        { path: 'agent-skills/:skillId', component: () => import('@/pages/admin/agent-skills/AgentSkillEditPage').then(m => m.AgentSkillEditPage) },
        { path: 'users', component: () => import('@/pages/admin/users/UserListPage').then(m => m.UserListPage) }
      ]
    },
    { path: '/sso/start', component: () => import('@/pages/MallSsoPage.vue') },
    { path: '/sso/callback', component: () => import('@/pages/MallSsoPage.vue') },
    { path: '/:pathMatch(.*)*', component: () => import('@/pages/NotFoundPage.vue') }
  ]
})

router.beforeEach((to) => {
  const auth = useAuthStore()
  if (to.meta.requiresAuth && !auth.isAuthenticated) return '/login'
  if (to.meta.guestOnly && auth.isAuthenticated) return '/chat'
  if (to.meta.requiresAdmin && auth.user?.role !== 'admin') return '/chat'
})

export default router
