import { expect, test } from '@playwright/test'
import { createHash } from 'node:crypto'

for (const alreadyLoggedIn of [true, false]) {
  test(alreadyLoggedIn ? '已有商城会话可直接进入 AI 客服' : '登录商城后继续进入 AI 客服', async ({ page, baseURL }) => {
    const mallToken = 'mall-sso-test-token'
    const mallUser = { id: 7, username: 'buyer', role: 0, status: 1 }
    const ragentUser = { userId: '7', username: 'buyer', role: 'user', token: 'ragent-sso-test-token' }
    let challenge: string | undefined

    if (alreadyLoggedIn) {
      await page.addInitScript(({ origin, mallToken, mallUser }) => {
        if (location.origin === origin) {
          localStorage.setItem('mall-token', mallToken)
          localStorage.setItem('mall_user', JSON.stringify(mallUser))
        }
      }, { origin: baseURL, mallToken, mallUser })
    }

    await page.route('https://api.github.com/**', route => route.fulfill({ json: { stargazers_count: 1 } }))
    await page.route('**/api/**', async route => {
      const { pathname } = new URL(route.request().url())
      if (pathname === '/api/user/login') {
        return route.fulfill({ json: { token: mallToken, user: mallUser } })
      }
      if (pathname === '/api/ragent-sso/ticket') {
        challenge = route.request().postDataJSON().challenge
        expect(challenge).toMatch(/^[a-f0-9]{64}$/)
        expect(route.request().headers().authorization).toBe(`Bearer ${mallToken}`)
        return route.fulfill({ json: { code: 'mall-sso-ticket' } })
      }
      if (pathname === '/api/ragent/auth/mall/exchange') {
        const { code, verifier } = route.request().postDataJSON()
        expect(code).toBe('mall-sso-ticket')
        expect(createHash('sha256').update(verifier).digest('hex')).toBe(challenge)
        return route.fulfill({ json: { code: '0', data: ragentUser } })
      }
      if (pathname === '/api/ragent/user/me') {
        return route.fulfill({ json: { code: '0', data: ragentUser } })
      }
      if (pathname === '/api/ragent/system/settings') {
        return route.fulfill({ json: { code: '0', data: { engine: { type: 'agent' } } } })
      }
      if (pathname.startsWith('/api/ragent/')) {
        return route.fulfill({ json: { code: '0', data: [] } })
      }
      return route.fulfill({ json: [] })
    })

    await page.goto('/')
    await page.getByText('客户服务', { exact: true }).hover()
    await page.getByText('咨询 AI 客服', { exact: true }).click()

    if (!alreadyLoggedIn) {
      await expect(page).toHaveURL(/\/login\?ragentChallenge=/)
      await page.getByPlaceholder('请输入登录账号').fill('buyer')
      await page.getByPlaceholder('请输入登录密码').fill('password123')
      await page.getByRole('button', { name: '开启购物之旅' }).click()
    }

    await expect(page).toHaveURL('http://127.0.0.1:4175/chat', { timeout: 15_000 })
    await expect(page.getByRole('textbox', { name: '消息', exact: true })).toBeVisible({ timeout: 10_000 })
    expect(await page.evaluate(() => localStorage.getItem('ragent_token'))).toBe(ragentUser.token)

    await page.getByRole('link', { name: '返回商城', exact: true }).click()
    await expect(page).toHaveURL(new URL('/', baseURL).toString())
    expect(await page.evaluate(() => localStorage.getItem('mall-token'))).toBe(mallToken)
  })
}

test('未登录访问订单页时跳转到登录页', async ({ page }) => {
  await page.goto('/orders')

  await expect(page).toHaveURL(/\/login$/)
  await expect(page.getByRole('heading', { name: 'E-MALL' })).toBeVisible()
})

test('买家可以通过登录页进入商城', async ({ page }) => {
  await page.route('**/api/**', async route => {
    const path = new URL(route.request().url()).pathname

    if (path === '/api/user/login') {
      await route.fulfill({
        json: {
          token: 'client-test-token',
          user: {
            id: 7,
            username: 'buyer',
            nickname: '测试买家',
            role: 0,
            status: 1
          }
        }
      })
      return
    }

    await route.fulfill({ json: [] })
  })

  await page.goto('/login')
  await page.getByPlaceholder('请输入登录账号').fill('buyer')
  await page.getByPlaceholder('请输入登录密码').fill('password123')
  await page.getByRole('button', { name: '开启购物之旅' }).click()

  await expect(page).toHaveURL(/\/$/)
  await expect(page.getByPlaceholder(/搜一搜/)).toBeVisible()
  await expect.poll(() => page.evaluate(() => localStorage.getItem('mall-token')))
    .toBe('client-test-token')
})

test('反馈和支付表单不使用已弃用的单选框 API', async ({ page }) => {
  const radioWarnings: string[] = []
  const runtimeErrors: string[] = []
  page.on('pageerror', error => runtimeErrors.push(error.message))
  page.on('console', message => {
    if (message.type() === 'warning' && message.text().includes('[el-radio]')) {
      radioWarnings.push(message.text())
    }
  })

  await page.addInitScript(() => {
    localStorage.setItem('mall-token', 'client-test-token')
    localStorage.setItem('mall_user', JSON.stringify({ id: 7, username: 'buyer', nickname: '测试买家', role: 0 }))
    localStorage.setItem('mall_cart', JSON.stringify([
      { id: 1, skuId: 10, name: '测试商品', price: 99, count: 1, stock: 5, spec: '默认规格', checked: true }
    ]))
  })
  await page.route('**/api/**', async route => {
    const path = new URL(route.request().url()).pathname
    if (path === '/api/product/detail/1') {
      await route.fulfill({ json: { id: 1, price: 99 } })
    } else if (path === '/api/product/skus/1') {
      await route.fulfill({ json: [{ id: 10, price: 99 }] })
    } else if (path === '/api/address/list') {
      await route.fulfill({
        json: [{ id: 3, receiverName: '测试买家', receiverPhone: '13800000000', province: '辽宁省', city: '沈阳市', region: '浑南区', detailAddress: '测试地址', isDefault: 1 }]
      })
    } else if (path === '/api/order/create') {
      expect(route.request().postDataJSON()).toMatchObject({ addressId: 3 })
      await route.fulfill({ json: { orderId: 1001, totalAmount: 109 } })
    } else {
      await route.fulfill({ json: [] })
    }
  })

  await page.goto('/profile')
  await page.waitForLoadState('networkidle')
  expect(runtimeErrors).toEqual([])
  await expect(page.getByRole('radio', { name: '功能建议' })).toBeVisible()

  await page.goto('/checkout')
  await page.getByRole('button', { name: '提交订单' }).click()
  await expect(page.getByRole('dialog', { name: 'E-MALL 专属收银台' })).toBeVisible()
  await expect(page.getByRole('radio', { name: '支付宝支付' })).toBeVisible()

  expect(radioWarnings).toEqual([])
})

test('付款链接定位本人待付款订单，打开页面不自动付款', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('mall-token', 'client-test-token')
    localStorage.setItem('mall_user', JSON.stringify({ id: 7, role: 0 }))
  })
  const writes: string[] = []
  await page.route('**/api/**', async route => {
    const req = route.request()
    if (req.method() !== 'GET') writes.push(req.url())
    const orders = ['A001', 'B002'].map((orderSn, i) => ({
      id: i + 1, orderSn, status: 0, totalAmount: 48, createTime: '2026-12-17 10:00:00',
      items: [{ productId: 10, productName: '陶瓷杯', productCount: 2, productPrice: 29 }]
    }))
    await route.fulfill({ json: new URL(req.url()).pathname === '/api/order/my' ? orders : [] })
  })
  await page.goto('/orders?orderSn=B002')
  const target = page.locator('#focused-mall-order')
  await expect(target).toContainText('B002')
  await expect(target.getByText('立即付款')).toBeVisible()
  expect(writes).toEqual([])
})
