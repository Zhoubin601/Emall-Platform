import { afterEach, expect, test, vi } from 'vitest'
import { createAgentStreamResponse, AgentServerError } from '@/services/streaming/agentStream'
import { createStreamResponse } from '@/services/streaming/workflowStream'

afterEach(() => vi.unstubAllGlobals())

test('Agent 流建立前保留服务端拒绝原因', async () => {
  const fetch = vi.fn(async () => Response.json({ code: 'A000001', message: '抱歉，这个请求我无法处理。' }))
  vi.stubGlobal('fetch', fetch)
  const onMeta = vi.fn()
  const stream = createAgentStreamResponse({ url: '/agent/v1/chat' }, { onMeta })
  await expect(stream.start()).rejects.toBeInstanceOf(AgentServerError)
  expect(fetch).toHaveBeenCalledTimes(1)
  expect(onMeta).not.toHaveBeenCalled()
})

test('Workflow 区分流前业务拒绝，断流后保留已经收到的消息', async () => {
  const fetch = vi.fn()
    .mockResolvedValueOnce(Response.json({ code: 'A000001', message: '当前会话正在处理中' }))
    .mockResolvedValueOnce(new Response(
      'event: message\ndata: {"type":"response","delta":"部分回答"}\n\n',
      { headers: { 'Content-Type': 'text/event-stream' } }
    ))
  vi.stubGlobal('fetch', fetch)
  const onMessage = vi.fn()
  const onDone = vi.fn()
  const stream = () => createStreamResponse({ url: '/rag/v3/chat' }, { onMessage, onDone })

  await expect(stream().start()).rejects.toThrow('当前会话正在处理中')
  expect(onMessage).not.toHaveBeenCalled()
  await expect(stream().start()).rejects.toThrow('连接已中断，本轮回答未完成')
  expect(onMessage).toHaveBeenCalledWith({ type: 'response', delta: '部分回答' })
  expect(onDone).not.toHaveBeenCalled()
  expect(fetch).toHaveBeenCalledTimes(2)
})
