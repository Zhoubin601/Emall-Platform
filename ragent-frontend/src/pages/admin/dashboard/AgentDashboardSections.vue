<script lang="ts">
import { createVNode, Fragment, createTextVNode, defineComponent, computed, shallowRef } from "vue";
import { refSetter } from "@/composables/component";
import { Info } from "lucide-vue-next";
import { DetailButton } from "./DashboardCard.vue";
import { VIZ_COLORS } from "./vizTokens";
import { cn } from "@/lib/utils";
import type { AgentDashboardPerformance } from "@/services/dashboardService";
import {
  ConfirmDetailDialog,
  HealthDetailDialog,
  MemoryDetailDialog,
  ToolDetailDialog
} from "./AgentDetailDialogs.vue";
import {
  Card,
  Empty,
  LegendDot,
  Meter,
  Ring,
  Stat,
  compact,
  number,
  percent,
  percentStat,
  ratio,
  successRateClass
} from "./DashboardPrimitives.vue";

/** 首页只列调用最多的这几个工具，其余进残余说明，卡片高度不随工具数量增长。 */
const TOOL_ROW_LIMIT = 4;

/** 四张卡都要把首页的时间范围带进各自的弹框，两处必须是同一批数。 */
type CardProps = {
  data: AgentDashboardPerformance;
  windowLabel: string;
  className?: string;
};

/**
 * 回复状态的段序 正常 → 待确认 → 中断 → 其他 既是语义序也是配色需要：
 * 相邻两段必须能分开，同时颜色本身要读得出「越往后越该看一眼」。
 */
const replyStates = (replies: AgentDashboardPerformance["replies"]) => [
  {
    label: "正常回复",
    value: replies.normal,
    color: VIZ_COLORS.good
  },
  {
    label: "待确认",
    value: replies.awaitingConfirm,
    color: VIZ_COLORS.warning
  },
  {
    label: "中断",
    value: replies.interrupted,
    color: VIZ_COLORS.critical
  },
  ...(replies.unknown > 0
    ? [
        {
          label: "其他状态",
          value: replies.unknown,
          color: VIZ_COLORS.neutral
        }
      ]
    : [])
];

/** Agent 运行健康：三列状态数字 + 覆盖率 + 状态分布条，右上开详情。 */
export const AgentRunHealth = defineComponent(
  (componentProps: CardProps) => {
    const open = shallowRef(false),
      setOpen = refSetter(open);
    const _derived = computed(() => componentProps.data);
    return () => {
      if (_derived.value.replies.total === 0) {
        return createVNode(
          Card,
          {
            className: cn("agent-dashboard-sections-card", componentProps.className),
            title: "Agent 运行健康"
          },
          {
            default: () => [
              createVNode(Empty, null, {
                default: () => ["暂无助手回复记录，产生回复后这里显示状态构成。"]
              })
            ]
          }
        );
      }
      const states = computed(() => replyStates(_derived.value.replies));
      const coverage = computed(() =>
        ratio(_derived.value.replies.withBlocks, _derived.value.replies.total)
      );
      /*
       * 顶部固定三列：把「其他状态」也摆上来会让这排随数据在三列与四列之间跳，
       * 它的量本来就小，交给下面那条分布条的图例带出计数就够了
       */
      const primary = computed(() => states.value.slice(0, 3));
      const extras = computed(() => states.value.slice(3));
      return createVNode(Fragment, null, [
        createVNode(
          Card,
          {
            className: cn("agent-dashboard-sections-card", componentProps.className),
            title: "Agent 运行健康",
            action: createVNode(
              DetailButton,
              {
                onClick: () => setOpen(true)
              },
              null
            ),
            hint: createVNode(Fragment, null, [
              createTextVNode(
                "统计窗口内助手回复的完结状态，不等同于任务成功率。中断包含主动停止与执行异常。未覆盖的"
              ),
              " ",
              number(_derived.value.replies.total - _derived.value.replies.withBlocks),
              createTextVNode(" 条缺少执行轨迹，未纳入统计。")
            ])
          },
          {
            default: () => [
              createVNode(
                "div",
                {
                  class: "agent-dashboard-sections-stack"
                },
                [
                  createVNode(
                    "div",
                    {
                      class: "agent-dashboard-sections-grid"
                    },
                    [
                      primary.value.map((state) =>
                        createVNode(
                          "div",
                          {
                            key: state.label,
                            class: "agent-dashboard-sections-section"
                          },
                          [
                            createVNode(
                              "p",
                              {
                                class: "agent-dashboard-sections-text"
                              },
                              [
                                createVNode(
                                  "span",
                                  {
                                    class: "agent-dashboard-sections-marker",
                                    style: {
                                      backgroundColor: state.color
                                    },
                                    "aria-hidden": "true"
                                  },
                                  null
                                ),
                                createVNode(
                                  "span",
                                  {
                                    class: "agent-dashboard-sections-marker-2"
                                  },
                                  [state.label]
                                )
                              ]
                            ),
                            createVNode(
                              "p",
                              {
                                class:
                                  "agent-dashboard-sections-text-2"
                              },
                              [number(state.value)]
                            ),
                            createVNode(
                              "p",
                              {
                                class: "agent-dashboard-sections-text-3"
                              },
                              [percent(ratio(state.value, _derived.value.replies.total))]
                            )
                          ]
                        )
                      )
                    ]
                  ),
                  createVNode("div", null, [
                    createVNode(
                      "div",
                      {
                        class: "agent-dashboard-sections-row"
                      },
                      [
                        createVNode(
                          "span",
                          {
                            class: "agent-dashboard-sections-label"
                          },
                          [createTextVNode("轨迹覆盖率")]
                        ),
                        createVNode(
                          "span",
                          {
                            class: "agent-dashboard-sections-label-2"
                          },
                          [percent(coverage.value)]
                        )
                      ]
                    ),
                    createVNode(
                      "div",
                      {
                        class: "agent-dashboard-sections-section-2"
                      },
                      [
                        createVNode(
                          Meter,
                          {
                            value: coverage.value
                          },
                          null
                        )
                      ]
                    )
                  ]),
                  createVNode("div", null, [
                    createVNode(
                      "p",
                      {
                        class: "agent-dashboard-sections-text-4"
                      },
                      [createTextVNode("回复状态分布")]
                    ),
                    createVNode(
                      "div",
                      {
                        class: "agent-dashboard-sections-row-2",
                        "aria-hidden": "true"
                      },
                      [
                        states.value
                          .filter((state) => state.value > 0)
                          .map((state) =>
                            createVNode(
                              "div",
                              {
                                key: state.label,
                                style: {
                                  flex: `${state.value} 0 0`,
                                  minWidth: 3,
                                  backgroundColor: state.color
                                }
                              },
                              null
                            )
                          )
                      ]
                    ),
                    extras.value.length > 0 &&
                      createVNode(
                        "div",
                        {
                          class: "agent-dashboard-sections-row-3"
                        },
                        [
                          extras.value.map((state) =>
                            createVNode(
                              LegendDot,
                              {
                                key: state.label,
                                color: state.color,
                                label: state.label,
                                value: number(state.value)
                              },
                              null
                            )
                          )
                        ]
                      )
                  ]),
                  createVNode(
                    "p",
                    {
                      class: "agent-dashboard-sections-text-5"
                    },
                    [
                      createVNode(
                        Info,
                        {
                          class: "agent-dashboard-sections-info",
                          "aria-hidden": "true"
                        },
                        null
                      ),
                      createTextVNode("正常回复不代表任务最终成功")
                    ]
                  )
                ]
              )
            ]
          }
        ),
        createVNode(
          HealthDetailDialog,
          {
            open: open.value,
            onOpenChange: setOpen,
            data: componentProps.data,
            windowLabel: componentProps.windowLabel
          },
          null
        )
      ]);
    };
  },
  {
    name: "AgentRunHealth",
    inheritAttrs: false,
    props: ["data", "windowLabel", "className"]
  }
);

/** 工具调用分析：一排六个读数给总体，表格给前六个工具，完整明细走弹框。 */
export const AgentToolAnalysis = defineComponent(
  (componentProps: CardProps) => {
    const open = shallowRef(false),
      setOpen = refSetter(open);
    const _derived2 = computed(() => componentProps.data);
    const shown = computed(() => _derived2.value.tools.topTools.slice(0, TOOL_ROW_LIMIT));
    const shownCalls = computed(() => shown.value.reduce((sum, tool) => sum + tool.count, 0));
    const otherCalls = computed(() => Math.max(0, _derived2.value.tools.total - shownCalls.value));
    const missing = computed(
      () => _derived2.value.replies.total - _derived2.value.replies.withBlocks
    );
    /*
     * 这两个是比例不是计数，跟前四个读数不同量纲。并成一列各配一条细条，
     * 既凑齐这一排六个指标，又不让两个百分比顶着 20px 字号和「684 次」抢首读
     */
    const shapeRatios = computed(() => [
      {
        label: "直接回答占比",
        value: ratio(_derived2.value.replies.directReplies, _derived2.value.replies.withBlocks),
        color: VIZ_COLORS.reference
      },
      {
        label: "多工具回复占比",
        value: ratio(_derived2.value.replies.multiToolReplies, _derived2.value.replies.withBlocks),
        color: VIZ_COLORS.accent
      }
    ]);
    return () => {
      return createVNode(Fragment, null, [
        createVNode(
          Card,
          {
            className: cn("dashboard-tool-card agent-dashboard-sections-card-2", componentProps.className),
            title: "工具调用分析",
            action: createVNode(
              DetailButton,
              {
                onClick: () => setOpen(true)
              },
              null
            ),
            hint: createVNode(Fragment, null, [
              missing.value > 0
                ? `有 ${number(missing.value)} 条回复缺少轨迹，未纳入统计。`
                : "仅统计有轨迹的回复。",
              createTextVNode("首页展示前 "),
              TOOL_ROW_LIMIT,
              createTextVNode(
                " 个工具，其余计入总数。成功率分母为全部调用，含中断等状态。占比分母为有轨迹的回复（"
              ),
              number(_derived2.value.replies.withBlocks),
              createTextVNode(" 条）。")
            ])
          },
          {
            default: () => [
              createVNode(
                "div",
                {
                  class: "dashboard-tool-metrics agent-dashboard-sections-grid-2"
                },
                [
                  createVNode(
                    Stat,
                    {
                      label: "工具调用总数",
                      value:
                        _derived2.value.replies.withBlocks > 0
                          ? number(_derived2.value.tools.total)
                          : null,
                      unit: "次"
                    },
                    null
                  ),
                  createVNode(
                    Stat,
                    {
                      label: "每条回复平均调用",
                      value: _derived2.value.tools.callsPerRecordedReply?.toFixed(2) ?? null,
                      unit: "次"
                    },
                    null
                  ),
                  createVNode(
                    Stat,
                    {
                      label: "知识检索",
                      value:
                        _derived2.value.replies.withBlocks > 0
                          ? number(_derived2.value.tools.knowledgeSearchCalls)
                          : null,
                      unit: "次"
                    },
                    null
                  ),
                  createVNode(
                    Stat,
                    {
                      label: "工具调用成功率",
                      value: percentStat(
                        ratio(_derived2.value.tools.done, _derived2.value.tools.total)
                      )
                    },
                    null
                  ),
                  createVNode(
                    "div",
                    {
                      class: "dashboard-tool-shape agent-dashboard-sections-grid-3"
                    },
                    [
                      shapeRatios.value.map((item) =>
                        createVNode(
                          "div",
                          {
                            key: item.label,
                            class: "agent-dashboard-sections-section"
                          },
                          [
                            createVNode(
                              "div",
                              {
                                class: "agent-dashboard-sections-row-4"
                              },
                              [
                                createVNode(
                                  "span",
                                  {
                                    class: "agent-dashboard-sections-label-3"
                                  },
                                  [item.label]
                                ),
                                createVNode(
                                  "span",
                                  {
                                    class:
                                      "agent-dashboard-sections-label-4"
                                  },
                                  [percent(item.value)]
                                )
                              ]
                            ),
                            createVNode(
                              Meter,
                              {
                                className: "agent-dashboard-sections-meter",
                                value: item.value,
                                color: item.color
                              },
                              null
                            )
                          ]
                        )
                      )
                    ]
                  )
                ]
              ),
              _derived2.value.tools.total === 0
                ? createVNode(Empty, null, {
                    default: () => [
                      _derived2.value.replies.withBlocks === 0
                        ? "暂无可统计的工具轨迹。"
                        : "有轨迹的回复中没有工具调用，直接回答也可能是正常行为。"
                    ]
                  })
                : createVNode(
                    "div",
                    {
                      class: "dashboard-tool-table agent-dashboard-sections-content"
                    },
                    [
                      createVNode(
                        "table",
                        {
                          class: "agent-dashboard-sections-table"
                        },
                        [
                          createVNode("thead", null, [
                            createVNode(
                              "tr",
                              {
                                class:
                                  "agent-dashboard-sections-tr"
                              },
                              [
                                createVNode(
                                  "th",
                                  {
                                    scope: "col",
                                    class: "agent-dashboard-sections-th"
                                  },
                                  [createTextVNode("工具名称")]
                                ),
                                createVNode(
                                  "th",
                                  {
                                    scope: "col",
                                    class: "agent-dashboard-sections-th-2"
                                  },
                                  [createTextVNode("调用次数")]
                                ),
                                createVNode(
                                  "th",
                                  {
                                    scope: "col",
                                    class: "agent-dashboard-sections-th-3"
                                  },
                                  [
                                    createVNode(
                                      "span",
                                      {
                                        class: "agent-dashboard-sections-label-5"
                                      },
                                      [createTextVNode("占比")]
                                    )
                                  ]
                                ),
                                createVNode(
                                  "th",
                                  {
                                    scope: "col",
                                    class: "agent-dashboard-sections-th-2"
                                  },
                                  [createTextVNode("失败数")]
                                ),
                                createVNode(
                                  "th",
                                  {
                                    scope: "col",
                                    class: "agent-dashboard-sections-th-4"
                                  },
                                  [createTextVNode("成功率")]
                                )
                              ]
                            )
                          ]),
                          createVNode(
                            "tbody",
                            {
                              class: "agent-dashboard-sections-tbody"
                            },
                            [
                              shown.value.map((tool) =>
                                createVNode(
                                  "tr",
                                  {
                                    key: tool.name,
                                    class: "agent-dashboard-sections-tr-2"
                                  },
                                  [
                                    createVNode(
                                      "td",
                                      {
                                        class: "agent-dashboard-sections-td",
                                        title: tool.name
                                      },
                                      [tool.displayName]
                                    ),
                                    createVNode(
                                      "td",
                                      {
                                        class: "agent-dashboard-sections-td-2"
                                      },
                                      [number(tool.count)]
                                    ),
                                    createVNode(
                                      "td",
                                      {
                                        class: "agent-dashboard-sections-td-3"
                                      },
                                      [
                                        createVNode(
                                          "div",
                                          {
                                            class: "agent-dashboard-sections-row-5"
                                          },
                                          [
                                            createVNode(
                                              "span",
                                              {
                                                class:
                                                  "agent-dashboard-sections-label-6"
                                              },
                                              [
                                                percent(
                                                  ratio(tool.count, _derived2.value.tools.total)
                                                )
                                              ]
                                            ),
                                            createVNode(
                                              Meter,
                                              {
                                                className: "agent-dashboard-sections-meter-2",
                                                value: ratio(
                                                  tool.count,
                                                  _derived2.value.tools.total
                                                )
                                              },
                                              null
                                            )
                                          ]
                                        )
                                      ]
                                    ),
                                    createVNode(
                                      "td",
                                      {
                                        class: "agent-dashboard-sections-td-4",
                                        style: {
                                          color:
                                            tool.failed > 0
                                              ? VIZ_COLORS.critical
                                              : VIZ_COLORS.neutral
                                        }
                                      },
                                      [number(tool.failed)]
                                    ),
                                    createVNode(
                                      "td",
                                      {
                                        class: cn(
                                          "agent-dashboard-sections-td-5",
                                          successRateClass(tool.successRate)
                                        )
                                      },
                                      [percent(tool.successRate)]
                                    )
                                  ]
                                )
                              )
                            ]
                          )
                        ]
                      ),
                      otherCalls.value > 0 &&
                        createVNode(
                          "p",
                          {
                            class: "agent-dashboard-sections-text-6"
                          },
                          [
                            createTextVNode("另有 "),
                            number(otherCalls.value),
                            createTextVNode(" 次调用（占 "),
                            percent(ratio(otherCalls.value, _derived2.value.tools.total)),
                            createTextVNode("）来自未进前"),
                            " ",
                            TOOL_ROW_LIMIT,
                            createTextVNode(" 名的工具。")
                          ]
                        )
                    ]
                  )
            ]
          }
        ),
        createVNode(
          ToolDetailDialog,
          {
            open: open.value,
            onOpenChange: setOpen,
            data: componentProps.data,
            windowLabel: componentProps.windowLabel
          },
          null
        )
      ]);
    };
  },
  {
    name: "AgentToolAnalysis",
    inheritAttrs: false,
    props: ["data", "windowLabel", "className"]
  }
);

/** 人工确认：总量与批准率打头，四个状态按点色区分，完整口径走弹框。 */
export const AgentConfirmations = defineComponent(
  (componentProps: CardProps) => {
    const open = shallowRef(false),
      setOpen = refSetter(open);
    const _derived3 = computed(() => componentProps.data);
    return () => {
      if (_derived3.value.confirmations.total === 0) {
        return createVNode(
          Card,
          {
            className: cn("agent-dashboard-sections-card-3", componentProps.className),
            title: "人工确认"
          },
          {
            default: () => [
              createVNode(Empty, null, {
                default: () => [
                  _derived3.value.replies.withBlocks === 0
                    ? "暂无可统计的确认轨迹。"
                    : "当前统计范围内没有确认卡片。"
                ]
              })
            ]
          }
        );
      }

      /*
       * 只给状态点上色、数字与文字一律留深色：这四格是同一个总量的四个去向，
       * 真正要区分的是「哪一格」而不是「哪一格更重要」。数字也跟着染色的话，
       * 一眼扫过去会读成红的那格出了问题，而「已拒绝 7」本身可能正是该有的结果
       */
      const states = computed(() => [
        {
          label: "已批准",
          value: _derived3.value.confirmations.approved,
          color: VIZ_COLORS.good
        },
        {
          label: "待确认",
          value: _derived3.value.confirmations.pending,
          color: VIZ_COLORS.warning
        },
        {
          label: "已拒绝",
          value: _derived3.value.confirmations.denied,
          color: VIZ_COLORS.critical
        },
        {
          label: "已过期",
          value: _derived3.value.confirmations.expired,
          color: VIZ_COLORS.neutral
        },
        ...(_derived3.value.confirmations.other > 0
          ? [
              {
                label: "其他状态",
                value: _derived3.value.confirmations.other,
                color: VIZ_COLORS.neutral
              }
            ]
          : [])
      ]);
      return createVNode(Fragment, null, [
        createVNode(
          Card,
          {
            className: cn("agent-dashboard-sections-card-3", componentProps.className),
            title: "人工确认",
            action: createVNode(
              DetailButton,
              {
                onClick: () => setOpen(true)
              },
              null
            ),
            hint: createVNode(Fragment, null, [
              createTextVNode(
                "按卡计数。批准率仅含已批准与已拒绝的卡片，待确认与已过期不计入分母。"
              ),
              _derived3.value.confirmations.pending > 0 &&
                `当前窗口有 ${number(_derived3.value.confirmations.pending)} 张待处理。`,
              _derived3.value.confirmations.topTools.length > 0 &&
                "详情中按调用计数，与此处按卡计数口径不同。"
            ])
          },
          {
            default: () => [
              createVNode(
                "div",
                {
                  class: "agent-dashboard-sections-stack-2"
                },
                [
                  createVNode(
                    "div",
                    {
                      class: "agent-dashboard-sections-row-6"
                    },
                    [
                      createVNode(
                        Stat,
                        {
                          className: "agent-dashboard-sections-stat",
                          label: "确认卡",
                          value: number(_derived3.value.confirmations.total),
                          unit: "张"
                        },
                        null
                      ),
                      createVNode(
                        Ring,
                        {
                          value: _derived3.value.confirmations.approvalRate,
                          label: "批准率"
                        },
                        null
                      )
                    ]
                  ),
                  createVNode(
                    "div",
                    {
                      class: "agent-dashboard-sections-grid-4"
                    },
                    [
                      states.value.map((state) =>
                        /*
        标签与数字贴着排，不用两端对齐：格子有近 200px 宽而「已批准」和「34」加起来不到 80px，
        推到两端会在中间留一段空白，读者得横跨这段空白才能把数字认回它的标签。
        标签宽度定死，四格的数字仍然各自成列对得齐
      */
                        createVNode(
                          "div",
                          {
                            key: state.label,
                            class: "agent-dashboard-sections-row-7"
                          },
                          [
                            createVNode(
                              "span",
                              {
                                class:
                                  "agent-dashboard-sections-label-7"
                              },
                              [
                                createVNode(
                                  "span",
                                  {
                                    class: "agent-dashboard-sections-marker",
                                    style: {
                                      backgroundColor: state.color
                                    },
                                    "aria-hidden": "true"
                                  },
                                  null
                                ),
                                createVNode(
                                  "span",
                                  {
                                    class: "agent-dashboard-sections-marker-2"
                                  },
                                  [state.label]
                                )
                              ]
                            ),
                            createVNode(
                              "span",
                              {
                                class: "agent-dashboard-sections-label-2"
                              },
                              [number(state.value)]
                            )
                          ]
                        )
                      )
                    ]
                  )
                ]
              )
            ]
          }
        ),
        createVNode(
          ConfirmDetailDialog,
          {
            open: open.value,
            onOpenChange: setOpen,
            data: componentProps.data,
            windowLabel: componentProps.windowLabel
          },
          null
        )
      ]);
    };
  },
  {
    name: "AgentConfirmations",
    inheritAttrs: false,
    props: ["data", "windowLabel", "className"]
  }
);

/** 记忆与上下文：三个读数 + 记忆增减 + 压缩前后对比条，完整口径走弹框。 */
export const AgentMemoryContext = defineComponent(
  (componentProps: CardProps) => {
    const open = shallowRef(false),
      setOpen = refSetter(open);
    const _derived4 = computed(() => componentProps.data);
    const before = computed(() => _derived4.value.memory.contextCharsBefore);
    const after = computed(() => _derived4.value.memory.contextCharsAfter);
    // 净增长是上面两个数的差，不是另测的量：写出来只是省掉读者自己减一次
    const net = computed(
      () => _derived4.value.memory.addedMemories - _derived4.value.memory.invalidatedMemories
    );
    /*
     * 求平均只能用 compactionsWithChars 当分母：字符数那几列只有这批事件记了，
     * 拿 compactions 会把没记字符数的那几次也摊进去，把平均值摊小
     */
    const sampled = computed(() => _derived4.value.memory.compactionsWithChars);
    return () => {
      return createVNode(Fragment, null, [
        createVNode(
          Card,
          {
            className: cn("agent-dashboard-sections-card-3", componentProps.className),
            title: "记忆与上下文",
            action: createVNode(
              DetailButton,
              {
                onClick: () => setOpen(true)
              },
              null
            ),
            hint: createVNode(Fragment, null, [
              createTextVNode(
                "缩减比例按字符数计算，不等于 Token 节省率。字符统计仅覆盖记录了前后值的"
              ),
              " ",
              number(sampled.value),
              createTextVNode(" 次压缩。长期记忆存量截至统计时刻，净增长 = 新增 − 失效。")
            ])
          },
          {
            default: () => [
              createVNode(
                "div",
                {
                  class: "agent-dashboard-sections-stack-2"
                },
                [
                  createVNode("div", null, [
                    createVNode(
                      "div",
                      {
                        class: "agent-dashboard-sections-grid"
                      },
                      [
                        createVNode(
                          Stat,
                          {
                            label: "上下文压缩",
                            value: number(_derived4.value.memory.compactions),
                            unit: "次"
                          },
                          null
                        ),
                        createVNode(
                          Stat,
                          {
                            label: "上下文缩减",
                            value: percentStat(_derived4.value.memory.contextReductionPct)
                          },
                          null
                        ),
                        createVNode(
                          Stat,
                          {
                            label: "有效长期记忆",
                            value: number(_derived4.value.memory.activeMemories),
                            unit: "条"
                          },
                          null
                        )
                      ]
                    ),
                    createVNode(
                      "p",
                      {
                        class: "agent-dashboard-sections-text-7"
                      },
                      [
                        createTextVNode("新增 "),
                        number(_derived4.value.memory.addedMemories),
                        createTextVNode(" · 失效 "),
                        number(_derived4.value.memory.invalidatedMemories),
                        createTextVNode(" · 净增长"),
                        " ",
                        net.value > 0 ? "+" : "",
                        number(net.value)
                      ]
                    )
                  ]),
                  before.value > 0 // 「压缩前」定为满槽，「压缩后」按同一分母收缩：两条条长之比就是缩减比例
                    ? createVNode("div", null, [
                        createVNode(
                          "div",
                          {
                            class: "agent-dashboard-sections-row-8"
                          },
                          [
                            createVNode(
                              "div",
                              {
                                class: "agent-dashboard-sections-stack-3"
                              },
                              [
                                [
                                  {
                                    label: "压缩前",
                                    value: before.value,
                                    width: 100,
                                    color: VIZ_COLORS.reference
                                  },
                                  {
                                    label: "压缩后",
                                    value: after.value,
                                    width: (after.value / before.value) * 100,
                                    color: VIZ_COLORS.accent
                                  }
                                ].map((bar) =>
                                  /* 标签、条、读数并成一行：分成上下两层时两条对比条被读数隔开，量级差反而不好比 */ createVNode(
                                    "div",
                                    {
                                      key: bar.label,
                                      class: "agent-dashboard-sections-row-5"
                                    },
                                    [
                                      createVNode(
                                        "span",
                                        {
                                          class: "agent-dashboard-sections-label-8"
                                        },
                                        [bar.label]
                                      ),
                                      createVNode(
                                        "span",
                                        {
                                          class: "agent-dashboard-sections-marker-3"
                                        },
                                        [
                                          createVNode(
                                            Meter,
                                            {
                                              value: bar.width,
                                              color: bar.color
                                            },
                                            null
                                          )
                                        ]
                                      ),
                                      createVNode(
                                        "span",
                                        {
                                          class:
                                            "agent-dashboard-sections-label-9"
                                        },
                                        [
                                          compact(bar.value),
                                          createVNode(
                                            "span",
                                            {
                                              class: "agent-dashboard-sections-label-10"
                                            },
                                            [createTextVNode("字符")]
                                          )
                                        ]
                                      )
                                    ]
                                  )
                                )
                              ]
                            ),
                            _derived4.value.memory.contextReductionPct !== null &&
                              createVNode(
                                "span",
                                {
                                  class:
                                    "agent-dashboard-sections-label-11"
                                },
                                [
                                  createTextVNode("↓ "),
                                  _derived4.value.memory.contextReductionPct.toFixed(1),
                                  createTextVNode("%")
                                ]
                              )
                          ]
                        )
                      ])
                    : /*
                       * 没有字符数时整块消失会读成"这张卡到这就画完了"，而实际是两种完全不同的情况：
                       * 一次都没压缩，和压过但没记字符数。两句话分开写，不合并成一句含糊的"暂无数据"
                       */
                      createVNode(
                        "p",
                        {
                          class: "agent-dashboard-sections-text-8"
                        },
                        [
                          _derived4.value.memory.compactions === 0
                            ? "本窗口未触发上下文压缩，因此没有压缩前后字符数。"
                            : `本窗口 ${number(_derived4.value.memory.compactions)} 次压缩均未记录压缩前后字符数。`
                        ]
                      )
                ]
              )
            ]
          }
        ),
        createVNode(
          MemoryDetailDialog,
          {
            open: open.value,
            onOpenChange: setOpen,
            data: componentProps.data,
            windowLabel: componentProps.windowLabel
          },
          null
        )
      ]);
    };
  },
  {
    name: "AgentMemoryContext",
    inheritAttrs: false,
    props: ["data", "windowLabel", "className"]
  }
);
export default AgentRunHealth;
</script>

<style scoped>
:where(.agent-dashboard-sections-card):is(.agent-dashboard-sections-card) {
  display: flex;
  min-height: 268px;
  flex-direction: column;
}

:where(.agent-dashboard-sections-stack):is(.agent-dashboard-sections-stack) {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

:global(.agent-dashboard-sections-grid) {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  column-gap: 0.75rem;
}

:global(.agent-dashboard-sections-section) {
  min-width: 0px;
}

:where(.agent-dashboard-sections-text):is(.agent-dashboard-sections-text) {
  display: flex;
  align-items: center;
  gap: 0.375rem;
  font-size: 0.75rem;
  line-height: 1rem;
  --tw-text-opacity: 1;
  color: rgb(102 112 133 / var(--tw-text-opacity, 1));
}

:global(.agent-dashboard-sections-marker) {
  height: 0.375rem;
  width: 0.375rem;
  flex-shrink: 0;
  border-radius: 9999px;
}

:global(.agent-dashboard-sections-marker-2) {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

:where(.agent-dashboard-sections-text-2):is(.agent-dashboard-sections-text-2) {
  margin-top: 0.5rem;
  font-size: 22px;
  font-weight: 600;
  line-height: 1;
  letter-spacing: -0.025em;
  --tw-text-opacity: 1;
  color: rgb(16 24 40 / var(--tw-text-opacity, 1));
}

:where(.agent-dashboard-sections-text-3):is(.agent-dashboard-sections-text-3) {
  margin-top: 0.375rem;
  font-size: 0.75rem;
  --tw-numeric-spacing: tabular-nums;
  font-variant-numeric: var(--tw-ordinal) var(--tw-slashed-zero) var(--tw-numeric-figure) var(--tw-numeric-spacing) var(--tw-numeric-fraction);
  line-height: 1rem;
  --tw-text-opacity: 1;
  color: rgb(152 162 179 / var(--tw-text-opacity, 1));
}

:where(.agent-dashboard-sections-row):is(.agent-dashboard-sections-row) {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.75rem;
}

:where(.agent-dashboard-sections-label):is(.agent-dashboard-sections-label) {
  font-size: 0.75rem;
  line-height: 1rem;
  --tw-text-opacity: 1;
  color: rgb(102 112 133 / var(--tw-text-opacity, 1));
}

:global(.agent-dashboard-sections-label-2) {
  font-size: 0.875rem;
  line-height: 1.25rem;
  font-weight: 600;
  --tw-numeric-spacing: tabular-nums;
  font-variant-numeric: var(--tw-ordinal) var(--tw-slashed-zero) var(--tw-numeric-figure) var(--tw-numeric-spacing) var(--tw-numeric-fraction);
  --tw-text-opacity: 1;
  color: rgb(16 24 40 / var(--tw-text-opacity, 1));
}

:where(.agent-dashboard-sections-section-2):is(.agent-dashboard-sections-section-2) {
  margin-top: 0.5rem;
}

:where(.agent-dashboard-sections-text-4):is(.agent-dashboard-sections-text-4) {
  margin-bottom: 0.5rem;
  font-size: 0.75rem;
  line-height: 1rem;
  --tw-text-opacity: 1;
  color: rgb(102 112 133 / var(--tw-text-opacity, 1));
}

:where(.agent-dashboard-sections-row-2):is(.agent-dashboard-sections-row-2) {
  display: flex;
  height: 0.5rem;
  gap: 0.125rem;
  overflow: hidden;
  border-radius: 9999px;
  --tw-bg-opacity: 1;
  background-color: rgb(241 243 247 / var(--tw-bg-opacity, 1));
}

:where(.agent-dashboard-sections-row-3):is(.agent-dashboard-sections-row-3) {
  margin-top: 0.625rem;
  display: flex;
  flex-wrap: wrap;
  column-gap: 1rem;
  row-gap: 0.375rem;
}

:where(.agent-dashboard-sections-text-5):is(.agent-dashboard-sections-text-5) {
  display: flex;
  align-items: flex-start;
  gap: 0.375rem;
  font-size: 0.75rem;
  line-height: 18px;
  --tw-text-opacity: 1;
  color: rgb(102 112 133 / var(--tw-text-opacity, 1));
}

:where(.agent-dashboard-sections-info):is(.agent-dashboard-sections-info) {
  margin-top: 1px;
  height: 0.875rem;
  width: 0.875rem;
  flex-shrink: 0;
  --tw-text-opacity: 1;
  color: rgb(152 162 179 / var(--tw-text-opacity, 1));
}

:global(.agent-dashboard-sections-card-2) {
  display: flex;
  flex-direction: column;
}

:global(.agent-dashboard-sections-grid-2) {
  margin-bottom: 1rem;
  display: grid;
}

:global(.agent-dashboard-sections-grid-3) {
  display: grid;
  min-width: 0px;
  column-gap: 1rem;
  row-gap: 0.5rem;
}

:global(.agent-dashboard-sections-row-4) {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.5rem;
}

:global(.agent-dashboard-sections-label-3) {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 0.75rem;
  line-height: 1rem;
  --tw-text-opacity: 1;
  color: rgb(102 112 133 / var(--tw-text-opacity, 1));
}

:global(.agent-dashboard-sections-label-4) {
  flex-shrink: 0;
  font-size: 0.75rem;
  line-height: 1rem;
  font-weight: 600;
  --tw-numeric-spacing: tabular-nums;
  font-variant-numeric: var(--tw-ordinal) var(--tw-slashed-zero) var(--tw-numeric-figure) var(--tw-numeric-spacing) var(--tw-numeric-fraction);
  --tw-text-opacity: 1;
  color: rgb(16 24 40 / var(--tw-text-opacity, 1));
}

:global(.agent-dashboard-sections-meter) {
  margin-top: 0.375rem;
  height: 0.25rem;
}

:global(.agent-dashboard-sections-content) {
  overflow-x: auto;
}

:global(.agent-dashboard-sections-table) {
  width: 100%;
  min-width: 520px;
  table-layout: fixed;
  border-collapse: collapse;
  font-size: 0.75rem;
  line-height: 1rem;
}

:global(.agent-dashboard-sections-tr) {
  height: 2rem;
  text-align: left;
  vertical-align: middle;
  --tw-text-opacity: 1;
  color: rgb(152 162 179 / var(--tw-text-opacity, 1));
}

:global(.agent-dashboard-sections-tr>th) {
  border-bottom-width: 1px;
  --tw-border-opacity: 1;
  border-color: rgb(238 240 243 / var(--tw-border-opacity, 1));
  font-weight: 500;
}

:global(.agent-dashboard-sections-th) {
  width: 25%;
  padding-right: 0.75rem;
}

:global(.agent-dashboard-sections-th-2) {
  width: 14%;
  padding-right: 0.75rem;
  text-align: right;
}

:global(.agent-dashboard-sections-th-3) {
  width: 32%;
  padding-right: 1rem;
}

:global(.agent-dashboard-sections-label-5) {
  display: block;
  width: 2.75rem;
  text-align: right;
}

:global(.agent-dashboard-sections-th-4) {
  width: 15%;
  text-align: right;
}

:global(.agent-dashboard-sections-tbody > :not([hidden]) ~ :not([hidden])) {
  --tw-divide-y-reverse: 0;
  border-top-width: calc(1px * calc(1 - var(--tw-divide-y-reverse)));
  border-bottom-width: calc(1px * var(--tw-divide-y-reverse));
  --tw-divide-opacity: 1;
  border-color: rgb(244 245 248 / var(--tw-divide-opacity, 1));
}

:global(.agent-dashboard-sections-tr-2) {
  height: 43px;
  vertical-align: middle;
}

:global(.agent-dashboard-sections-td) {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  padding-right: 0.75rem;
  font-weight: 500;
  --tw-text-opacity: 1;
  color: rgb(16 24 40 / var(--tw-text-opacity, 1));
}

:global(.agent-dashboard-sections-td-2) {
  padding-right: 0.75rem;
  text-align: right;
  --tw-numeric-spacing: tabular-nums;
  font-variant-numeric: var(--tw-ordinal) var(--tw-slashed-zero) var(--tw-numeric-figure) var(--tw-numeric-spacing) var(--tw-numeric-fraction);
  --tw-text-opacity: 1;
  color: rgb(16 24 40 / var(--tw-text-opacity, 1));
}

:global(.agent-dashboard-sections-td-3) {
  padding-right: 1rem;
}

:global(.agent-dashboard-sections-row-5) {
  display: flex;
  align-items: center;
  gap: 0.625rem;
}

:global(.agent-dashboard-sections-label-6) {
  width: 2.75rem;
  flex-shrink: 0;
  text-align: right;
  --tw-numeric-spacing: tabular-nums;
  font-variant-numeric: var(--tw-ordinal) var(--tw-slashed-zero) var(--tw-numeric-figure) var(--tw-numeric-spacing) var(--tw-numeric-fraction);
  --tw-text-opacity: 1;
  color: rgb(102 112 133 / var(--tw-text-opacity, 1));
}

:global(.agent-dashboard-sections-meter-2) {
  min-width: 24px;
  flex: 1 1 0%;
}

:global(.agent-dashboard-sections-td-4) {
  padding-right: 0.75rem;
  text-align: right;
  --tw-numeric-spacing: tabular-nums;
  font-variant-numeric: var(--tw-ordinal) var(--tw-slashed-zero) var(--tw-numeric-figure) var(--tw-numeric-spacing) var(--tw-numeric-fraction);
}

:global(.agent-dashboard-sections-td-5) {
  text-align: right;
  font-weight: 500;
  --tw-numeric-spacing: tabular-nums;
  font-variant-numeric: var(--tw-ordinal) var(--tw-slashed-zero) var(--tw-numeric-figure) var(--tw-numeric-spacing) var(--tw-numeric-fraction);
}

:global(.agent-dashboard-sections-text-6) {
  margin-top: 0.625rem;
  font-size: 0.75rem;
  line-height: 1rem;
  --tw-text-opacity: 1;
  color: rgb(152 162 179 / var(--tw-text-opacity, 1));
}

:global(.agent-dashboard-sections-card-3) {
  display: flex;
  flex-direction: column;
  padding: 18px;
}

:global(.agent-dashboard-sections-stack-2) {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

:global(.agent-dashboard-sections-row-6) {
  display: flex;
  align-items: center;
  gap: 1rem;
}

:global(.agent-dashboard-sections-stat) {
  flex: 1 1 0%;
}

:global(.agent-dashboard-sections-grid-4) {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  column-gap: 1rem;
  row-gap: 0.125rem;
}

:global(.agent-dashboard-sections-row-7) {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding-top: 0.125rem;
  padding-bottom: 0.125rem;
}

:global(.agent-dashboard-sections-label-7) {
  display: flex;
  width: 4rem;
  flex-shrink: 0;
  align-items: center;
  gap: 0.375rem;
  font-size: 0.75rem;
  line-height: 1rem;
  --tw-text-opacity: 1;
  color: rgb(102 112 133 / var(--tw-text-opacity, 1));
}

:global(.agent-dashboard-sections-text-7) {
  margin-top: 0.5rem;
  font-size: 0.75rem;
  line-height: 1rem;
  --tw-numeric-spacing: tabular-nums;
  font-variant-numeric: var(--tw-ordinal) var(--tw-slashed-zero) var(--tw-numeric-figure) var(--tw-numeric-spacing) var(--tw-numeric-fraction);
  --tw-text-opacity: 1;
  color: rgb(152 162 179 / var(--tw-text-opacity, 1));
}

:global(.agent-dashboard-sections-row-8) {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

:global(.agent-dashboard-sections-stack-3) {
  min-width: 0px;
  flex: 1 1 0%;
}

:global(.agent-dashboard-sections-stack-3 > :not([hidden]) ~ :not([hidden])) {
  --tw-space-y-reverse: 0;
  margin-top: calc(0.5rem * calc(1 - var(--tw-space-y-reverse)));
  margin-bottom: calc(0.5rem * var(--tw-space-y-reverse));
}

:global(.agent-dashboard-sections-label-8) {
  width: 2.5rem;
  flex-shrink: 0;
  font-size: 0.75rem;
  line-height: 1rem;
  --tw-text-opacity: 1;
  color: rgb(102 112 133 / var(--tw-text-opacity, 1));
}

:global(.agent-dashboard-sections-marker-3) {
  min-width: 0px;
  flex: 1 1 0%;
}

:global(.agent-dashboard-sections-label-9) {
  width: 5rem;
  flex-shrink: 0;
  white-space: nowrap;
  text-align: right;
  font-size: 0.75rem;
  line-height: 1rem;
  --tw-numeric-spacing: tabular-nums;
  font-variant-numeric: var(--tw-ordinal) var(--tw-slashed-zero) var(--tw-numeric-figure) var(--tw-numeric-spacing) var(--tw-numeric-fraction);
  --tw-text-opacity: 1;
  color: rgb(16 24 40 / var(--tw-text-opacity, 1));
}

:global(.agent-dashboard-sections-label-10) {
  margin-left: 0.25rem;
  font-weight: 400;
  --tw-text-opacity: 1;
  color: rgb(152 162 179 / var(--tw-text-opacity, 1));
}

:global(.agent-dashboard-sections-label-11) {
  flex-shrink: 0;
  font-size: 0.875rem;
  line-height: 1.25rem;
  font-weight: 600;
  --tw-numeric-spacing: tabular-nums;
  font-variant-numeric: var(--tw-ordinal) var(--tw-slashed-zero) var(--tw-numeric-figure) var(--tw-numeric-spacing) var(--tw-numeric-fraction);
  --tw-text-opacity: 1;
  color: rgb(16 24 40 / var(--tw-text-opacity, 1));
}

:global(.agent-dashboard-sections-text-8) {
  font-size: 0.75rem;
  line-height: 1rem;
  --tw-text-opacity: 1;
  color: rgb(152 162 179 / var(--tw-text-opacity, 1));
}
</style>
