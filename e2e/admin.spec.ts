import { expect, test } from '@playwright/test'

const dashboardData = {
  metrics: {
    totalUsers: 12,
    totalOrders: 34,
    totalSales: 5678,
    todaySales: 99
  },
  trend: {
    dates: ['07-16', '07-17', '07-18', '07-19', '07-20', '07-21', '07-22'],
    sales: [10, 20, 30, 25, 40, 60, 80]
  },
  statusData: [
    { name: '待付款', value: 2 },
    { name: '待发货', value: 5 },
    { name: '已完成', value: 27 }
  ],
  rank: {
    names: ['测试商品'],
    sales: [10]
  }
}

test('未登录访问看板时跳转到登录页', async ({ page }) => {
  await page.goto('/dashboard')

  await expect(page).toHaveURL(/\/login$/)
  await expect(page.getByRole('heading', { name: 'E-MALL 管理后台' })).toBeVisible()
})

test('手机端管理员登录默认留空，支持键盘提交与错误重试', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  let attempts = 0
  await page.route('**/api/user/adminLogin', route => {
    attempts++
    return route.fulfill({ status: attempts === 1 ? 401 : 403, json: {} })
  })
  await page.goto('/login')
  const account = page.getByLabel('账号', { exact: true })
  const password = page.getByLabel('密码', { exact: true })
  await expect(account).toHaveValue('')
  await expect(password).toHaveValue('')
  await page.getByRole('button', { name: '安全登录' }).click()
  await expect(account).toBeFocused()
  expect(attempts).toBe(0)
  await account.fill('operator')
  await account.press('Tab')
  await expect(password).toBeFocused()
  await password.fill('test-password')
  await page.getByRole('button', { name: '显示密码' }).click()
  await expect(password).toHaveAttribute('type', 'text')
  await page.getByRole('button', { name: '隐藏密码' }).click()
  await expect(password).toHaveAttribute('type', 'password')
  await password.press('Enter')
  await expect(page.getByRole('alert')).toContainText('账号或密码错误')
  await expect(password).toBeFocused()
  await password.fill('new-password')
  await password.press('Enter')
  await expect(page.getByRole('alert')).toContainText('无法访问管理后台')
  await expect(page).toHaveURL(/\/login$/)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})

test('登录响应缺失令牌、资料或管理员权限时不保存会话', async ({ page }) => {
  const responses = [
    { user: { id: 1, username: 'operator', role: 1 } },
    { token: 'missing-user' },
    { token: 'not-admin', user: { id: 2, username: 'buyer', role: 0, status: 1 } }
  ]
  await page.route('**/api/user/adminLogin', route => route.fulfill({ json: responses.shift() }))
  await page.goto('/login')
  await page.getByLabel('账号', { exact: true }).fill('operator')
  const password = page.getByLabel('密码', { exact: true })
  for (const message of ['登录信息不完整', '登录信息不完整', '无法访问管理后台']) {
    await password.fill('test-password')
    await expect(page.getByRole('alert')).toHaveCount(0)
    await password.press('Enter')
    await expect(page.getByRole('alert')).toContainText(message)
    await expect(page).toHaveURL(/\/login$/)
    expect(await page.evaluate(() => [localStorage.getItem('admin-token'), localStorage.getItem('admin-info')]))
      .toEqual([null, null])
  }
})

test('管理员可以登录并看到看板数据', async ({ page }) => {
  await page.route('**/api/**', async route => {
    const path = new URL(route.request().url()).pathname

    if (path === '/api/user/adminLogin') {
      await route.fulfill({
        json: {
          token: 'admin-test-token',
          user: {
            id: 1,
            username: 'admin',
            nickname: '测试管理员',
            role: 1,
            status: 1
          }
        }
      })
      return
    }

    if (path === '/api/dashboard/data') {
      await route.fulfill({ json: dashboardData })
      return
    }

    await route.fulfill({ json: [] })
  })

  await page.goto('/login')
  await page.getByPlaceholder('管理员账号').fill('admin')
  await page.getByPlaceholder('管理员密码').fill('password123')
  await page.getByRole('button', { name: '安全登录' }).click()

  await expect(page).toHaveURL(/\/dashboard$/)
  const userCard = page.locator('.metric-card, .kpi-card').filter({ hasText: /总买家数|平台有效买家数/ })
  await expect(userCard).toBeVisible()
  await expect(userCard.locator('.value, .kpi-value')).toContainText('12')
  await expect.poll(() => page.evaluate(() => localStorage.getItem('admin-token')))
    .toBe('admin-test-token')
})

test('用户和分类表单不使用已弃用的单选框 API', async ({ page }) => {
  const radioWarnings: string[] = []
  page.on('console', message => {
    if (message.type() === 'warning' && message.text().includes('[el-radio]')) {
      radioWarnings.push(message.text())
    }
  })

  await page.addInitScript(() => {
    localStorage.setItem('admin-token', 'admin-test-token')
    localStorage.setItem('admin-info', JSON.stringify({ id: 1, username: 'admin', role: 2 }))
  })
  await page.route('**/api/**', route => route.fulfill({ json: [] }))

  await page.goto('/users')
  await page.getByRole('button', { name: '新增用户 / 管理员' }).click()
  await expect(page.getByRole('radio', { name: '普通买家' })).toBeVisible()

  await page.goto('/categories')
  await page.getByRole('button', { name: /新增分类|新增商品分类/ }).click()
  await expect(page.getByRole('radio', { name: '一级大类' })).toBeVisible()

  expect(radioWarnings).toEqual([])
})

test('普通管理员不能直接打开用户管理页', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('admin-token', 'regular-admin-token')
    localStorage.setItem('admin-info', JSON.stringify({ id: 2, username: 'operator', role: 1 }))
  })
  await page.route('**/api/**', route => route.fulfill({ json: [] }))

  await page.goto('/users')

  await expect(page).toHaveURL(/\/dashboard$/)
  await expect(page.getByRole('link', { name: '用户管理' })).toHaveCount(0)
  await page.getByRole('combobox', { name: '搜索管理页面' }).fill('用户管理')
  await expect(page.getByText('未找到相关页面')).toBeVisible()
})

test('运营概览支持趋势切换、刷新重试与键盘导航', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.addInitScript(() => {
    localStorage.setItem('admin-token', 'admin-test-token')
    localStorage.setItem('admin-info', JSON.stringify({ username: 'admin', role: 2 }))
  })
  let requests = 0
  await page.route('**/api/**', route => {
    if (!route.request().url().endsWith('/dashboard/data')) return route.fulfill({ json: [] })
    requests++
    if (requests === 2) return route.fulfill({ status: 503, json: {} })
    return route.fulfill({ json: {
      ...dashboardData,
      rank: { names: ['商品甲', '商品乙'], sales: [2, 30] },
    } })
  })
  await page.goto('/dashboard')
  await expect(page.locator('tbody tr').first()).toContainText('商品乙')
  await expect(page.getByRole('img', { name: /每日销售额/ })).toHaveAccessibleName(/07-22 ¥80.00/)
  await page.getByRole('button', { name: '累计', exact: true }).click()
  await expect(page.getByRole('img', { name: /累计销售额/ })).toHaveAccessibleName(/07-22 ¥265.00/)
  await page.getByRole('button', { name: '刷新看板' }).click()
  await expect(page.getByText(/当前显示上次加载的数据/)).toBeVisible()
  await expect(page.getByText('商品乙')).toBeVisible()
  await page.getByRole('button', { name: '重新加载' }).click()
  await expect(page.getByText(/当前显示上次加载的数据/)).toBeHidden()
  await expect.poll(() => requests).toBe(3)
  await page.getByRole('button', { name: '收起侧边栏' }).click()
  await expect(page.getByRole('button', { name: '展开侧边栏' })).toBeVisible()
  await page.keyboard.press('Control+k')
  const search = page.getByRole('combobox', { name: '搜索管理页面' })
  await expect(search).toBeFocused()
  await search.fill('库存')
  await search.press('Enter')
  await expect(page).toHaveURL(/\/products$/)
  const lowStock = page.getByRole('button', { name: /库存不足/ })
  await lowStock.press('Enter')
  await expect(lowStock).toHaveAttribute('aria-pressed', 'true')
})
