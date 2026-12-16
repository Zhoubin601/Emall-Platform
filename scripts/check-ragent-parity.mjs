import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { chromium } from '@playwright/test'

const vue = process.env.RAGENT_VUE_ORIGIN || 'http://127.0.0.1:5175'
const react = process.env.RAGENT_REACT_ORIGIN || 'http://127.0.0.1:5176'
const api = process.env.RAGENT_COMPARE_API || 'http://127.0.0.1:9090/api/ragent'
const output = resolve(process.env.RAGENT_COMPARE_OUTPUT || 'output/ragent-parity')

const credentials = {username: process.env.RAGENT_COMPARE_USER || 'admin', password: process.env.RAGENT_COMPARE_PASSWORD || 'admin'}
const login = await fetch(api + '/auth/login', {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(credentials)
}).then(response => response.json())
assert.equal(login.code, '0', login.message)
const { token, ...user } = login.data
const headers = { Authorization: token }
const read = async (path) => (await fetch(api + path, { headers }).then(r => r.json())).data
const intent = (await read('/intent-tree/trees'))?.[0]
const agent = (await read('/agents'))?.agents?.[0]
const dashboard = await read('/system/settings')
assert.ok(intent?.id && agent?.id && dashboard?.engine)

const kb = { id: 'fixture-kb', name: '对比知识库', collectionName: 'parity_fixture', docCount: 1 }
const doc = { id: 'fixture-doc', kbId: kb.id, docName: '配送说明.txt', fileType: 'txt', enabled: 1 }
const list = records => ({ records, total: records.length, current: 1, size: 10, pages: 1 })
const skill = { id: 'fixture-skill', name: '配送咨询', description: '配送政策说明', enabled: true, tools: [] }
const receipt = [{ name: 'meta', data: { conversationId: 'fixture-chat', taskId: 'task-fixture' } }]
const done = { name: 'done', data: '[DONE]' }
const trace = { traceId: 'fixture-trace', traceName: '配送咨询', status: 'SUCCESS', durationMs: 250 }
const audit = { id: 'fixture-audit', bizType: 'KNOWLEDGE_BASE', action: 'UPDATE',
  operatorName: 'admin', createTime: '2026-12-08T09:00:00', summary: '修改配送知识库' }
const answer = { name: 'message', data: { type: 'answer', delta: '**已发货**。' } }
const tool = (status, extra = {}) => ({ name: 'block', data: {
  kind: 'tool', name: 'emall_cancel_order', displayName: '取消待付款订单',
  toolCallId: 'confirm-order', args: { orderSn: 'PARITY-1' }, status, ...extra
} })
const sources = [{ index: 1, docId: doc.id, docName: doc.docName, sourceType: 'KB', fileType: 'txt',
  url: '/preview/doc/' + doc.id, excerpt: '满 99 元包邮。' }]
const sse = (route, frames) => route.fulfill({
  contentType: 'text/event-stream',
  body: frames.map(({ name, data }) => 'event: ' + name + '\ndata: ' + JSON.stringify(data) + '\n\n').join('')
})
const ok = (route, data) => route.fulfill({ json: { code: '0', data } })
const screenshots = []
const errors = []
const browser = await chromium.launch()
await mkdir(output, { recursive: true })

async function setup(origin, viewport, engine, signedIn = true) {
  const context = await browser.newContext({ viewport, locale: 'zh-CN', reducedMotion: 'reduce' })
  if (signedIn) {
    await context.addInitScript(({ user, token }) => {
      localStorage.setItem('ragent_token', token)
      localStorage.setItem('ragent_user', JSON.stringify(user))
    }, { user, token })
  }
  await context.route('https://api.github.com/**', r => r.fulfill({ json: { stargazers_count: 2300 } }))
  await context.route('**/api/ragent/**', async route => {
    const url = new URL(route.request().url())
    const path = url.pathname.slice('/api/ragent'.length)
    if (path === '/system/settings') return ok(route, { ...dashboard, engine: { type: engine } })
    if (path === '/knowledge-base') return ok(route, list([kb]))
    if (path === '/knowledge-base/' + kb.id) return ok(route, kb)
    if (path === '/knowledge-base/' + kb.id + '/docs') return ok(route, list([doc]))
    if (path === '/knowledge-base/docs/' + doc.id) return ok(route, doc)
    if (path === '/knowledge-base/docs/' + doc.id + '/chunks') return ok(route, list([]))
    if (path === '/knowledge-base/docs/' + doc.id + '/preview' || path === '/knowledge-base/docs/' + doc.id + '/file') {
      return route.fulfill({ contentType: 'text/plain; charset=UTF-8', body: '满 99 元包邮。' })
    }
    if (path === '/rag/traces/runs') return ok(route, list([trace]))
    if (path === '/rag/traces/runs/' + trace.traceId) return ok(route, { run: trace, nodes: [] })
    if (path === '/rag/traces/runs/' + trace.traceId + '/nodes') return ok(route, [])
    if (path === '/biz-change-logs') return ok(route, list([audit]))
    if (path === '/agent-skills/' + skill.id) return ok(route, skill)
    if (path === '/agent/v1/conversations' || path === '/conversations') {
      return ok(route, [{ conversationId: 'fixture-history', title: '对比历史会话', turns: 1 }])
    }
    if (path.endsWith('/fixture-history/messages')) return ok(route, [
      { id: 'history-question', role: 'user', content: '什么时候发货？' },
      { id: 'history-answer', role: 'assistant', content: '**已保存的答复**', sources }
    ])
    if (path === '/agent/v1/chat') {
      const question = url.searchParams.get('question')
      if (question === '审核测试') return route.fulfill({ json: { code: 'A0001', message: '该请求未通过输入审核' } })
      if (question === '断线测试') return sse(route, [...receipt, { name: 'message', data: { type: 'answer', delta: '部分回复' } }])
      if (question === '取消订单 PARITY-1') return sse(route, [...receipt, tool('pending'),
        { name: 'confirm', data: { messageId: 'pending-id', calls: [{ toolCallId: 'confirm-order', name: 'emall_cancel_order' }] } }, done])
      return sse(route, [...receipt, tool('running'), tool('done', { result: '查询完成' }),
        answer, { name: 'finish', data: { messageId: 'done-id', messageStatus: 'NORMAL' } }, done])
    }
    if (path.includes('/agent/v1/') && path.endsWith('/confirm')) {
      return sse(route, [...receipt, tool('running'), tool('done', { result: '订单已取消' }),
        { name: 'message', data: { type: 'answer', delta: '订单已取消。' } },
        { name: 'finish', data: { messageId: 'confirmed-id', messageStatus: 'NORMAL' } }, done])
    }
    if (path === '/rag/v3/chat') return sse(route, [...receipt, {
      name: 'message', data: { type: 'response', delta: '**已发货**。' }
    }, { name: 'finish', data: { messageId: 'workflow-answer', title: '配送咨询', sources } }, done])
    if (path.endsWith('/fixture-chat/messages')) return ok(route, [])
    return route.continue()
  })
  const page = await context.newPage()
  page.on('pageerror', e => errors.push({ origin, viewport, url: new URL(page.url()).pathname, error: e.message }))
  return { context, page }
}

async function capture(page, tag) {
  await page.evaluate(() => document.fonts.ready)
  await page.evaluate(async () => {
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    await Promise.allSettled(document.getAnimations()
      .filter(animation => typeof animation.transitionProperty === 'string')
      .map(animation => animation.finished))
  })
  await page.screenshot({ path: resolve(output, tag + '.png'), animations: 'disabled' })
  const state = await page.evaluate(() => {
    const box = selector => {
      const element = document.querySelector(selector)
      if (!element) return null
      const { x, y, width, height } = element.getBoundingClientRect()
      const style = getComputedStyle(element)
      return { x, y, width, height, font: style.fontSize, color: style.color, background: style.backgroundColor }
    }
    return {
      text: document.body.innerText.split('\n').map(line => line.trim()).filter(Boolean),
      documentWidth: document.documentElement.scrollWidth,
      header: box('header'),
      textarea: box('textarea'),
      title: box('h1')
    }
  })
  screenshots.push({ tag, path: new URL(page.url()).pathname, ...state })
}

try {
  const pages = [
    '/admin/dashboard', '/admin/knowledge', '/admin/knowledge/' + kb.id,
    '/admin/knowledge/' + kb.id + '/docs/' + doc.id, '/admin/knowledge-graph', '/admin/intent-tree',
    '/admin/intent-list', '/admin/intent-list/' + intent.id + '/edit', '/admin/ingestion',
    '/admin/traces', '/admin/traces/' + trace.traceId, '/admin/change-logs', '/admin/settings', '/admin/sample-questions', '/admin/mappings',
    '/admin/agents', '/admin/agents/' + agent.id, '/admin/agent-skills', '/admin/agent-skills/' + skill.id,
    '/admin/users', '/change-logs', '/preview/doc/' + doc.id, '/page-does-not-exist'
  ]
  const combinations = [
    ['react', react, 'desktop', { width: 1440, height: 900 }],
    ['vue', vue, 'desktop', { width: 1440, height: 900 }],
    ['react', react, 'mobile', { width: 390, height: 844 }],
    ['vue', vue, 'mobile', { width: 390, height: 844 }]
  ]
  await Promise.all(combinations.map(async ([framework, origin, size, viewport]) => {
    const tag = framework + '-' + size
    const guest = await setup(origin, viewport, 'agent', false)
    await guest.page.goto(origin + '/login', { waitUntil: 'networkidle' })
    await capture(guest.page, tag + '-login')
    await guest.context.close()
    for (const engine of ['agent', 'workflow']) {
      const { context, page } = await setup(origin, viewport, engine)
      try {
        await page.goto(origin + '/chat', { waitUntil: 'networkidle' })
        await capture(page, tag + '-' + engine + '-welcome')
        const input = page.locator('textarea').first()
        await input.fill('查询我的订单', { timeout: 8000 })
        await input.press('Enter')
        await page.getByText('已发货', { exact: true }).first().waitFor({ timeout: 8000 })
        await capture(page, tag + '-' + engine + '-answer')
        if (engine === 'workflow') {
          await page.getByRole('button', { name: '1 篇来源' }).click({ timeout: 8000 })
          await page.getByRole('button', { name: /配送说明/ }).waitFor({ timeout: 5000 })
          await capture(page, tag + '-workflow-sources')
          if (framework === 'vue') {
            await page.locator('aside[aria-hidden="false"]').getByRole('button', { name: '关闭', exact: true }).click()
          } else {
            await page.keyboard.press('Escape')
          }
        }
        if (engine === 'agent') {
          await input.fill('审核测试')
          await input.press('Enter')
          await page.getByText('该请求未通过输入审核', { exact: true }).first().waitFor()
          await capture(page, tag + '-agent-refusal')
          await input.fill('断线测试')
          await input.press('Enter')
          await page.getByText('生成失败，请稍后重试', { exact: true }).first().waitFor()
          await input.fill('取消订单 PARITY-1')
          await input.press('Enter')
          const approve = page.getByRole('button', { name: '确认执行', exact: true }).last()
          await approve.waitFor({ timeout: 8000 })
          await capture(page, tag + '-agent-confirm')
          await approve.click({ timeout: 5000 })
          await page.getByText('订单已取消。', { exact: true }).last().waitFor({ timeout: 5000 })
          await capture(page, tag + '-agent-resumed')
        }
        await page.goto(origin + '/chat/fixture-history', { waitUntil: 'networkidle' })
        await page.getByText('已保存的答复', { exact: true }).first().waitFor({ timeout: 5000 })
        await capture(page, tag + '-' + engine + '-history')
      } catch (e) {
        errors.push({ tag, engine, message: e.message })
      } finally {
        await context.close()
      }
    }
    const { context, page } = await setup(origin, viewport, 'agent')
    try {
      for (const path of pages) {
        const name = path.slice(1).replaceAll('/', '_')
        try {
          await page.goto(origin + path, { waitUntil: 'networkidle', timeout: 12000 })
          await capture(page, tag + '-' + name)
        } catch (e) {
          errors.push({ tag, path, message: e.message })
        }
      }
    } finally {
      await context.close()
    }
  }))
} finally {
  await browser.close()
  screenshots.sort((a, b) => a.tag.localeCompare(b.tag))
  await writeFile(resolve(output, 'pages.json'), JSON.stringify({ screenshots, errors }, null, 2))
  console.log(JSON.stringify({ captures: screenshots.length, errors }, null, 2))
  if (errors.length) process.exitCode = 1
}
