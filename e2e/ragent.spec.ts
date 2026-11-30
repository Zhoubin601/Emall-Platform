import { expect, test } from '@playwright/test'

const user = { userId: 'smoke-user', username: 'admin', role: 'admin', token: 'smoke-token' }

test('Ragent 可打开历史会话、操作侧栏并发送 Agent 流式消息', async ({ page }) => {
  await page.route('https://api.github.com/**', (route) => route.fulfill({ json: { stargazers_count: 1 } }))
  await page.route('**/api/ragent/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    if (path.endsWith('/agent/v1/chat')) {
      const events = [
        ['meta', { conversationId: 'smoke-conversation', taskId: 'smoke-task' }],
        ['message', { type: 'answer', delta: '迁移验证回答' }],
        ['finish', { messageId: 'smoke-answer', messageStatus: 'NORMAL' }],
        ['done', '[DONE]'],
      ]
      await route.fulfill({
        contentType: 'text/event-stream',
        body: events.map(([event, data]) => 'event: ' + event + '\ndata: ' + JSON.stringify(data) + '\n\n').join(''),
      })
      return
    }
    let data: unknown = []
    if (path.endsWith('/auth/login') || path.endsWith('/user/me')) data = user
    if (path.endsWith('/system/settings')) data = { engine: { type: 'agent' } }
    if (path.endsWith('/agent/v1/meta')) data = { framework: 'Spring AI', model: 'Mock' }
    if (path.endsWith('/agent/v1/conversations')) data = [{ conversationId: 'history', title: '历史会话' }]
    if (path.endsWith('/agent/v1/conversations/history/messages')) {
      data = [{ id: 'history-answer', role: 'assistant', content: '已保存的回复', messageStatus: 'NORMAL' }]
    }
    await route.fulfill({ json: { code: '0', data } })
  })

  await page.goto('/chat')
  await expect(page).toHaveURL(/\/login$/)
  await page.getByRole('button', { name: '显示或隐藏密码' }).click()
  await expect(page.getByPlaceholder('请输入密码')).toHaveAttribute('type', 'text')
  await page.getByRole('button', { name: '登录', exact: true }).click()
  await expect(page).toHaveURL(/\/chat$/)
  const history = page.getByRole('button', { name: '历史会话', exact: true })
  await history.click()
  await expect(page).toHaveURL(/\/chat\/history$/)
  await expect(page.getByText('已保存的回复', { exact: true })).toBeVisible()

  await page.getByRole('button', { name: '会话操作' }).click()
  await page.getByRole('menuitem', { name: '重命名' }).click()
  const title = page.getByRole('textbox', { name: '会话标题' })
  await expect(title).toBeFocused()
  await title.press('Escape')
  await expect(title).toBeHidden()

  await page.getByRole('button', { name: /新建会话/ }).click()
  await expect(page).toHaveURL(/\/chat$/)
  const message = page.getByRole('textbox', { name: '消息', exact: true })
  await message.fill('迁移测试')
  await message.press('Enter')
  await expect(page).toHaveURL(/\/chat\/smoke-conversation$/)
  await expect(page.getByText('迁移验证回答', { exact: true })).toBeVisible()
})

test('Ragent 确认删除自建智能体后发出请求并刷新列表', async ({ page }) => {
  const agents = [
    { id: 'builtin', name: '默认助手', builtin: true, active: true },
    { id: 'custom', name: '测试自建智能体', builtin: false, active: false }
  ]
  await page.addInitScript(({ token, ...profile }) => {
    localStorage.setItem('ragent_token', token)
    localStorage.setItem('ragent_user', JSON.stringify(profile))
  }, user)
  await page.route('https://api.github.com/**', (route) => route.fulfill({ json: { stargazers_count: 1 } }))
  await page.route('**/api/ragent/**', async (route) => {
    const { pathname } = new URL(route.request().url())
    let data: unknown = []
    if (pathname.endsWith('/user/me')) data = user
    if (pathname.endsWith('/agents')) data = { mode: 'AGENT', effectiveSlotTotal: 0, agents }
    if (pathname.endsWith('/agents/custom') && route.request().method() === 'DELETE') {
      agents.splice(1, 1)
      data = null
    }
    await route.fulfill({ json: { code: '0', data } })
  })

  await page.goto('/admin/agents')
  const custom = page.getByRole('article').filter({ has: page.getByRole('heading', { name: '测试自建智能体' }) })
  await custom.getByRole('button', { name: '更多操作' }).click()
  await page.getByRole('menuitem', { name: '删除', exact: true }).click()
  const dialog = page.getByRole('alertdialog', { name: '删除智能体' })
  await expect(dialog).toContainText('测试自建智能体')
  const deletion = page.waitForResponse((response) =>
    response.url().endsWith('/agents/custom') && response.request().method() === 'DELETE',
  { timeout: 5_000 })
  await dialog.getByRole('button', { name: '删除', exact: true }).click()
  await deletion
  await expect(custom).toBeHidden()
  await expect(page.getByRole('heading', { name: '默认助手' })).toBeVisible()
})
