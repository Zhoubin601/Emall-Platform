<script setup lang="ts">
defineOptions({
  name: 'AgentTurnItem',
  inheritAttrs: false
})
import { Fragment, createTextVNode, createVNode, defineComponent, computed } from 'vue'
import { getMallOrigin } from '@/utils/mall'
import AgentMarkdownRenderer from './AgentMarkdownRenderer.vue'
import { buildTimelineRows, formatDuration, type TraceChannel, type TraceRow } from '@/lib/agentTimeline'
import { useAgentChatStore } from '@/stores/agentChatStore'
import type { AgentBlockUI, AgentConfirmCall, AgentTurn } from '@/types/agent'
const GLYPH: Record<TraceChannel, string> = {
  user: '▷',
  reasoning: '○',
  tool: '●',
  answer: '▮',
  hint: '·',
  confirm: '◈',
  error: '✕',
  batch: '≡'
}

/**
 * 确认卡的五种状态各配一枚芯片与一句引导语
 * 同意与取消各说各的：一句话罩两种结局只能含混，而这一句要回答的正是「到底办没办」
 * 引导语只说裁决结果，跑到哪一步交给逐项芯片与汇总后缀
 */
const CONFIRM_STATE: Partial<
  Record<
    string,
    {
      label: string
      cls: string
      lead: string
    }
  >
> = {
  pending: {
    label: '待确认',
    cls: 'agent-status-run',
    lead: '以下操作会真实生效，确认后才执行'
  },
  submitting: {
    label: '提交中',
    cls: 'agent-status-run',
    lead: '正在把你的决定送给后台，结果以这里稍后的显示为准'
  },
  approved: {
    label: '已同意',
    cls: 'agent-status-ok',
    lead: '以下操作已确认执行'
  },
  denied: {
    label: '已取消',
    cls: 'agent-status-ok',
    lead: '以下操作已取消，未曾执行'
  },
  expired: {
    label: '已失效',
    cls: 'agent-status-err',
    lead: '这一步已经失效，未曾执行，需要的话请重新提问'
  }
}

/**
 * 工具行七态芯片 denied 走静字不走红——用户自己按的取消不是出错
 */
const TOOL_STATE: Partial<
  Record<
    string,
    {
      label: string
      cls: string
    }
  >
> = {
  pending: {
    label: '待执行',
    cls: 'agent-status-idle'
  },
  running: {
    label: '运行中',
    cls: 'agent-status-run'
  },
  awaiting: {
    label: '待确认',
    cls: 'agent-status-idle'
  },
  done: {
    label: '完成',
    cls: 'agent-status-ok'
  },
  failed: {
    label: '失败',
    cls: 'agent-status-err'
  },
  denied: {
    label: '已拒绝',
    cls: 'agent-status-idle'
  },
  interrupted: {
    label: '已中断',
    cls: 'agent-status-err'
  }
}

// awaiting 再分：卡里点名的在等授权 同批其余的只是随批等着
const BATCH_WAITING = {
  label: '随批等待',
  cls: 'agent-status-idle'
}

// 确认卡逐项芯片 不收 pending / awaiting：还没轮到的标出来会读成已了结
const ITEM_STATE: Partial<
  Record<
    string,
    {
      label: string
      cls: string
    }
  >
> = {
  running: TOOL_STATE.running,
  done: TOOL_STATE.done,
  failed: TOOL_STATE.failed,
  denied: TOOL_STATE.denied,
  interrupted: TOOL_STATE.interrupted
}

// 耗时 tooltip 三个通道量的东西不同
const DURATION_HINT: Partial<Record<TraceChannel, string>> = {
  batch: '服务端计时 · 工具体时间包络',
  tool: '服务端计时 · 本次执行耗时',
  reasoning: '服务端计时 · 这段文字流了多久',
  answer: '服务端计时 · 这段文字流了多久',
  error: '服务端计时 · 这段文字流了多久'
}
const NAME: Record<TraceChannel, string> = {
  user: 'you',
  reasoning: 'reasoning',
  tool: 'tool',
  answer: 'answer',
  hint: 'hint',
  confirm: 'confirm',
  error: 'error',
  batch: 'batch'
}
interface AgentTurnItemProps {
  turn: AgentTurn
  /** 卡头旁注 目前只有待机空态的预演卡用它标「示例」 */
  note?: string
}

/** 一轮用户↔助手收进一张卡：轮次头 + 各通道轨迹行 示波器时间轴在卡内贯穿 */

const TraceRowItem = defineComponent(
  (componentProps: { row: TraceRow; showTs: boolean }) => {
    const toolState = computed(() =>
      componentProps.row.channel === 'tool'
        ? componentProps.row.batchWaiting
          ? BATCH_WAITING
          : TOOL_STATE[componentProps.row.block?.status ?? '']
        : undefined
    )
    const failed = computed(
      () => componentProps.row.channel === 'tool' && componentProps.row.block?.status === 'failed'
    )
    const running = computed(
      () => componentProps.row.channel === 'tool' && componentProps.row.block?.status === 'running'
    )
    const confirmState = computed(() =>
      componentProps.row.channel === 'confirm'
        ? CONFIRM_STATE[componentProps.row.block?.status ?? '']
        : undefined
    )
    // 文本通道耗时标「生成」 工具通道不标
    const textual = computed(
      () =>
        componentProps.row.channel === 'reasoning' ||
        componentProps.row.channel === 'answer' ||
        componentProps.row.channel === 'error'
    )
    return () => {
      return createVNode(
        'div',
        {
          class: 'agent-row',
          'data-channel': componentProps.row.channel,
          'data-failed': failed.value,
          'data-streaming': Boolean(componentProps.row.streaming || running.value)
        },
        [
          createVNode(
            'div',
            {
              class: 'agent-row-rail'
            },
            [
              createVNode(
                'span',
                {
                  class: 'agent-node'
                },
                [GLYPH[componentProps.row.channel]]
              )
            ]
          ),
          createVNode(
            'div',
            {
              class: 'agent-row-content'
            },
            [
              createVNode(
                'div',
                {
                  class: 'agent-meta-line'
                },
                [
                  createVNode(
                    'span',
                    {
                      class: 'agent-channel'
                    },
                    [NAME[componentProps.row.channel]]
                  ),
                  confirmState.value
                    ? createVNode(
                        'span',
                        {
                          class: confirmState.value.cls
                        },
                        [confirmState.value.label]
                      )
                    : null,
                  componentProps.row.channel === 'tool' && componentProps.row.block?.name
                    ? createVNode(
                        'span',
                        {
                          class: 'agent-tool-chip'
                        },
                        [componentProps.row.block.name]
                      )
                    : null,
                  componentProps.row.channel === 'tool' &&
                  componentProps.row.block?.displayName &&
                  componentProps.row.block.displayName !== componentProps.row.block.name
                    ? createVNode(
                        'span',
                        {
                          class: 'agent-turn-label'
                        },
                        [componentProps.row.block.displayName]
                      )
                    : null,
                  componentProps.row.channel === 'batch'
                    ? createVNode(
                        'span',
                        {
                          class: 'agent-batch-note',
                          title: componentProps.row.parallel
                            ? '各工具体的执行区间有重叠 · 行序是模型声明的先后，不是执行先后'
                            : undefined
                        },
                        [
                          createTextVNode('同批 '),
                          componentProps.row.batchSize,
                          createTextVNode(' 个工具'),
                          componentProps.row.parallel ? ' · 并行' : ''
                        ]
                      )
                    : null,
                  toolState.value
                    ? createVNode(
                        'span',
                        {
                          class: toolState.value.cls
                        },
                        [toolState.value.label]
                      )
                    : null,
                  componentProps.row.durationMs != null
                    ? createVNode(
                        'span',
                        {
                          class: 'agent-row-dur',
                          title: DURATION_HINT[componentProps.row.channel] ?? DURATION_HINT.tool
                        },
                        [textual.value ? ' · 生成 ' : ' · ', formatDuration(componentProps.row.durationMs)]
                      )
                    : null,
                  componentProps.showTs
                    ? createVNode(
                        'span',
                        {
                          class: 'agent-row-ts'
                        },
                        [componentProps.row.ts]
                      )
                    : null
                ]
              ),
              createVNode(
                RowBody,
                {
                  row: componentProps.row
                },
                null
              )
            ]
          )
        ]
      )
    }
  },
  {
    name: 'TraceRowItem',
    inheritAttrs: false,
    props: ['row', 'showTs']
  }
)
const RowBody = defineComponent(
  (componentProps: { row: TraceRow }) => {
    return () => {
      // 批头只是一行交代 底下各工具行自己有正文
      if (componentProps.row.channel === 'batch') {
        return null
      }
      if (componentProps.row.channel === 'tool' && componentProps.row.block) {
        return createVNode(
          ToolCallBox,
          {
            block: componentProps.row.block,
            messageId: componentProps.row.messageId
          },
          null
        )
      }
      if (componentProps.row.channel === 'confirm' && componentProps.row.block) {
        return createVNode(
          ConfirmBox,
          {
            block: componentProps.row.block,
            messageId: componentProps.row.messageId,
            outcomes: componentProps.row.outcomes
          },
          null
        )
      }
      if (componentProps.row.channel === 'reasoning' && componentProps.row.block) {
        return createVNode(
          ReasoningRow,
          {
            block: componentProps.row.block,
            messageId: componentProps.row.messageId,
            streaming: componentProps.row.streaming
          },
          null
        )
      }
      if (componentProps.row.channel === 'answer') {
        return createVNode(
          'div',
          {
            class: 'agent-answer-form'
          },
          [
            createVNode(
              AgentMarkdownRenderer,
              {
                content: componentProps.row.text ?? ''
              },
              null
            )
          ]
        )
      }
      return createVNode(
        'div',
        {
          class: 'agent-row-text'
        },
        [componentProps.row.text]
      )
    }
  },
  {
    name: 'RowBody',
    inheritAttrs: false,
    props: ['row']
  }
)
/**
 * 多项同工具调用时把取值一样的参数提到卡头 每项只留差异
 * 差异集为空说明两次调用一模一样 那就不提 免得每项只剩一个编号
 */
function splitCommonFields(calls: AgentConfirmCall[]) {
  const all = calls.map((call) => call.fields ?? [])
  if (calls.length < 2 || calls.some((call) => call.name !== calls[0].name)) {
    return {
      common: [],
      items: all
    }
  }
  const shared = all[0].filter((field) =>
    all.every((fields) => fields.some((f) => f.name === field.name && f.value === field.value))
  )
  const names = new Set(shared.map((field) => field.name))
  const items = all.map((fields) => fields.filter((field) => !names.has(field.name)))
  return items.every((fields) => fields.length === 0)
    ? {
        common: [],
        items: all
      }
    : {
        common: shared,
        items
      }
}

/** 一半成功一半失败时 只说「已同意」会把失败那条盖过去 */
function outcomeSummary(outcomes?: (AgentBlockUI | undefined)[]) {
  if (!outcomes || outcomes.length < 2) return ''
  const done = outcomes.filter((block) => block?.status === 'done').length
  const failed = outcomes.filter((block) => block?.status === 'failed').length
  if (done + failed < outcomes.length) return ''
  if (failed === 0) return `${done} 项全部完成`
  if (done === 0) return `${failed} 项全部失败`
  return `${done} 项成功 ${failed} 项失败`
}
const FieldList = defineComponent(
  (componentProps: { fields: AgentConfirmCall['fields']; className: string }) => {
    return () => {
      if (!componentProps.fields || componentProps.fields.length === 0) return null
      return createVNode(
        'dl',
        {
          class: componentProps.className
        },
        [
          componentProps.fields.map((field) =>
            createVNode(
              Fragment,
              {
                key: field.name
              },
              [createVNode('dt', null, [field.label]), createVNode('dd', { 'data-total': field.name === '实际应付' }, [field.value])]
            )
          )
        ]
      )
    }
  },
  {
    name: 'FieldList',
    inheritAttrs: false,
    props: ['fields', 'className']
  }
)
/**
 * 写操作确认卡：列出这一步要动的工具与入参 整卡一次裁决 不逐条勾选
 * 裁决后按钮撤走只留结论 —— 已经发生的事不该再摆一副能改的样子
 * 只报中文名：这里问的是「要不要办这件事」 工具 ID 属于实现 要查看下面的 tool 行一直都在
 */
const ConfirmBox = defineComponent(
  (componentProps: {
    block: AgentBlockUI
    messageId?: string
    outcomes?: (AgentBlockUI | undefined)[]
  }) => {
    const confirmPendingTool = computed(() => ((state) => state.confirmPendingTool)(useAgentChatStore()))
    const toggleBlockOpen = computed(() => ((state) => state.toggleBlockOpen)(useAgentChatStore()))
    const isStreaming = computed(() => ((state) => state.isStreaming)(useAgentChatStore()))
    const calls = computed(() => componentProps.block.calls ?? [])
    const orderAction = computed(() => {
      if (calls.value.length !== 1) return null
      switch (calls.value[0]?.name) {
        case 'emall_create_order': return { title: '核对订单', confirm: '确认下单', deny: '放弃操作' }
        case 'emall_cancel_order': return { title: '确认取消这笔订单？', confirm: '确认取消订单', deny: '保留订单' }
        default: return null
      }
    })
    const blocked = computed(() => calls.value.find(call => call.blockedReason)?.blockedReason)
    const pending = computed(() => componentProps.block.status === 'pending')
    // 兜底句不猜结局：后端将来加了新状态，这里宁可只报事实
    const lead = computed(
      () => CONFIRM_STATE[componentProps.block.status ?? '']?.lead ?? '以下操作已提交确认'
    )
    const summary = computed(() => outcomeSummary(componentProps.outcomes))
    const _derived = computed(() => splitCommonFields(calls.value))
    // 有共同项即说明各项同工具 工具名跟着提到卡头 不必每项重复一遍
    const head = computed(() => (_derived.value.common.length > 0 ? calls.value[0] : undefined))
    const raw = computed(() => calls.value.map((call) => call.arguments).filter(Boolean))
    return () => {
      return createVNode(
        'div',
        {
          class: ['agent-confirm', { 'agent-confirm-order': !!orderAction.value }]
        },
        [
          createVNode(
            'p',
            {
              class: 'agent-confirm-lead'
            },
            [
              pending.value ? blocked.value || orderAction.value?.title || lead.value : lead.value,
              summary.value
                ? createVNode(
                    'span',
                    {
                      class: 'agent-confirm-summary'
                    },
                    [createTextVNode(' \xB7 '), summary.value]
                  )
                : null
            ]
          ),
          head.value
            ? createVNode(
                'div',
                {
                  class: 'agent-confirm-head'
                },
                [
                  createVNode(
                    'div',
                    {
                      class: 'agent-confirm-name'
                    },
                    [
                      createVNode('span', null, [head.value.displayName || head.value.name]),
                      createVNode(
                        'span',
                        {
                          class: 'agent-row-count'
                        },
                        [createTextVNode('\xD7'), calls.value.length]
                      )
                    ]
                  ),
                  createVNode(
                    FieldList,
                    {
                      fields: _derived.value.common,
                      className: 'agent-confirm-fields'
                    },
                    null
                  )
                ]
              )
            : null,
          createVNode(
            'ul',
            {
              class: 'agent-confirm-list'
            },
            [
              calls.value.map((call, i) => {
                const state = ITEM_STATE[componentProps.outcomes?.[i]?.status ?? '']
                return createVNode(
                  'li',
                  {
                    key: call.toolCallId
                  },
                  [
                    createVNode(
                      'div',
                      {
                        class: 'agent-confirm-name'
                      },
                      [
                        calls.value.length > 1
                          ? createVNode(
                              'span',
                              {
                                class: 'agent-confirm-no'
                              },
                              [createTextVNode('#'), i + 1]
                            )
                          : null,
                        head.value ? null : createVNode('span', null, [call.displayName || call.name]),
                        state
                          ? createVNode(
                              'span',
                              {
                                class: state.cls
                              },
                              [state.label]
                            )
                          : null
                      ]
                    ),
                    createVNode(
                      FieldList,
                      {
                        fields: _derived.value.items[i],
                        className: 'agent-confirm-fields'
                      },
                      null
                    )
                  ]
                )
              })
            ]
          ),
          raw.value.length > 0
            ? createVNode(
                'div',
                {
                  class: 'agent-confirm-raw'
                },
                [
                  createVNode(
                    'button',
                    {
                      type: 'button',
                      class: 'agent-tool-summary',
                      onClick: () => {
                        if (componentProps.messageId)
                          toggleBlockOpen.value(componentProps.messageId, componentProps.block.id)
                      },
                      'aria-expanded': Boolean(componentProps.block.open)
                    },
                    [
                      createVNode(
                        'span',
                        {
                          class: 'agent-caret'
                        },
                        [componentProps.block.open ? '▾' : '▸']
                      ),
                      createVNode(
                        'span',
                        {
                          class: 'agent-tool-preview'
                        },
                        [createTextVNode('原始参数')]
                      )
                    ]
                  ),
                  componentProps.block.open
                    ? raw.value.map((text, i) =>
                        createVNode(
                          'pre',
                          {
                            key: i,
                            class: 'agent-pre'
                          },
                          [text]
                        )
                      )
                    : null
                ]
              )
            : null,
          pending.value
            ? createVNode(
                'div',
                {
                  class: 'agent-confirm-actions'
                },
                [
                  createVNode(
                    'button',
                    {
                      type: 'button',
                      class: 'agent-confirm-btn',
                      'data-primary': 'true',
                      disabled: !!blocked.value || isStreaming.value || !componentProps.messageId,
                      onClick: () => {
                        if (!blocked.value && componentProps.messageId)
                          confirmPendingTool.value(componentProps.messageId, componentProps.block.id, true)
                      }
                    },
                    [createTextVNode(orderAction.value?.confirm ?? '确认执行')]
                  ),
                  createVNode(
                    'button',
                    {
                      type: 'button',
                      class: 'agent-confirm-btn',
                      disabled: isStreaming.value || !componentProps.messageId,
                      onClick: () => {
                        if (componentProps.messageId)
                          confirmPendingTool.value(componentProps.messageId, componentProps.block.id, false)
                      }
                    },
                    [createTextVNode(blocked.value ? '关闭' : orderAction.value?.deny ?? '取消')]
                  )
                ]
              )
            : null
        ]
      )
    }
  },
  {
    name: 'ConfirmBox',
    inheritAttrs: false,
    props: ['block', 'messageId', 'outcomes']
  }
)
/**
 * 思考轨迹：正在想时强制展开实时滚字 块结束自动收成一行摘要 点开可重看
 */
const ReasoningRow = defineComponent(
  (componentProps: { block: AgentBlockUI; messageId?: string; streaming?: boolean }) => {
    const toggleBlockOpen = computed(() => ((state) => state.toggleBlockOpen)(useAgentChatStore()))
    const open = computed(() => Boolean(componentProps.block.open) || Boolean(componentProps.streaming))
    return () => {
      return createVNode('div', null, [
        createVNode(
          'button',
          {
            type: 'button',
            class: 'agent-reasoning-toggle',
            onClick: () => {
              if (componentProps.messageId)
                toggleBlockOpen.value(componentProps.messageId, componentProps.block.id)
            },
            'aria-expanded': open.value
          },
          [
            createVNode(
              'span',
              {
                class: 'agent-caret'
              },
              [open.value ? '▾' : '▸']
            ),
            createVNode(
              'span',
              {
                class: 'agent-reasoning-peek'
              },
              [peek(componentProps.block.text ?? '')]
            )
          ]
        ),
        open.value
          ? createVNode(
              'div',
              {
                class: 'agent-reasoning-body'
              },
              [
                createVNode(
                  AgentMarkdownRenderer,
                  {
                    content: componentProps.block.text ?? ''
                  },
                  null
                )
              ]
            )
          : null
      ])
    }
  },
  {
    name: 'ReasoningRow',
    inheritAttrs: false,
    props: ['block', 'messageId', 'streaming']
  }
)
/**
 * 工具块：一行结果摘要 + 展开看完整返回 失败时错因直接显在摘要位（不展开也看得到）
 */
const ToolCallBox = defineComponent(
  (componentProps: { block: AgentBlockUI; messageId?: string }) => {
    const toggleBlockOpen = computed(() => ((state) => state.toggleBlockOpen)(useAgentChatStore()))
    const open = computed(() => Boolean(componentProps.block.open))
    const failed = computed(() => componentProps.block.status === 'failed')
    const raw = computed(() => componentProps.block.result ?? '')
    const parsed = computed(() => tryParse(raw.value))
    const paymentUrl = computed(() => {
      if (componentProps.block.name !== 'emall_create_order' || failed.value) return
      const sn = raw.value.match(/\[前往付款\]\(https?:\/\/[^/]+\/orders\?orderSn=([a-zA-Z0-9_-]+)\)/)?.[1]
      return sn ? new URL('/orders?orderSn=' + sn, getMallOrigin()).href : undefined
    })
    return () => {
      if (componentProps.block.status === 'running') {
        return createVNode(
          'div',
          {
            class: 'agent-toolbox'
          },
          [
            createVNode(
              'div',
              {
                class: 'agent-tool-summary'
              },
              [
                createVNode(
                  'span',
                  {
                    class: 'agent-caret'
                  },
                  [createTextVNode('▸')]
                ),
                createVNode(
                  'span',
                  {
                    class: 'agent-tool-preview'
                  },
                  [createTextVNode('执行中…')]
                )
              ]
            )
          ]
        )
      }

      // 没到过执行就没有返回可看
      if (
        componentProps.block.status === 'pending' ||
        componentProps.block.status === 'awaiting' ||
        componentProps.block.status === 'denied'
      ) {
        return null
      }
      // 中断且无结果也不展开
      if (componentProps.block.status === 'interrupted' && !raw.value) {
        return null
      }
      const summary = computed(() =>
        failed.value ? errorSummary(raw.value) : summarize(parsed.value, raw.value)
      )
      const full = computed(() => (parsed.value != null ? stringify(parsed.value) : raw.value))
      return createVNode(
        'div',
        {
          class: 'agent-toolbox'
        },
        [
          createVNode(
            'button',
            {
              type: 'button',
              class: 'agent-tool-summary',
              onClick: () => {
                if (componentProps.messageId)
                  toggleBlockOpen.value(componentProps.messageId, componentProps.block.id)
              },
              'aria-expanded': open.value
            },
            [
              createVNode(
                'span',
                {
                  class: 'agent-caret'
                },
                [open.value ? '▾' : '▸']
              ),
              createVNode(
                'span',
                {
                  class: 'agent-tool-preview'
                },
                [summary.value]
              )
            ]
          ),
          paymentUrl.value
            ? createVNode('a', {
                class: 'agent-confirm-btn agent-payment-link', 'data-primary': 'true',
                href: paymentUrl.value, target: '_blank', rel: 'noopener noreferrer'
              }, '前往付款')
            : null,
          open.value
            ? createVNode(
                'pre',
                {
                  class: 'agent-pre'
                },
                [full.value || '（空返回）']
              )
            : null
        ]
      )
    }
  },
  {
    name: 'ToolCallBox',
    inheritAttrs: false,
    props: ['block', 'messageId']
  }
)
/** 单行去 markdown 记号：标题/列表前缀与强调符 折叠摘要不该露原始符号 */
function stripMdMarks(line: string): string {
  return line
    .replace(/^#{1,6}\s*/, '')
    .replace(/^[-*+]\s+/, '')
    .replace(/[*_`>]/g, '')
    .trim()
}

/** 压平 markdown 文本为一行：丢分隔线 逐行去记号后以空格拼接 */
function flattenMd(text: string): string {
  return text
    .split('\n')
    .map((s) => s.trim())
    .filter((s) => s && !/^(-{3,}|\*{3,}|_{3,})$/.test(s))
    .map(stripMdMarks)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** 取首个非空行、去掉 markdown 记号 作为思考折叠态的一行摘要 */
function peek(text: string): string {
  const line =
    text
      .split('\n')
      .map((s) => s.trim())
      .find(Boolean) ?? ''
  const clean = stripMdMarks(line)
  return clean.length > 84 ? `${clean.slice(0, 84)}…` : clean || '思考中'
}
function tryParse(text: string): unknown {
  if (!text) return null
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

/** 去掉可能的 Error 前缀 只留人能看懂的错因 */
function errorSummary(text: string): string {
  const t = text.replace(/^\s*error[:：]\s*/i, '').trim()
  return t.length > 120 ? `${t.slice(0, 120)}…` : t || '工具执行出错'
}
function summarize(json: unknown, text: string): string {
  if (json == null) {
    const t = flattenMd(text)
    return t.length > 96 ? `${t.slice(0, 96)}…` : t || '（空返回）'
  }
  if (Array.isArray(json)) return `数组 · ${json.length} 项`
  if (typeof json === 'object') {
    const compact = JSON.stringify(json)
    if (compact.length <= 96) return compact
    const keys = Object.keys(json as object)
    return `对象 · ${keys.slice(0, 4).join(', ')}${keys.length > 4 ? '…' : ''}`
  }
  return String(json)
}
function stringify(v: unknown): string {
  try {
    return JSON.stringify(v, null, 2)
  } catch {
    return String(v)
  }
}
const componentProps = defineProps<AgentTurnItemProps>()
const rows = computed(() => buildTimelineRows(componentProps.turn))
const headTs = computed(() => rows.value[0]?.ts || '')
const streaming = computed(() =>
  componentProps.turn.assistants.some((assistant) => assistant.status === 'streaming')
)
// 流式中不显示总耗时 收尾实测或回放差值就绪后才亮
// 一问多答按段累加：确认前那段与续跑那段合起来才是这一轮从提问到收尾的真实耗时
const totalMs = computed(() =>
  componentProps.turn.assistants.reduce((sum, assistant) => sum + (assistant.elapsedMs ?? 0), 0)
)
const elapsed = computed(() => (streaming.value ? '' : formatDuration(totalMs.value || undefined)))
</script>

<template>
  <section class="agent-turn">
    <header class="agent-turn-head">
      <span class="agent-turn-no">{{ 'TURN ' }}{{ componentProps.turn.index }}</span>
      <template v-if="componentProps.note">
        <span class="agent-turn-note">{{ componentProps.note }}</span>
      </template>
      <span class="agent-turn-ts">
        {{ headTs }}
        <template v-if="elapsed">
          <span class="agent-turn-dur">{{ ' · ' }}{{ elapsed }}</span>
        </template>
      </span>
    </header>
    <TraceRowItem v-for="(row, i) in rows" :key="row.key" :row="row" :showTs="i > 0" />
  </section>
</template>

<style scoped>
:global(.agent-turn-label) {
  color: var(--agent-muted);
}
</style>
