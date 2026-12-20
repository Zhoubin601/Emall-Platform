import { expect, test } from '@playwright/test'

const user = { userId: 'smoke-user', username: 'admin', role: 'admin', token: 'smoke-token' }

test('Ragent 可打开历史会话、操作侧栏并发送 Agent 流式消息', async ({ page }) => {
  const question = '我刚在 E-MALL 买的机械键盘发货了吗？帮我看看订单号和金额。'
  const answer = '你买的机械键盘已发货，目前待收货。'
  await page.route('https://api.github.com/**', (route) => route.fulfill({ json: { stargazers_count: 1 } }))
  await page.route('**/api/ragent/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    if (path.endsWith('/agent/v1/chat')) {
      const events = [
        ['meta', { conversationId: 'smoke-conversation', taskId: 'smoke-task' }],
        ['block', {
          kind: 'tool',
          toolCallId: 'order',
          name: 'emall_query_order',
          displayName: 'E-MALL 商城订单查询',
          status: 'done',
          result: '订单 DEMO202612020001 | 已发货（待收货） | 金额 ¥499.00',
        }],
        ['block', {
          kind: 'tool',
          toolCallId: 'logistics',
          name: 'emall_query_logistics',
          displayName: 'E-MALL 商城发货状态',
          status: 'done',
          result: '订单 DEMO202612020001 当前状态：已发货（待收货）。',
        }],
        ['message', { type: 'answer', delta: answer }],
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
  const demo = page.locator('.agent-empty-demo')
  await expect(demo).toContainText('模拟示例')
  await expect(demo.getByText(question, { exact: true })).toBeVisible()
  await expect(demo.getByText('emall_query_order', { exact: true })).toBeVisible()
  await expect(demo.getByText('emall_query_logistics', { exact: true })).toBeVisible()
  await expect(demo).toContainText('¥499.00')

  const message = page.getByRole('textbox', { name: '消息', exact: true })
  const sent = page.waitForRequest((request) => {
    const url = new URL(request.url())
    return url.pathname.endsWith('/agent/v1/chat') && url.searchParams.get('question') === question
  })
  await message.fill(question)
  await message.press('Enter')
  await sent
  await expect(page).toHaveURL(/\/chat\/smoke-conversation$/)
  await expect(demo).toBeHidden()
  await expect(page.getByText('emall_query_order', { exact: true })).toBeVisible()
  await expect(page.getByText('emall_query_logistics', { exact: true })).toBeVisible()
  await expect(page.getByText(answer, { exact: true })).toBeVisible()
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

test('后台通过 Vue Router 导航并在返回文档列表时恢复页码', async ({ page }) => {
  const kb = { id: 'kb', name: '路由测试知识库', collectionName: 'router_kb', docCount: 12 }
  const doc = { id: 'doc', kbId: 'kb', docName: '路由测试文档', fileType: 'txt', enabled: 1 }
  const list = (records: unknown[], current = 1, total = records.length) => ({
    records, current, total, size: 10, pages: Math.ceil(total / 10)
  })
  await page.addInitScript(({ token, ...profile }) => {
    localStorage.setItem('ragent_token', token)
    localStorage.setItem('ragent_user', JSON.stringify(profile))
  }, user)
  await page.route('https://api.github.com/**', route => route.fulfill({ json: { stargazers_count: 1 } }))
  await page.route('**/api/ragent/**', async (route) => {
    const url = new URL(route.request().url())
    const path = url.pathname.replace(/^\/api\/ragent/, '')
    let data: unknown = []
    if (path === '/user/me') data = user
    if (path === '/knowledge-base') data = list([kb])
    if (path === '/knowledge-base/kb') data = kb
    if (path === '/knowledge-base/kb/docs') {
      data = list([doc], Number(url.searchParams.get('current') ?? 1), 12)
    }
    if (path === '/knowledge-base/docs/doc') data = doc
    if (path === '/knowledge-base/docs/doc/chunks') data = list([])
    await route.fulfill({ json: { code: '0', data } })
  })

  await page.goto('/admin/knowledge')
  const knowledgeBase = page.getByRole('button', { name: '路由测试知识库', exact: true })
  await expect(knowledgeBase).toBeVisible()
  await page.evaluate(() => { document.documentElement.dataset.routerTest = 'mounted' })
  await knowledgeBase.click()
  await expect(page).toHaveURL(/\/admin\/knowledge\/kb$/)

  const docsOnPageTwo = () => page.waitForResponse((response) => {
    const url = new URL(response.url())
    return url.pathname.endsWith('/knowledge-base/kb/docs') && url.searchParams.get('current') === '2'
  })
  const secondPage = docsOnPageTwo()
  await page.getByRole('button', { name: '下一页', exact: true }).click()
  await secondPage
  await expect(page).toHaveURL(/\/admin\/knowledge\/kb$/)
  await page.getByRole('button', { name: '路由测试文档', exact: true }).click()
  await expect(page).toHaveURL(/\/admin\/knowledge\/kb\/docs\/doc$/)

  const restored = docsOnPageTwo()
  await page.getByRole('button', { name: '返回文档', exact: true }).click()
  await restored
  await expect(page).toHaveURL(/\/admin\/knowledge\/kb$/)
  await expect(page.getByRole('button', { name: '下一页', exact: true })).toBeDisabled()
  await expect(page.locator('html')).toHaveAttribute('data-router-test', 'mounted')
})

test('意图编辑模板保留校验、更新请求和返回列表', async ({ page }) => {
  const child = {
    id: 22, name: '发货进度', intentCode: 'shipping', parentCode: 'order', level: 1,
    kind: 2, mcpToolId: 'query_shipping', requireConfirm: 0
  }
  const intent = { id: 21, name: '订单查询', intentCode: 'order', level: 0, kind: 1, enabled: 1, children: [child] }
  await page.addInitScript(({ token, ...profile }) => {
    localStorage.setItem('ragent_token', token)
    localStorage.setItem('ragent_user', JSON.stringify(profile))
  }, user)
  await page.route('https://api.github.com/**', route => route.fulfill({ json: { stargazers_count: 1 } }))
  await page.route('**/api/ragent/**', async route => {
    const path = new URL(route.request().url()).pathname
    let data: unknown = []
    if (path.endsWith('/user/me')) data = user
    if (path.endsWith('/intent-tree/trees')) data = [intent]
    if (path.endsWith('/knowledge-base')) data = { records: [], total: 0, current: 1, pages: 0 }
    await route.fulfill({ json: { code: '0', data } })
  })

  await page.goto('/admin/intent-tree?intentCode=order')
  await expect(page.getByText(child.name, { exact: true })).toBeVisible()
  await page.getByRole('button', { name: '收起节点' }).click()
  await expect(page.getByText(child.name, { exact: true })).toBeHidden()
  await page.getByRole('button', { name: '展开节点' }).click()
  await expect(page.getByText(child.name, { exact: true })).toBeVisible()

  await page.getByText(child.name, { exact: true }).click()
  await page.getByRole('button', { name: '编辑节点' }).click()
  const kind = page.getByRole('combobox', { name: '类型' })
  const options = page.getByRole('listbox')
  await kind.click()
  await expect(options.getByRole('option')).toHaveCount(3)
  await options.getByRole('option', { name: /SYSTEM/ }).click()
  await expect(kind).toHaveText('SYSTEM - 系统交互')
  await kind.press('Space')
  await expect(options.getByRole('option', { name: /SYSTEM/ })).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(options.getByRole('option', { name: /MCP/ })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(kind).toHaveText('MCP - 工具调用')
  await page.getByRole('checkbox', { name: '执行前需要用户确认' }).check()
  const dialogUpdate = page.waitForRequest(request =>
    request.method() === 'PUT' && new URL(request.url()).pathname.endsWith('/intent-tree/22')
  )
  await page.getByRole('button', { name: '保存', exact: true }).click()
  expect((await dialogUpdate).postDataJSON()).toMatchObject({ kind: 2, requireConfirm: 1 })
  await expect(page.getByRole('dialog')).toBeHidden()

  await page.goto('/admin/intent-list/21/edit')
  const name = page.getByPlaceholder('例如：OA系统')
  await expect(name).toHaveValue(intent.name)
  const save = page.getByRole('button', { name: '保存修改' })
  await name.clear()
  await save.click()
  await expect(page.getByText('请输入节点名称', { exact: true })).toBeVisible()

  await name.fill('订单与发货查询')
  const update = page.waitForRequest(request =>
    request.method() === 'PUT' && new URL(request.url()).pathname.endsWith('/intent-tree/21')
  )
  await save.click()
  expect((await update).postDataJSON()).toMatchObject({ name: '订单与发货查询', enabled: 1 })
  await expect(page).toHaveURL(/\/admin\/intent-list$/)
})

test('商城订单卡片仅确认已核实的参数，付款链接沿用商城入口', async ({ page }) => {
  await page.addInitScript((account) => {
    localStorage.setItem('ragent_token', account.token)
    localStorage.setItem('ragent_user', JSON.stringify(account))
  }, { ...user, role: 'user' })
  await page.route('https://api.github.com/**', route => route.abort())
  await page.route('**/api/ragent/**', async route => {
    const path = new URL(route.request().url()).pathname
    let data: unknown = []
    if (path.endsWith('/user/me')) data = { ...user, role: 'user' }
    if (path.endsWith('/system/settings')) data = { engine: { type: 'agent' } }
    if (path.endsWith('/agent/v1/meta')) data = { framework: 'AgentScope', model: 'Mock' }
    if (path.endsWith('/conversations')) data = [{ conversationId: 'checkout', title: '购买商品' }]
    if (path.endsWith('/checkout/messages')) {
      data = [
        { id: 'q', role: 'user', content: '帮我购买两件', messageStatus: 'NORMAL' },
        { id: 'a', role: 'assistant', replyToMessageId: 'q', messageStatus: 'AWAITING_CONFIRM', blocks: [
          { kind: 'tool', name: 'emall_create_order', toolCallId: 'previous', status: 'done',
            result: '[前往付款](http://localhost:5173/orders?orderSn=B002)' },
          { kind: 'confirm', status: 'pending', calls: [
            { toolCallId: 'create', name: 'emall_create_order', fields: [
              { name: '商品与规格', label: '商品与规格', value: '陶瓷马克杯 × 2' },
              { name: '实际应付', label: '实际应付', value: '¥48.00' }
            ] }
          ] }
        ] }
      ]
    }
    await route.fulfill({ json: { code: '0', data } })
  })
  await page.goto('/chat/checkout')
  await expect(page.getByRole('button', { name: '确认下单' })).toBeEnabled()
  await expect(page.getByRole('button', { name: '放弃操作' })).toBeVisible()
  await expect(page.locator('.agent-confirm-order')).toContainText('¥48.00')
  await expect(page.locator('.agent-payment-link')).toHaveAttribute('href', 'http://127.0.0.1:4173/orders?orderSn=B002')
})
