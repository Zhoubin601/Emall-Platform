<script setup lang="ts">
defineOptions({
  name: 'AgentWelcomeScreen',
  inheritAttrs: false
})
import { shallowRef, createTextVNode, createVNode, Fragment, defineComponent, computed } from 'vue'
import { mountEffect, refSetter } from '@/composables/component'
import AgentTurnItem from './AgentTurn.vue'
import { listSampleQuestions } from '@/services/sampleQuestionService'
import { useAgentChatStore } from '@/stores/agentChatStore'
import { useAuthStore } from '@/stores/authStore'
import type { AgentTurn } from '@/types/agent'

/** 待机页取几条 后台配得少就少显示 不凑数 */
const SAMPLE_LIMIT = 4

/** 图注带：四格按时间顺序讲一次问答的四段 ▷○●▮ 只在这里解释一次 */
const STEPS = [
  ['▷', '提问', '你说的原话'],
  ['○', '思考', '它怎么想的'],
  ['●', '工具', '调了什么、返回什么'],
  ['▮', '答复', '最后怎么答']
]

// 用模拟订单演示先定位订单、再查发货状态的流程。
const DEMO_ORDER_SN = 'DEMO202612020001'
const DEMO_TURN: AgentTurn = {
  id: 'demo',
  index: 1,
  user: {
    id: 'demo-u',
    role: 'user',
    content: '我刚在 E-MALL 买的机械键盘发货了吗？帮我看看订单号和金额。',
    createdAt: '2026-12-03T09:41:03'
  },
  assistants: [
    {
      id: 'demo-a',
      role: 'assistant',
      content: '',
      status: 'done',
      elapsedMs: 4200,
      createdAt: '2026-12-03T09:41:03',
      blocks: [
        {
          id: 1,
          kind: 'reasoning',
          at: '09:41:03',
          text: '没有提供订单号，先查当前商城账号的最近订单，根据商品明细找到机械键盘。'
        },
        {
          id: 2,
          kind: 'tool',
          at: '09:41:04',
          name: 'emall_query_order',
          displayName: 'E-MALL 商城订单查询',
          status: 'done',
          batchId: 'demo-0',
          callIndex: 0,
          durationMs: 1200,
          result:
            `订单 ${DEMO_ORDER_SN} | 已发货（待收货） | 金额 ¥499.00 | 下单 2026-12-02 19:30:00\n- RGB 机械键盘 青轴 ×1 | 单价 ¥499.00`
        },
        {
          id: 3,
          kind: 'reasoning',
          at: '09:41:05',
          text: '找到机械键盘订单了，用订单号确认发货状态。'
        },
        {
          id: 4,
          kind: 'tool',
          at: '09:41:06',
          name: 'emall_query_logistics',
          displayName: 'E-MALL 商城发货状态',
          status: 'done',
          batchId: 'demo-1',
          callIndex: 0,
          durationMs: 900,
          result:
            `订单 ${DEMO_ORDER_SN} 当前状态：已发货（待收货）。商城目前未提供运单号、承运商或实时物流轨迹。`
        },
        {
          id: 5,
          kind: 'answer',
          at: '09:41:07',
          text: `你买的 **RGB 机械键盘 青轴** 已发货，目前待收货。\n\n- **订单号** ${DEMO_ORDER_SN}\n- **订单金额** ¥499.00\n\n商城暂未提供运单号和实时物流轨迹。`
        }
      ]
    }
  ]
}
type SampleState =
  | {
      status: 'loading'
    }
  | {
      status: 'ready'
      items: string[]
    }
  | {
      status: 'error'
    }

/** 取过一次就记在模块里：换会话回到待机页不该重新洗牌 */
let cachedQuestions: string[] | null = null
function useSampleQuestions() {
  const state = shallowRef<SampleState>(
    cachedQuestions
      ? {
          status: 'ready',
          items: cachedQuestions
        }
      : {
          status: 'loading'
        }
  )
  const setState = refSetter(state)
  const aliveRef = shallowRef(true)
  const load = () => {
    setState({
      status: 'loading'
    })
    listSampleQuestions(SAMPLE_LIMIT)
      .then((rows) => {
        const items = (rows ?? [])
          .map((row) => row.question?.trim())
          .filter((question): question is string => Boolean(question))
        cachedQuestions = items
        if (aliveRef.value)
          setState({
            status: 'ready',
            items
          })
      })
      .catch(() => {
        if (aliveRef.value)
          setState({
            status: 'error'
          })
      })
  }
  mountEffect(() => {
    aliveRef.value = true
    if (!cachedQuestions) load()
    return () => {
      aliveRef.value = false
    }
  })
  return {
    state,
    reload: load
  }
}

/** 示例问题：来自后台配置 点一条只填进输入框 发不发由用户决定 */
const AgentSampleQuestions = defineComponent(
  (componentProps: any) => {
    const setDraft = computed(() => ((store) => store.setDraft)(useAgentChatStore()))
    const isAdmin = computed(() => ((store) => store.user?.role === 'admin')(useAuthStore()))
    const { state, reload } = useSampleQuestions()

    // 加载中不占位也不放骨架屏：请求就在同一屏内 闪一下比空框好
    return () => {
      if (state.value.status === 'loading') {
        return null
      }
      const configured = state.value.status === 'ready' ? state.value.items : []
      const questions = isAdmin.value ? configured
        : [...new Set(['帮我买商品', '取消待付款订单', ...configured])].slice(0, SAMPLE_LIMIT)
      const isBlank = questions.length === 0
      return createVNode(
        'section',
        {
          class: 'agent-empty-try'
        },
        [
          createVNode(
            'span',
            {
              class: 'agent-empty-try-label'
            },
            [createTextVNode('试试这些')]
          ),
          isBlank
            ? createVNode(
                'div',
                {
                  class: 'agent-empty-blank'
                },
                [
                  state.value.status === 'error'
                    ? createVNode('p', null, [
                        createTextVNode('示例问题没取到，不影响提问——直接在下面写下你想问的就行。')
                      ])
                    : createVNode('p', null, [
                        createTextVNode('管理控制台还没有配置示例问题，直接在下面输入框写下你想问的就行'),
                        isAdmin.value
                          ? createVNode(Fragment, null, [
                              createTextVNode('；也可以'),
                              createVNode(
                                'a',
                                {
                                  class: 'agent-empty-blank-link',
                                  href: '/admin/sample-questions',
                                  target: '_blank',
                                  rel: 'noreferrer'
                                },
                                [createTextVNode('去后台添加几条')]
                              )
                            ])
                          : null,
                        createTextVNode('。')
                      ]),
                  state.value.status === 'error'
                    ? createVNode(
                        'button',
                        {
                          type: 'button',
                          class: 'agent-empty-blank-btn',
                          onClick: reload
                        },
                        [createTextVNode('重试')]
                      )
                    : null
                ]
              )
            : createVNode(
                'div',
                {
                  class: 'agent-empty-chips'
                },
                [
                  questions.map((question) =>
                    createVNode(
                      'button',
                      {
                        key: question,
                        type: 'button',
                        class: 'agent-empty-chip',
                        title: '点击填入输入框',
                        onClick: () => setDraft.value(question)
                      },
                      [createVNode('span', null, [question])]
                    )
                  )
                ]
              )
        ]
      )
    }
  },
  {
    name: 'AgentSampleQuestions',
    inheritAttrs: false,
    props: []
  }
)
/**
 * 待机空态：一张卡讲清"你的话会怎样被打出来" 再给一行能点的问句
 * 演示 + 图注带 + 问句行收进同一张卡整块居中 留白封顶不摊成两块死区 排布见 globals.css
 */
</script>

<template>
  <div class="agent-stream-empty">
    <div class="agent-empty-wrap">
      <div class="agent-empty-card">
        <figure class="agent-empty-figure">
          <div class="agent-empty-demo" aria-hidden="true">
            <AgentTurnItem :turn="DEMO_TURN" note="模拟示例" />
          </div>
          <figcaption class="agent-empty-cap">
            <span v-for="[glyph, name, desc] in STEPS" :key="glyph" class="agent-empty-step">
              <span class="agent-empty-step-head">
                <span class="agent-empty-step-glyph" :data-answer="glyph === '▮' ? 'true' : undefined">{{
                  glyph
                }}</span>
                {{ name }}
              </span>
              <span class="agent-empty-step-desc">{{ desc }}</span>
            </span>
          </figcaption>
        </figure>
        <AgentSampleQuestions />
      </div>
    </div>
  </div>
</template>
