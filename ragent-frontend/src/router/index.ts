import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'
import { useAuthStore } from '@/stores/authStore'

const routes: RouteRecordRaw[] = [
  { path: '/', redirect: { name: 'Chat' } },
  {
    path: '/login',
    name: 'Login',
    component: () => import('@/pages/LoginPage.vue'),
    meta: { guestOnly: true }
  },
  {
    path: '/chat/:sessionId?',
    name: 'Chat',
    component: () => import('../pages/chat/ChatEntry.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/change-logs',
    name: 'ChangeLogs',
    component: () => import('@/pages/ChangeLogsPage.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/preview/doc/:docId',
    name: 'DocumentPreview',
    component: () => import('@/pages/DocPreviewPage.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/admin',
    component: () => import('@/pages/admin/AdminLayout.vue'),
    meta: { requiresAuth: true, requiresAdmin: true },
    children: [
      { path: '', redirect: { name: 'AdminDashboard' } },
      {
        path: 'dashboard',
        name: 'AdminDashboard',
        component: () => import('@/pages/admin/dashboard/DashboardPage.vue')
      },
      {
        path: 'knowledge',
        name: 'KnowledgeBases',
        component: () => import('@/pages/admin/knowledge/KnowledgeListPage.vue')
      },
      {
        path: 'knowledge/:kbId',
        name: 'KnowledgeDocuments',
        component: () => import('@/pages/admin/knowledge/KnowledgeDocumentsPage.vue')
      },
      {
        path: 'knowledge/:kbId/docs/:docId',
        name: 'KnowledgeChunks',
        component: () => import('@/pages/admin/knowledge/KnowledgeChunksPage.vue')
      },
      {
        path: 'knowledge-graph',
        name: 'KnowledgeGraph',
        component: () => import('@/pages/admin/knowledge-graph/KnowledgeGraphPage.vue')
      },
      {
        path: 'intent-tree',
        name: 'IntentTree',
        component: () => import('@/pages/admin/intent-tree/IntentTreePage.vue')
      },
      {
        path: 'intent-list',
        name: 'IntentList',
        component: () => import('@/pages/admin/intent-tree/IntentListPage.vue')
      },
      {
        path: 'intent-list/:id/edit',
        name: 'IntentEdit',
        component: () => import('@/pages/admin/intent-tree/IntentEditPage.vue')
      },
      {
        path: 'ingestion',
        name: 'Ingestion',
        component: () => import('@/pages/admin/ingestion/IngestionPage.vue')
      },
      {
        path: 'traces',
        name: 'Traces',
        component: () => import('@/pages/admin/traces/RagTracePage.vue')
      },
      {
        path: 'traces/:traceId',
        name: 'TraceDetail',
        component: () => import('@/pages/admin/traces/RagTraceDetailPage.vue')
      },
      {
        path: 'change-logs',
        name: 'AuditLog',
        component: () => import('@/pages/admin/change-logs/BizChangeLogPage.vue')
      },
      {
        path: 'settings',
        name: 'SystemSettings',
        component: () => import('@/pages/admin/settings/SystemSettingsPage.vue')
      },
      {
        path: 'sample-questions',
        name: 'SampleQuestions',
        component: () => import('@/pages/admin/sample-questions/SampleQuestionPage.vue')
      },
      {
        path: 'mappings',
        name: 'TermMappings',
        component: () => import('@/pages/admin/query-term-mapping/QueryTermMappingPage.vue')
      },
      {
        path: 'agents',
        name: 'Agents',
        component: () => import('@/pages/admin/agents/AgentProfilePage.vue')
      },
      {
        path: 'agents/:agentId',
        name: 'AgentPrompts',
        component: () => import('@/pages/admin/agents/AgentPromptPage.vue')
      },
      {
        path: 'agent-skills',
        name: 'AgentSkills',
        component: () => import('@/pages/admin/agent-skills/AgentSkillPage.vue')
      },
      {
        path: 'agent-skills/:skillId',
        name: 'AgentSkillEdit',
        component: () => import('@/pages/admin/agent-skills/AgentSkillEditPage.vue')
      },
      {
        path: 'users',
        name: 'Users',
        component: () => import('@/pages/admin/users/UserListPage.vue')
      }
    ]
  },
  { path: '/sso/start', name: 'MallSsoStart', component: () => import('@/pages/MallSsoPage.vue') },
  {
    path: '/sso/callback',
    name: 'MallSsoCallback',
    component: () => import('@/pages/MallSsoPage.vue')
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'NotFound',
    component: () => import('@/pages/NotFoundPage.vue')
  }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

router.beforeEach((to) => {
  const auth = useAuthStore()
  if (to.meta.requiresAuth && !auth.isAuthenticated) return { name: 'Login' }
  if (to.meta.guestOnly && auth.isAuthenticated) return { name: 'Chat' }
  if (to.meta.requiresAdmin && auth.user?.role !== 'admin') return { name: 'Chat' }
})

export default router
