<script lang="ts">
import { createVNode, createTextVNode, Fragment, defineComponent, computed, shallowRef } from "vue";
import { refSetter } from "@/composables/component";
import { ArrowDown, ArrowUp, Search } from "lucide-vue-next";
import { VIZ_COLORS } from "./vizTokens";
import { Input } from "@/components/ui/input.vue";
import { cn } from "@/lib/utils";
import type { AgentDashboardPerformance } from "@/services/dashboardService";
import {
  DataNote,
  DetailDialog,
  DialogSection,
  Meter,
  Stat,
  compact,
  number,
  percent,
  percentStat,
  ratio,
  successRateClass
} from "./DashboardPrimitives.vue";

/**
 * 三个详情弹框。它们承接首页各卡「查看详情」，只呈现 /admin/dashboard/performance
 * 已经下发的字段——接口给不出逐条明细的地方一律写明缺什么，不拿聚合数拼一张像明细的表。
 */

type ToolRow = AgentDashboardPerformance["tools"]["topTools"][number];
type ToolSortKey = "count" | "failed" | "successRate" | "lastCallAt";

/**
 * 最近调用只读到分钟。这一列回答的是「这个工具最近还在被用吗」，
 * 秒级精度既没有判断价值，还会把这一列撑到要横向滚动
 */
const clockTime = (timestamp: number | null) =>
  timestamp === null
    ? null
    : new Date(timestamp).toLocaleString("zh-CN", {
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false
      });

/** 一行「标签 + 计数 + 占比条」。状态构成与回复形态都是同一个总量的去向，共用这一种写法。 */
const BreakdownRow = defineComponent(
  (componentProps: { label: string; value: number; share: number | null; color?: string }) => {
    return () => {
      return createVNode(
        "div",
        {
          class: "agent-detail-dialogs-row"
        },
        [
          createVNode(
            "span",
            {
              class: "agent-detail-dialogs-label"
            },
            [
              createVNode(
                "span",
                {
                  class: "agent-detail-dialogs-marker",
                  style: {
                    backgroundColor:
                      componentProps.color === undefined ? VIZ_COLORS.accent : componentProps.color
                  },
                  "aria-hidden": "true"
                },
                null
              ),
              createVNode(
                "span",
                {
                  class: "agent-detail-dialogs-marker-2"
                },
                [componentProps.label]
              )
            ]
          ),
          createVNode(
            "span",
            {
              class: "agent-detail-dialogs-marker-3"
            },
            [
              createVNode(
                Meter,
                {
                  value: componentProps.share,
                  color:
                    componentProps.color === undefined ? VIZ_COLORS.accent : componentProps.color
                },
                null
              )
            ]
          ),
          createVNode(
            "span",
            {
              class: "agent-detail-dialogs-label-2"
            },
            [number(componentProps.value)]
          ),
          createVNode(
            "span",
            {
              class: "agent-detail-dialogs-label-3"
            },
            [percent(componentProps.share)]
          )
        ]
      );
    };
  },
  {
    name: "BreakdownRow",
    inheritAttrs: false,
    props: ["label", "value", "share", "color"]
  }
);
/** 可排序表头。箭头只画在当前排序列上，其余列靠 hover 变深提示可点。 */
const SortableHead = defineComponent(
  (componentProps: {
    label: string;
    sortKey: ToolSortKey;
    active: boolean;
    desc: boolean;
    onSort: (key: ToolSortKey) => void;
    className?: string;
  }) => {
    const Arrow = computed(() => (componentProps.desc ? ArrowDown : ArrowUp));
    return () => {
      return createVNode(
        "th",
        {
          scope: "col",
          class: cn("agent-detail-dialogs-th", componentProps.className)
        },
        [
          createVNode(
            "button",
            {
              type: "button",
              onClick: () => componentProps.onSort(componentProps.sortKey),
              "aria-sort": componentProps.active
                ? componentProps.desc
                  ? "descending"
                  : "ascending"
                : "none",
              class: cn(
                "agent-detail-dialogs-button",
                "agent-detail-dialogs-button-2",
                componentProps.active && "agent-detail-dialogs-button-3"
              )
            },
            [
              componentProps.label,
              createVNode(
                Arrow.value,
                {
                  class: cn("agent-detail-dialogs-sortable-head", !componentProps.active && "agent-detail-dialogs-sortable-head-2"),
                  "aria-hidden": "true"
                },
                null
              )
            ]
          )
        ]
      );
    };
  },
  {
    name: "SortableHead",
    inheritAttrs: false,
    props: ["label", "sortKey", "active", "desc", "onSort", "className"]
  }
);
export const HealthDetailDialog = defineComponent(
  (componentProps: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    data: AgentDashboardPerformance;
    windowLabel: string;
  }) => {
    const _derived = computed(() => componentProps.data);
    const missing = computed(
      () => _derived.value.replies.total - _derived.value.replies.withBlocks
    );
    const states = computed(() => [
      {
        label: "正常回复",
        value: _derived.value.replies.normal,
        color: VIZ_COLORS.good
      },
      {
        label: "待确认",
        value: _derived.value.replies.awaitingConfirm,
        color: VIZ_COLORS.warning
      },
      {
        label: "中断",
        value: _derived.value.replies.interrupted,
        color: VIZ_COLORS.critical
      },
      {
        label: "其他状态",
        value: _derived.value.replies.unknown,
        color: VIZ_COLORS.neutral
      }
    ]);
    return () => {
      return createVNode(
        DetailDialog,
        {
          open: componentProps.open,
          onOpenChange: componentProps.onOpenChange,
          title: "Agent 运行健康详情",
          windowLabel: componentProps.windowLabel
        },
        {
          default: () => [
            createVNode(
              "div",
              {
                class: "agent-detail-dialogs-stack"
              },
              [
                createVNode(
                  DialogSection,
                  {
                    title: "汇总"
                  },
                  {
                    default: () => [
                      createVNode(
                        "div",
                        {
                          class: "agent-detail-dialogs-grid"
                        },
                        [
                          createVNode(
                            Stat,
                            {
                              label: "助手回复",
                              value: number(_derived.value.replies.total),
                              unit: "条"
                            },
                            null
                          ),
                          createVNode(
                            Stat,
                            {
                              label: "正常回复占比",
                              value: percentStat(
                                ratio(_derived.value.replies.normal, _derived.value.replies.total)
                              )
                            },
                            null
                          ),
                          createVNode(
                            Stat,
                            {
                              label: "轨迹覆盖率",
                              value: percentStat(
                                ratio(
                                  _derived.value.replies.withBlocks,
                                  _derived.value.replies.total
                                )
                              )
                            },
                            null
                          ),
                          createVNode(
                            Stat,
                            {
                              label: "待确认",
                              value: number(_derived.value.replies.awaitingConfirm),
                              unit: "条"
                            },
                            null
                          )
                        ]
                      )
                    ]
                  }
                ),
                createVNode(
                  DialogSection,
                  {
                    title: "回复状态构成"
                  },
                  {
                    default: () => [
                      createVNode(
                        "div",
                        {
                          class: "agent-detail-dialogs-section"
                        },
                        [
                          states.value.map((state) =>
                            createVNode(
                              BreakdownRow,
                              {
                                key: state.label,
                                label: state.label,
                                value: state.value,
                                share: ratio(state.value, _derived.value.replies.total),
                                color: state.color
                              },
                              null
                            )
                          )
                        ]
                      )
                    ]
                  }
                ),
                createVNode(
                  DialogSection,
                  {
                    title: "轨迹覆盖口径"
                  },
                  {
                    default: () => [
                      createVNode(
                        "p",
                        {
                          class: "agent-detail-dialogs-text"
                        },
                        [
                          createTextVNode("有轨迹的回复 "),
                          createVNode(
                            "span",
                            {
                              class: "agent-detail-dialogs-label-4"
                            },
                            [number(_derived.value.replies.withBlocks)]
                          ),
                          createTextVNode(" ÷ 全部回复 "),
                          createVNode(
                            "span",
                            {
                              class: "agent-detail-dialogs-marker-4"
                            },
                            [number(_derived.value.replies.total)]
                          ),
                          createTextVNode(" ="),
                          " ",
                          createVNode(
                            "span",
                            {
                              class: "agent-detail-dialogs-label-5"
                            },
                            [
                              percent(
                                ratio(
                                  _derived.value.replies.withBlocks,
                                  _derived.value.replies.total
                                )
                              )
                            ]
                          ),
                          createTextVNode("。余下 "),
                          createVNode(
                            "span",
                            {
                              class: "agent-detail-dialogs-marker-4"
                            },
                            [number(missing.value)]
                          ),
                          createTextVNode(
                            " 条缺少执行轨迹，不代表未调用工具，工具与确认统计均未覆盖。"
                          )
                        ]
                      )
                    ]
                  }
                ),
                createVNode(DataNote, null, {
                  default: () => [
                    "状态以统计时刻的最新值为准，回复在后续处理后可能变更状态但仍归属原窗口。「中断」包含主动停止与执行异常，暂无法区分。状态反映回复的完结情况，不等同于任务是否完成。"
                  ]
                })
              ]
            )
          ]
        }
      );
    };
  },
  {
    name: "HealthDetailDialog",
    inheritAttrs: false,
    props: ["open", "onOpenChange", "data", "windowLabel"]
  }
);
export const ToolDetailDialog = defineComponent(
  (componentProps: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    data: AgentDashboardPerformance;
    windowLabel: string;
  }) => {
    const _derived2 = computed(() => componentProps.data);
    const query = shallowRef(""),
      setQuery = refSetter(query);
    const sortKey = shallowRef<ToolSortKey>("count"),
      setSortKey = refSetter(sortKey);
    const desc = shallowRef(true),
      setDesc = refSetter(desc);
    const rows = computed(() => {
      const keyword = query.value.trim().toLowerCase();
      const matched = keyword
        ? _derived2.value.tools.topTools.filter(
            (tool) =>
              tool.displayName.toLowerCase().includes(keyword) ||
              tool.name.toLowerCase().includes(keyword)
          )
        : [..._derived2.value.tools.topTools];
      // 成功率与最近调用为 null 的行恒排到末尾：它是"算不出来"，两个方向都不该让它顶到第一行
      const rank = (tool: ToolRow) => tool[sortKey.value];
      return matched.sort((a, b) => {
        const left = rank(a);
        const right = rank(b);
        if (left === null) return 1;
        if (right === null) return -1;
        if (left === right) return a.name.localeCompare(b.name);
        return desc.value ? right - left : left - right;
      });
    });

    // 接口按调用量只下发排名靠前的工具，这里的残余是「总数减去下发的这几个」，与首页那条说明同源
    const listedCalls = computed(() =>
      _derived2.value.tools.topTools.reduce((sum, tool) => sum + tool.count, 0)
    );
    const otherCalls = computed(() => Math.max(0, _derived2.value.tools.total - listedCalls.value));
    const onSort = (key: ToolSortKey) => {
      if (key === sortKey.value) {
        setDesc((prev) => !prev);
        return;
      }
      setSortKey(key);
      setDesc(true);
    };
    return () => {
      return createVNode(
        DetailDialog,
        {
          open: componentProps.open,
          onOpenChange: componentProps.onOpenChange,
          title: "工具调用详情",
          windowLabel: componentProps.windowLabel
        },
        {
          default: () => [
            createVNode(
              "div",
              {
                class: "agent-detail-dialogs-stack"
              },
              [
                createVNode(
                  DialogSection,
                  {
                    title: "汇总"
                  },
                  {
                    default: () => [
                      createVNode(
                        "div",
                        {
                          class: "agent-detail-dialogs-grid"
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
                              label: "工具调用成功率",
                              value: percentStat(
                                ratio(_derived2.value.tools.done, _derived2.value.tools.total)
                              )
                            },
                            null
                          ),
                          createVNode(
                            Stat,
                            {
                              label: "每条回复平均调用",
                              value:
                                _derived2.value.tools.callsPerRecordedReply?.toFixed(2) ?? null,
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
                          )
                        ]
                      )
                    ]
                  }
                ),
                _derived2.value.tools.total > 0 &&
                  createVNode(
                    DialogSection,
                    {
                      title: "调用状态构成"
                    },
                    {
                      default: () => [
                        createVNode(
                          "div",
                          {
                            class: "agent-detail-dialogs-section"
                          },
                          [
                            createVNode(
                              BreakdownRow,
                              {
                                label: "完成",
                                value: _derived2.value.tools.done,
                                share: ratio(
                                  _derived2.value.tools.done,
                                  _derived2.value.tools.total
                                ),
                                color: VIZ_COLORS.good
                              },
                              null
                            ),
                            createVNode(
                              BreakdownRow,
                              {
                                label: "失败",
                                value: _derived2.value.tools.failed,
                                share: ratio(
                                  _derived2.value.tools.failed,
                                  _derived2.value.tools.total
                                ),
                                color: VIZ_COLORS.critical
                              },
                              null
                            ),
                            createVNode(
                              BreakdownRow,
                              {
                                label: "中断",
                                value: _derived2.value.tools.interrupted,
                                share: ratio(
                                  _derived2.value.tools.interrupted,
                                  _derived2.value.tools.total
                                ),
                                color: VIZ_COLORS.warning
                              },
                              null
                            ),
                            createVNode(
                              BreakdownRow,
                              {
                                label: "其他状态",
                                value: _derived2.value.tools.other,
                                share: ratio(
                                  _derived2.value.tools.other,
                                  _derived2.value.tools.total
                                ),
                                color: VIZ_COLORS.neutral
                              },
                              null
                            )
                          ]
                        )
                      ]
                    }
                  ),
                _derived2.value.replies.withBlocks > 0 &&
                  createVNode(
                    DialogSection,
                    {
                      title: "回复形态"
                    },
                    {
                      default: () => [
                        createVNode(
                          "div",
                          {
                            class: "agent-detail-dialogs-section"
                          },
                          [
                            createVNode(
                              BreakdownRow,
                              {
                                label: "直接回答",
                                value: _derived2.value.replies.directReplies,
                                share: ratio(
                                  _derived2.value.replies.directReplies,
                                  _derived2.value.replies.withBlocks
                                ),
                                color: VIZ_COLORS.reference
                              },
                              null
                            ),
                            createVNode(
                              BreakdownRow,
                              {
                                label: "单工具回复",
                                value: _derived2.value.replies.singleToolReplies,
                                share: ratio(
                                  _derived2.value.replies.singleToolReplies,
                                  _derived2.value.replies.withBlocks
                                ),
                                color: VIZ_COLORS.accentAlt
                              },
                              null
                            ),
                            createVNode(
                              BreakdownRow,
                              {
                                label: "多工具回复",
                                value: _derived2.value.replies.multiToolReplies,
                                share: ratio(
                                  _derived2.value.replies.multiToolReplies,
                                  _derived2.value.replies.withBlocks
                                ),
                                color: VIZ_COLORS.accent
                              },
                              null
                            )
                          ]
                        )
                      ]
                    }
                  ),
                createVNode(
                  DialogSection,
                  {
                    title: "工具明细",
                    action: createVNode(
                      "div",
                      {
                        class: "agent-detail-dialogs-section-2"
                      },
                      [
                        createVNode(
                          Search,
                          {
                            class:
                              "agent-detail-dialogs-search",
                            "aria-hidden": "true"
                          },
                          null
                        ),
                        createVNode(
                          Input,
                          {
                            value: query.value,
                            onInput: (event: Event) =>
                              setQuery((event.target as HTMLInputElement).value),
                            placeholder: "搜索工具名称",
                            "aria-label": "搜索工具名称",
                            className: "agent-detail-dialogs-input"
                          },
                          null
                        )
                      ]
                    )
                  },
                  {
                    default: () => [
                      _derived2.value.tools.topTools.length === 0
                        ? createVNode(
                            "p",
                            {
                              class:
                                "agent-detail-dialogs-text-2"
                            },
                            [createTextVNode("当前统计范围内没有工具调用轨迹。")]
                          )
                        : /* 表体单独滚动，表头钉住：工具数变多时弹框自身高度不动 */ createVNode(
                            "div",
                            {
                              class: "agent-detail-dialogs-content"
                            },
                            [
                              createVNode(
                                "table",
                                {
                                  class: "agent-detail-dialogs-table"
                                },
                                [
                                  createVNode(
                                    "thead",
                                    {
                                      class: "agent-detail-dialogs-thead"
                                    },
                                    [
                                      createVNode(
                                        "tr",
                                        {
                                          class:
                                            "agent-detail-dialogs-tr"
                                        },
                                        [
                                          createVNode(
                                            "th",
                                            {
                                              scope: "col",
                                              class: "agent-detail-dialogs-th-2"
                                            },
                                            [createTextVNode("工具名称")]
                                          ),
                                          createVNode(
                                            SortableHead,
                                            {
                                              label: "调用次数",
                                              sortKey: "count",
                                              active: sortKey.value === "count",
                                              desc: desc.value,
                                              onSort: onSort,
                                              className: "agent-detail-dialogs-sortable-head-3"
                                            },
                                            null
                                          ),
                                          createVNode(
                                            "th",
                                            {
                                              scope: "col",
                                              class: "agent-detail-dialogs-th-3"
                                            },
                                            [
                                              createVNode(
                                                "span",
                                                {
                                                  class: "agent-detail-dialogs-label-6"
                                                },
                                                [createTextVNode("占比")]
                                              )
                                            ]
                                          ),
                                          createVNode(
                                            SortableHead,
                                            {
                                              label: "失败数",
                                              sortKey: "failed",
                                              active: sortKey.value === "failed",
                                              desc: desc.value,
                                              onSort: onSort,
                                              className: "agent-detail-dialogs-sortable-head-4"
                                            },
                                            null
                                          ),
                                          createVNode(
                                            SortableHead,
                                            {
                                              label: "成功率",
                                              sortKey: "successRate",
                                              active: sortKey.value === "successRate",
                                              desc: desc.value,
                                              onSort: onSort,
                                              className: "agent-detail-dialogs-sortable-head-4"
                                            },
                                            null
                                          ),
                                          createVNode(
                                            SortableHead,
                                            {
                                              label: "最近调用",
                                              sortKey: "lastCallAt",
                                              active: sortKey.value === "lastCallAt",
                                              desc: desc.value,
                                              onSort: onSort,
                                              className: "agent-detail-dialogs-sortable-head-5"
                                            },
                                            null
                                          )
                                        ]
                                      )
                                    ]
                                  ),
                                  createVNode(
                                    "tbody",
                                    {
                                      class: "agent-detail-dialogs-section"
                                    },
                                    [
                                      rows.value.map((tool) =>
                                        createVNode(
                                          "tr",
                                          {
                                            key: tool.name,
                                            class: "agent-detail-dialogs-tr-2"
                                          },
                                          [
                                            createVNode(
                                              "td",
                                              {
                                                class:
                                                  "agent-detail-dialogs-td",
                                                title: tool.name
                                              },
                                              [tool.displayName]
                                            ),
                                            createVNode(
                                              "td",
                                              {
                                                class: "agent-detail-dialogs-td-2"
                                              },
                                              [number(tool.count)]
                                            ),
                                            createVNode(
                                              "td",
                                              {
                                                class: "agent-detail-dialogs-td-3"
                                              },
                                              [
                                                createVNode(
                                                  "div",
                                                  {
                                                    class: "agent-detail-dialogs-row-2"
                                                  },
                                                  [
                                                    createVNode(
                                                      "span",
                                                      {
                                                        class:
                                                          "agent-detail-dialogs-label-7"
                                                      },
                                                      [
                                                        percent(
                                                          ratio(
                                                            tool.count,
                                                            _derived2.value.tools.total
                                                          )
                                                        )
                                                      ]
                                                    ),
                                                    createVNode(
                                                      Meter,
                                                      {
                                                        className: "agent-detail-dialogs-meter",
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
                                                class: "agent-detail-dialogs-td-4",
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
                                                  "agent-detail-dialogs-td-5",
                                                  successRateClass(tool.successRate)
                                                )
                                              },
                                              [percent(tool.successRate)]
                                            ),
                                            createVNode(
                                              "td",
                                              {
                                                class: "agent-detail-dialogs-td-6"
                                              },
                                              [
                                                clockTime(tool.lastCallAt) ??
                                                  createVNode(
                                                    "span",
                                                    {
                                                      class: "agent-detail-dialogs-label-8"
                                                    },
                                                    [createTextVNode("—")]
                                                  )
                                              ]
                                            )
                                          ]
                                        )
                                      ),
                                      rows.value.length === 0 &&
                                        createVNode("tr", null, [
                                          createVNode(
                                            "td",
                                            {
                                              colspan: 6,
                                              class: "agent-detail-dialogs-td-7"
                                            },
                                            [
                                              createTextVNode("没有匹配「"),
                                              query.value,
                                              createTextVNode("」的工具")
                                            ]
                                          )
                                        ])
                                    ]
                                  ),
                                  otherCalls.value > 0 &&
                                    createVNode("tfoot", null, [
                                      createVNode(
                                        "tr",
                                        {
                                          class:
                                            "agent-detail-dialogs-tr-3"
                                        },
                                        [
                                          createVNode(
                                            "td",
                                            {
                                              class: "agent-detail-dialogs-td-8"
                                            },
                                            [createTextVNode("其他工具")]
                                          ),
                                          createVNode(
                                            "td",
                                            {
                                              class: "agent-detail-dialogs-td-4"
                                            },
                                            [number(otherCalls.value)]
                                          ),
                                          createVNode(
                                            "td",
                                            {
                                              class: "agent-detail-dialogs-td-3"
                                            },
                                            [
                                              createVNode(
                                                "div",
                                                {
                                                  class: "agent-detail-dialogs-row-2"
                                                },
                                                [
                                                  createVNode(
                                                    "span",
                                                    {
                                                      class: "agent-detail-dialogs-label-9"
                                                    },
                                                    [
                                                      percent(
                                                        ratio(
                                                          otherCalls.value,
                                                          _derived2.value.tools.total
                                                        )
                                                      )
                                                    ]
                                                  ),
                                                  createVNode(
                                                    Meter,
                                                    {
                                                      className: "agent-detail-dialogs-meter",
                                                      value: ratio(
                                                        otherCalls.value,
                                                        _derived2.value.tools.total
                                                      ),
                                                      color: VIZ_COLORS.neutral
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
                                              class: "agent-detail-dialogs-td-9"
                                            },
                                            [createTextVNode("—")]
                                          ),
                                          createVNode(
                                            "td",
                                            {
                                              class: "agent-detail-dialogs-td-9"
                                            },
                                            [createTextVNode("—")]
                                          ),
                                          createVNode(
                                            "td",
                                            {
                                              class: "agent-detail-dialogs-td-10"
                                            },
                                            [createTextVNode("—")]
                                          )
                                        ]
                                      )
                                    ])
                                ]
                              )
                            ]
                          )
                    ]
                  }
                ),
                createVNode(DataNote, null, {
                  default: () => [
                    "排名之外的工具仅有总量，表尾留破折号而非 0。成功率分母为该工具全部调用，含中断等状态，失败数并非补数。「最近调用」取自所在回复的创建时间，暂无单次调用时间戳与耗时。"
                  ]
                })
              ]
            )
          ]
        }
      );
    };
  },
  {
    name: "ToolDetailDialog",
    inheritAttrs: false,
    props: ["open", "onOpenChange", "data", "windowLabel"]
  }
);
export const ConfirmDetailDialog = defineComponent(
  (componentProps: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    data: AgentDashboardPerformance;
    windowLabel: string;
  }) => {
    const _derived3 = computed(() => componentProps.data);
    const decided = computed(
      () => _derived3.value.confirmations.approved + _derived3.value.confirmations.denied
    );
    const states = computed(() => [
      {
        label: "已批准",
        value: _derived3.value.confirmations.approved,
        color: VIZ_COLORS.good
      },
      {
        label: "已拒绝",
        value: _derived3.value.confirmations.denied,
        color: VIZ_COLORS.critical
      },
      {
        label: "待确认",
        value: _derived3.value.confirmations.pending,
        color: VIZ_COLORS.warning
      },
      {
        label: "已过期",
        value: _derived3.value.confirmations.expired,
        color: VIZ_COLORS.neutral
      },
      {
        label: "其他状态",
        value: _derived3.value.confirmations.other,
        color: VIZ_COLORS.neutral
      }
    ]);
    return () => {
      return createVNode(
        DetailDialog,
        {
          open: componentProps.open,
          onOpenChange: componentProps.onOpenChange,
          title: "人工确认详情",
          windowLabel: componentProps.windowLabel
        },
        {
          default: () => [
            createVNode(
              "div",
              {
                class: "agent-detail-dialogs-stack"
              },
              [
                createVNode(
                  DialogSection,
                  {
                    title: "汇总"
                  },
                  {
                    default: () => [
                      createVNode(
                        "div",
                        {
                          class: "agent-detail-dialogs-grid"
                        },
                        [
                          createVNode(
                            Stat,
                            {
                              label: "确认卡",
                              value: number(_derived3.value.confirmations.total),
                              unit: "张"
                            },
                            null
                          ),
                          createVNode(
                            Stat,
                            {
                              label: "批准率",
                              value: percentStat(_derived3.value.confirmations.approvalRate)
                            },
                            null
                          ),
                          createVNode(
                            Stat,
                            {
                              label: "待确认",
                              value: number(_derived3.value.confirmations.pending),
                              unit: "张"
                            },
                            null
                          ),
                          createVNode(
                            Stat,
                            {
                              label: "已过期",
                              value: number(_derived3.value.confirmations.expired),
                              unit: "张"
                            },
                            null
                          )
                        ]
                      )
                    ]
                  }
                ),
                _derived3.value.confirmations.total > 0
                  ? createVNode(Fragment, null, [
                      createVNode(
                        DialogSection,
                        {
                          title: "状态构成"
                        },
                        {
                          default: () => [
                            createVNode(
                              "div",
                              {
                                class: "agent-detail-dialogs-section"
                              },
                              [
                                states.value.map((state) =>
                                  createVNode(
                                    BreakdownRow,
                                    {
                                      key: state.label,
                                      label: state.label,
                                      value: state.value,
                                      share: ratio(
                                        state.value,
                                        _derived3.value.confirmations.total
                                      ),
                                      color: state.color
                                    },
                                    null
                                  )
                                )
                              ]
                            )
                          ]
                        }
                      ),
                      createVNode(
                        DialogSection,
                        {
                          title: "批准率口径"
                        },
                        {
                          default: () => [
                            createVNode(
                              "p",
                              {
                                class: "agent-detail-dialogs-text"
                              },
                              [
                                createTextVNode("已批准 "),
                                createVNode(
                                  "span",
                                  {
                                    class: "agent-detail-dialogs-label-4"
                                  },
                                  [number(_derived3.value.confirmations.approved)]
                                ),
                                createTextVNode(" ÷ （已批准 "),
                                createVNode(
                                  "span",
                                  {
                                    class: "agent-detail-dialogs-marker-4"
                                  },
                                  [number(_derived3.value.confirmations.approved)]
                                ),
                                createTextVNode(" + 已拒绝"),
                                " ",
                                createVNode(
                                  "span",
                                  {
                                    class: "agent-detail-dialogs-marker-4"
                                  },
                                  [number(_derived3.value.confirmations.denied)]
                                ),
                                createTextVNode(" ="),
                                " ",
                                createVNode(
                                  "span",
                                  {
                                    class: "agent-detail-dialogs-marker-4"
                                  },
                                  [number(decided.value)]
                                ),
                                createTextVNode("） ="),
                                " ",
                                createVNode(
                                  "span",
                                  {
                                    class: "agent-detail-dialogs-label-5"
                                  },
                                  [percent(_derived3.value.confirmations.approvalRate)]
                                ),
                                createTextVNode("。待确认与已过期这 "),
                                number(
                                  _derived3.value.confirmations.pending +
                                    _derived3.value.confirmations.expired
                                ),
                                createTextVNode(" 张还没有结论，不进分母。")
                              ]
                            )
                          ]
                        }
                      ),
                      _derived3.value.confirmations.topTools.length > 0 &&
                        /* 换了计数单位：上面几段数的是卡，这一段数的是卡里的调用，所以它不与上表同分母 */ createVNode(
                          DialogSection,
                          {
                            title: "涉及的工具（按调用计）"
                          },
                          {
                            default: () => [
                              createVNode(
                                "div",
                                {
                                  class: "agent-detail-dialogs-content-2"
                                },
                                [
                                  createVNode(
                                    "table",
                                    {
                                      class: "agent-detail-dialogs-table-2"
                                    },
                                    [
                                      createVNode(
                                        "thead",
                                        {
                                          class: "agent-detail-dialogs-thead"
                                        },
                                        [
                                          createVNode(
                                            "tr",
                                            {
                                              class:
                                                "agent-detail-dialogs-tr"
                                            },
                                            [
                                              createVNode(
                                                "th",
                                                {
                                                  scope: "col",
                                                  class: "agent-detail-dialogs-td-3"
                                                },
                                                [createTextVNode("工具名称")]
                                              ),
                                              createVNode(
                                                "th",
                                                {
                                                  scope: "col",
                                                  class: "agent-detail-dialogs-sortable-head-3"
                                                },
                                                [createTextVNode("调用次数")]
                                              ),
                                              createVNode(
                                                "th",
                                                {
                                                  scope: "col",
                                                  class: "agent-detail-dialogs-sortable-head-4"
                                                },
                                                [createTextVNode("已批准")]
                                              ),
                                              createVNode(
                                                "th",
                                                {
                                                  scope: "col",
                                                  class: "agent-detail-dialogs-sortable-head-4"
                                                },
                                                [createTextVNode("已拒绝")]
                                              ),
                                              createVNode(
                                                "th",
                                                {
                                                  scope: "col",
                                                  class: "agent-detail-dialogs-th-4"
                                                },
                                                [createTextVNode("未裁决")]
                                              )
                                            ]
                                          )
                                        ]
                                      ),
                                      createVNode(
                                        "tbody",
                                        {
                                          class: "agent-detail-dialogs-section"
                                        },
                                        [
                                          _derived3.value.confirmations.topTools.map((tool) => {
                                            const undecided = Math.max(
                                              0,
                                              tool.calls - tool.approved - tool.denied
                                            );
                                            return createVNode(
                                              "tr",
                                              {
                                                key: tool.name,
                                                class: "agent-detail-dialogs-tr-2"
                                              },
                                              [
                                                createVNode(
                                                  "td",
                                                  {
                                                    class:
                                                      "agent-detail-dialogs-td-11",
                                                    title: tool.name
                                                  },
                                                  [tool.displayName]
                                                ),
                                                createVNode(
                                                  "td",
                                                  {
                                                    class:
                                                      "agent-detail-dialogs-td-2"
                                                  },
                                                  [number(tool.calls)]
                                                ),
                                                createVNode(
                                                  "td",
                                                  {
                                                    class: "agent-detail-dialogs-td-4",
                                                    style: {
                                                      color:
                                                        tool.approved > 0
                                                          ? VIZ_COLORS.good
                                                          : VIZ_COLORS.neutral
                                                    }
                                                  },
                                                  [number(tool.approved)]
                                                ),
                                                createVNode(
                                                  "td",
                                                  {
                                                    class: "agent-detail-dialogs-td-4",
                                                    style: {
                                                      color:
                                                        tool.denied > 0
                                                          ? VIZ_COLORS.critical
                                                          : VIZ_COLORS.neutral
                                                    }
                                                  },
                                                  [number(tool.denied)]
                                                ),
                                                createVNode(
                                                  "td",
                                                  {
                                                    class: "agent-detail-dialogs-td-10"
                                                  },
                                                  [number(undecided)]
                                                )
                                              ]
                                            );
                                          })
                                        ]
                                      )
                                    ]
                                  )
                                ]
                              )
                            ]
                          }
                        )
                    ])
                  : createVNode(
                      "p",
                      {
                        class:
                          "agent-detail-dialogs-text-2"
                      },
                      [createTextVNode("当前统计范围内没有确认卡片。")]
                    ),
                createVNode(DataNote, null, {
                  default: () => [
                    "当前仅提供聚合统计，暂无逐张卡片的筛选列表。工具表按「调用」计数，一张卡可含多个调用且整卡裁决，因此各工具调用总和可能大于卡片数。确认卡按所属回复的创建时间归窗口，状态以统计时刻为准。"
                  ]
                })
              ]
            )
          ]
        }
      );
    };
  },
  {
    name: "ConfirmDetailDialog",
    inheritAttrs: false,
    props: ["open", "onOpenChange", "data", "windowLabel"]
  }
);
export const MemoryDetailDialog = defineComponent(
  (componentProps: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    data: AgentDashboardPerformance;
    windowLabel: string;
  }) => {
    const _derived4 = computed(() => componentProps.data);
    const before = computed(() => _derived4.value.memory.contextCharsBefore);
    const after = computed(() => _derived4.value.memory.contextCharsAfter);
    const saved = computed(() => Math.max(0, before.value - after.value));
    const net = computed(
      () => _derived4.value.memory.addedMemories - _derived4.value.memory.invalidatedMemories
    );
    // 字符数只来自记了字符的那批压缩事件，求「平均每次」时分母只能用它，不能用压缩总次数
    const sampled = computed(() => _derived4.value.memory.compactionsWithChars);
    const unsampled = computed(() =>
      Math.max(0, _derived4.value.memory.compactions - sampled.value)
    );
    return () => {
      return createVNode(
        DetailDialog,
        {
          open: componentProps.open,
          onOpenChange: componentProps.onOpenChange,
          title: "记忆与上下文详情",
          windowLabel: componentProps.windowLabel
        },
        {
          default: () => [
            createVNode(
              "div",
              {
                class: "agent-detail-dialogs-stack"
              },
              [
                createVNode(
                  DialogSection,
                  {
                    title: "上下文压缩"
                  },
                  {
                    default: () => [
                      createVNode(
                        "div",
                        {
                          class: "agent-detail-dialogs-grid"
                        },
                        [
                          createVNode(
                            Stat,
                            {
                              label: "压缩次数",
                              value: number(_derived4.value.memory.compactions),
                              unit: "次"
                            },
                            null
                          ),
                          createVNode(
                            Stat,
                            {
                              label: "缩减比例",
                              value: percentStat(_derived4.value.memory.contextReductionPct)
                            },
                            null
                          ),
                          createVNode(
                            Stat,
                            {
                              label: "压缩前合计",
                              value: compact(before.value),
                              unit: "字符"
                            },
                            null
                          ),
                          createVNode(
                            Stat,
                            {
                              label: "压缩后合计",
                              value: compact(after.value),
                              unit: "字符"
                            },
                            null
                          )
                        ]
                      )
                    ]
                  }
                ),
                before.value > 0
                  ? createVNode(
                      DialogSection,
                      {
                        title: "压缩效果"
                      },
                      {
                        default: () => [
                          createVNode(
                            "div",
                            {
                              class: "agent-detail-dialogs-stack-2"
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
                                createVNode(
                                  "div",
                                  {
                                    key: bar.label,
                                    class: "agent-detail-dialogs-row-3"
                                  },
                                  [
                                    createVNode(
                                      "span",
                                      {
                                        class: "agent-detail-dialogs-label-10"
                                      },
                                      [bar.label]
                                    ),
                                    createVNode(
                                      "span",
                                      {
                                        class: "agent-detail-dialogs-marker-3"
                                      },
                                      [
                                        createVNode(
                                          Meter,
                                          {
                                            value: bar.width,
                                            color: bar.color,
                                            className: "agent-detail-dialogs-meter-2"
                                          },
                                          null
                                        )
                                      ]
                                    ),
                                    createVNode(
                                      "span",
                                      {
                                        class:
                                          "agent-detail-dialogs-label-11"
                                      },
                                      [
                                        number(bar.value),
                                        createVNode(
                                          "span",
                                          {
                                            class: "agent-detail-dialogs-label-12"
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
                          createVNode(
                            "p",
                            {
                              class: "agent-detail-dialogs-text-3"
                            },
                            [
                              createTextVNode("共省下 "),
                              createVNode(
                                "span",
                                {
                                  class: "agent-detail-dialogs-label-5"
                                },
                                [number(saved.value)]
                              ),
                              createTextVNode(" 个字符，相当于压缩前的"),
                              " ",
                              createVNode(
                                "span",
                                {
                                  class: "agent-detail-dialogs-label-5"
                                },
                                [percent(_derived4.value.memory.contextReductionPct)]
                              ),
                              createTextVNode("。")
                            ]
                          ),
                          sampled.value > 0 &&
                            /* 分母写在句子里：这两个平均值除的是「记了字符的那 N 次」，不是上面那格压缩总次数 */ createVNode(
                              "p",
                              {
                                class: "agent-detail-dialogs-text-4"
                              },
                              [
                                createTextVNode("平均每次 "),
                                createVNode(
                                  "span",
                                  {
                                    class: "agent-detail-dialogs-label-5"
                                  },
                                  [number(Math.round(before.value / sampled.value))]
                                ),
                                createTextVNode(" → "),
                                createVNode(
                                  "span",
                                  {
                                    class: "agent-detail-dialogs-label-5"
                                  },
                                  [number(Math.round(after.value / sampled.value))]
                                ),
                                createTextVNode(" 字符，取自 "),
                                createVNode(
                                  "span",
                                  {
                                    class: "agent-detail-dialogs-marker-4"
                                  },
                                  [number(sampled.value)]
                                ),
                                createTextVNode(" 次记录了压缩前后字符数的压缩"),
                                unsampled.value > 0 &&
                                  createVNode(Fragment, null, [
                                    createTextVNode("，另有 "),
                                    createVNode(
                                      "span",
                                      {
                                        class: "agent-detail-dialogs-marker-4"
                                      },
                                      [number(unsampled.value)]
                                    ),
                                    createTextVNode(" 次没有记录，不进这两个平均值")
                                  ]),
                                createTextVNode("。")
                              ]
                            )
                        ]
                      }
                    )
                  : createVNode(
                      DialogSection,
                      {
                        title: "压缩效果"
                      },
                      {
                        default: () => [
                          createVNode(
                            "p",
                            {
                              class: "agent-detail-dialogs-text"
                            },
                            [
                              _derived4.value.memory.compactions === 0
                                ? "本窗口未触发上下文压缩，因此没有压缩前后的字符数可比。"
                                : `本窗口 ${number(_derived4.value.memory.compactions)} 次压缩都没有记录压缩前后字符数，因此算不出缩减比例与平均值。`
                            ]
                          )
                        ]
                      }
                    ),
                createVNode(
                  DialogSection,
                  {
                    title: "长期记忆变化"
                  },
                  {
                    default: () => [
                      createVNode(
                        "div",
                        {
                          class: "agent-detail-dialogs-grid"
                        },
                        [
                          createVNode(
                            Stat,
                            {
                              label: "有效条数",
                              value: number(_derived4.value.memory.activeMemories),
                              unit: "条"
                            },
                            null
                          ),
                          createVNode(
                            Stat,
                            {
                              label: "窗口内新增",
                              value: number(_derived4.value.memory.addedMemories),
                              unit: "条"
                            },
                            null
                          ),
                          createVNode(
                            Stat,
                            {
                              label: "窗口内失效",
                              value: number(_derived4.value.memory.invalidatedMemories),
                              unit: "条"
                            },
                            null
                          ),
                          createVNode(
                            Stat,
                            {
                              label: "净增长",
                              value: `${net.value > 0 ? "+" : ""}${number(net.value)}`,
                              unit: "条"
                            },
                            null
                          )
                        ]
                      ),
                      _derived4.value.memory.addedMemories +
                        _derived4.value.memory.invalidatedMemories >
                        0 &&
                        createVNode(
                          "div",
                          {
                            class: "agent-detail-dialogs-section-3"
                          },
                          [
                            createVNode(
                              BreakdownRow,
                              {
                                label: "新增",
                                value: _derived4.value.memory.addedMemories,
                                share: ratio(
                                  _derived4.value.memory.addedMemories,
                                  _derived4.value.memory.addedMemories +
                                    _derived4.value.memory.invalidatedMemories
                                ),
                                color: VIZ_COLORS.accent
                              },
                              null
                            ),
                            createVNode(
                              BreakdownRow,
                              {
                                label: "失效",
                                value: _derived4.value.memory.invalidatedMemories,
                                share: ratio(
                                  _derived4.value.memory.invalidatedMemories,
                                  _derived4.value.memory.addedMemories +
                                    _derived4.value.memory.invalidatedMemories
                                ),
                                color: VIZ_COLORS.neutral
                              },
                              null
                            )
                          ]
                        )
                    ]
                  }
                ),
                createVNode(DataNote, null, {
                  default: () => [
                    "压缩统计的是字符数而非 Token，缩减比例不等于 Token 节省率。字符量仅来自记录了前后值的",
                    " ",
                    number(sampled.value),
                    "次压缩，「平均每次」也以此为分母。有效条数为截至统计时刻的存量，不受窗口限制。暂无逐次压缩与逐条记忆的变更明细。"
                  ]
                })
              ]
            )
          ]
        }
      );
    };
  },
  {
    name: "MemoryDetailDialog",
    inheritAttrs: false,
    props: ["open", "onOpenChange", "data", "windowLabel"]
  }
);
export default HealthDetailDialog;
</script>

<style scoped>
:global(.agent-detail-dialogs-row) {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding-top: 0.375rem;
  padding-bottom: 0.375rem;
}

:global(.agent-detail-dialogs-label) {
  display: flex;
  width: 6rem;
  flex-shrink: 0;
  align-items: center;
  gap: 0.375rem;
  font-size: 0.75rem;
  line-height: 1rem;
  --tw-text-opacity: 1;
  color: rgb(102 112 133 / var(--tw-text-opacity, 1));
}

:global(.agent-detail-dialogs-marker) {
  height: 0.375rem;
  width: 0.375rem;
  flex-shrink: 0;
  border-radius: 9999px;
}

:global(.agent-detail-dialogs-marker-2) {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

:global(.agent-detail-dialogs-marker-3) {
  min-width: 0px;
  flex: 1 1 0%;
}

:global(.agent-detail-dialogs-label-2) {
  width: 3rem;
  flex-shrink: 0;
  text-align: right;
  font-size: 0.75rem;
  line-height: 1rem;
  font-weight: 500;
  --tw-numeric-spacing: tabular-nums;
  font-variant-numeric: var(--tw-ordinal) var(--tw-slashed-zero) var(--tw-numeric-figure) var(--tw-numeric-spacing) var(--tw-numeric-fraction);
  --tw-text-opacity: 1;
  color: rgb(16 24 40 / var(--tw-text-opacity, 1));
}

:global(.agent-detail-dialogs-label-3) {
  width: 3rem;
  flex-shrink: 0;
  text-align: right;
  font-size: 0.75rem;
  line-height: 1rem;
  --tw-numeric-spacing: tabular-nums;
  font-variant-numeric: var(--tw-ordinal) var(--tw-slashed-zero) var(--tw-numeric-figure) var(--tw-numeric-spacing) var(--tw-numeric-fraction);
  --tw-text-opacity: 1;
  color: rgb(152 162 179 / var(--tw-text-opacity, 1));
}

:global(.agent-detail-dialogs-th) {
  font-weight: 500;
}

:global(.agent-detail-dialogs-button) {
  display: inline-flex;
  width: 100%;
  align-items: center;
  justify-content: flex-end;
  gap: 0.125rem;
  transition-property: color, background-color, border-color, text-decoration-color, fill, stroke;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;
}

:global(.agent-detail-dialogs-button:hover) {
  --tw-text-opacity: 1;
  color: rgb(102 112 133 / var(--tw-text-opacity, 1));
}

:global(.agent-detail-dialogs-button-2:focus-visible) {
  outline: 2px solid transparent;
  outline-offset: 2px;
  --tw-ring-offset-shadow: var(--tw-ring-inset) 0 0 0 var(--tw-ring-offset-width) var(--tw-ring-offset-color);
  --tw-ring-shadow: var(--tw-ring-inset) 0 0 0 calc(2px + var(--tw-ring-offset-width)) var(--tw-ring-color);
  box-shadow: var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow, 0 0 #0000);
  --tw-ring-opacity: 1;
  --tw-ring-color: rgb(79 110 247 / var(--tw-ring-opacity, 1));
}

:global(.agent-detail-dialogs-button-3) {
  --tw-text-opacity: 1;
  color: rgb(79 110 247 / var(--tw-text-opacity, 1));
}

:global(.agent-detail-dialogs-button-3:hover) {
  --tw-text-opacity: 1;
  color: rgb(64 95 232 / var(--tw-text-opacity, 1));
}

:global(.agent-detail-dialogs-sortable-head) {
  height: 0.75rem;
  width: 0.75rem;
}

:global(.agent-detail-dialogs-sortable-head-2) {
  opacity: 0;
}

:global(.agent-detail-dialogs-stack > :not([hidden]) ~ :not([hidden])) {
  --tw-space-y-reverse: 0;
  margin-top: calc(1.5rem * calc(1 - var(--tw-space-y-reverse)));
  margin-bottom: calc(1.5rem * var(--tw-space-y-reverse));
}

:global(.agent-detail-dialogs-grid) {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1rem;
}

:global(.agent-detail-dialogs-section > :not([hidden]) ~ :not([hidden])) {
  --tw-divide-y-reverse: 0;
  border-top-width: calc(1px * calc(1 - var(--tw-divide-y-reverse)));
  border-bottom-width: calc(1px * var(--tw-divide-y-reverse));
  --tw-divide-opacity: 1;
  border-color: rgb(244 245 248 / var(--tw-divide-opacity, 1));
}

:global(.agent-detail-dialogs-text) {
  font-size: 0.75rem;
  line-height: 1.25rem;
  --tw-text-opacity: 1;
  color: rgb(102 112 133 / var(--tw-text-opacity, 1));
}

:global(.agent-detail-dialogs-label-4) {
  font-weight: 500;
  --tw-numeric-spacing: tabular-nums;
  font-variant-numeric: var(--tw-ordinal) var(--tw-slashed-zero) var(--tw-numeric-figure) var(--tw-numeric-spacing) var(--tw-numeric-fraction);
  --tw-text-opacity: 1;
  color: rgb(16 24 40 / var(--tw-text-opacity, 1));
}

:global(.agent-detail-dialogs-marker-4) {
  --tw-numeric-spacing: tabular-nums;
  font-variant-numeric: var(--tw-ordinal) var(--tw-slashed-zero) var(--tw-numeric-figure) var(--tw-numeric-spacing) var(--tw-numeric-fraction);
}

:global(.agent-detail-dialogs-label-5) {
  font-weight: 600;
  --tw-numeric-spacing: tabular-nums;
  font-variant-numeric: var(--tw-ordinal) var(--tw-slashed-zero) var(--tw-numeric-figure) var(--tw-numeric-spacing) var(--tw-numeric-fraction);
  --tw-text-opacity: 1;
  color: rgb(16 24 40 / var(--tw-text-opacity, 1));
}

:global(.agent-detail-dialogs-section-2) {
  position: relative;
  width: 12rem;
}

:global(.agent-detail-dialogs-search) {
  pointer-events: none;
  position: absolute;
  left: 0.625rem;
  top: 50%;
  height: 0.875rem;
  width: 0.875rem;
  --tw-translate-y: -50%;
  transform: translate(var(--tw-translate-x), var(--tw-translate-y)) rotate(var(--tw-rotate)) skewX(var(--tw-skew-x)) skewY(var(--tw-skew-y)) scaleX(var(--tw-scale-x)) scaleY(var(--tw-scale-y));
  --tw-text-opacity: 1;
  color: rgb(176 184 196 / var(--tw-text-opacity, 1));
}

:global(.agent-detail-dialogs-input) {
  height: 2rem;
  border-radius: 0.5rem;
  --tw-border-opacity: 1;
  border-color: rgb(234 236 240 / var(--tw-border-opacity, 1));
  --tw-bg-opacity: 1;
  background-color: rgb(255 255 255 / var(--tw-bg-opacity, 1));
  padding-left: 2rem;
  font-size: 0.75rem;
  line-height: 1rem;
}

:global(.agent-detail-dialogs-text-2) {
  border-radius: 0.75rem;
  border-width: 1px;
  border-style: dashed;
  --tw-border-opacity: 1;
  border-color: rgb(234 236 240 / var(--tw-border-opacity, 1));
  padding-left: 1rem;
  padding-right: 1rem;
  padding-top: 1.5rem;
  padding-bottom: 1.5rem;
  text-align: center;
  font-size: 0.875rem;
  line-height: 1.25rem;
  --tw-text-opacity: 1;
  color: rgb(102 112 133 / var(--tw-text-opacity, 1));
}

:global(.agent-detail-dialogs-content) {
  max-height: 264px;
  overflow-y: auto;
}

:global(.agent-detail-dialogs-table) {
  width: 100%;
  min-width: 600px;
  border-collapse: collapse;
  font-size: 0.75rem;
  line-height: 1rem;
}

:global(.agent-detail-dialogs-thead) {
  position: sticky;
  top: 0px;
  z-index: 10;
  --tw-bg-opacity: 1;
  background-color: rgb(255 255 255 / var(--tw-bg-opacity, 1));
}

:global(.agent-detail-dialogs-tr) {
  height: 2rem;
  text-align: left;
  vertical-align: middle;
  --tw-text-opacity: 1;
  color: rgb(152 162 179 / var(--tw-text-opacity, 1));
}

:global(.agent-detail-dialogs-tr>th) {
  border-bottom-width: 1px;
  --tw-border-opacity: 1;
  border-color: rgb(238 240 243 / var(--tw-border-opacity, 1));
  font-weight: 500;
}

:global(.agent-detail-dialogs-th-2) {
  width: 10rem;
  padding-right: 0.75rem;
}

:global(.agent-detail-dialogs-sortable-head-3) {
  width: 5rem;
  padding-right: 0.75rem;
  text-align: right;
}

:global(.agent-detail-dialogs-th-3) {
  width: 150px;
  padding-right: 0.75rem;
  font-weight: 500;
}

:global(.agent-detail-dialogs-label-6) {
  display: block;
  width: 2.75rem;
  text-align: right;
}

:global(.agent-detail-dialogs-sortable-head-4) {
  width: 4rem;
  padding-right: 0.75rem;
  text-align: right;
}

:global(.agent-detail-dialogs-sortable-head-5) {
  width: 86px;
  text-align: right;
}

:global(.agent-detail-dialogs-tr-2) {
  height: 2.5rem;
  vertical-align: middle;
}

:global(.agent-detail-dialogs-td) {
  max-width: 10rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  padding-right: 0.75rem;
  font-weight: 500;
  --tw-text-opacity: 1;
  color: rgb(16 24 40 / var(--tw-text-opacity, 1));
}

:global(.agent-detail-dialogs-td-2) {
  padding-right: 0.75rem;
  text-align: right;
  --tw-numeric-spacing: tabular-nums;
  font-variant-numeric: var(--tw-ordinal) var(--tw-slashed-zero) var(--tw-numeric-figure) var(--tw-numeric-spacing) var(--tw-numeric-fraction);
  --tw-text-opacity: 1;
  color: rgb(16 24 40 / var(--tw-text-opacity, 1));
}

:global(.agent-detail-dialogs-td-3) {
  padding-right: 0.75rem;
}

:global(.agent-detail-dialogs-row-2) {
  display: flex;
  align-items: center;
  gap: 0.625rem;
}

:global(.agent-detail-dialogs-label-7) {
  width: 2.75rem;
  flex-shrink: 0;
  text-align: right;
  --tw-numeric-spacing: tabular-nums;
  font-variant-numeric: var(--tw-ordinal) var(--tw-slashed-zero) var(--tw-numeric-figure) var(--tw-numeric-spacing) var(--tw-numeric-fraction);
  --tw-text-opacity: 1;
  color: rgb(102 112 133 / var(--tw-text-opacity, 1));
}

:global(.agent-detail-dialogs-meter) {
  min-width: 24px;
  flex: 1 1 0%;
}

:global(.agent-detail-dialogs-td-4) {
  padding-right: 0.75rem;
  text-align: right;
  --tw-numeric-spacing: tabular-nums;
  font-variant-numeric: var(--tw-ordinal) var(--tw-slashed-zero) var(--tw-numeric-figure) var(--tw-numeric-spacing) var(--tw-numeric-fraction);
}

:global(.agent-detail-dialogs-td-5) {
  padding-right: 0.75rem;
  text-align: right;
  font-weight: 500;
  --tw-numeric-spacing: tabular-nums;
  font-variant-numeric: var(--tw-ordinal) var(--tw-slashed-zero) var(--tw-numeric-figure) var(--tw-numeric-spacing) var(--tw-numeric-fraction);
}

:global(.agent-detail-dialogs-td-6) {
  text-align: right;
  --tw-numeric-spacing: tabular-nums;
  font-variant-numeric: var(--tw-ordinal) var(--tw-slashed-zero) var(--tw-numeric-figure) var(--tw-numeric-spacing) var(--tw-numeric-fraction);
  --tw-text-opacity: 1;
  color: rgb(102 112 133 / var(--tw-text-opacity, 1));
}

:global(.agent-detail-dialogs-label-8) {
  --tw-text-opacity: 1;
  color: rgb(176 184 196 / var(--tw-text-opacity, 1));
}

:global(.agent-detail-dialogs-td-7) {
  height: 4rem;
  text-align: center;
  --tw-text-opacity: 1;
  color: rgb(152 162 179 / var(--tw-text-opacity, 1));
}

:global(.agent-detail-dialogs-tr-3) {
  height: 2.5rem;
  border-top-width: 1px;
  --tw-border-opacity: 1;
  border-color: rgb(238 240 243 / var(--tw-border-opacity, 1));
  vertical-align: middle;
  --tw-text-opacity: 1;
  color: rgb(102 112 133 / var(--tw-text-opacity, 1));
}

:global(.agent-detail-dialogs-td-8) {
  padding-right: 0.75rem;
  font-weight: 500;
}

:global(.agent-detail-dialogs-label-9) {
  width: 2.75rem;
  flex-shrink: 0;
  text-align: right;
  --tw-numeric-spacing: tabular-nums;
  font-variant-numeric: var(--tw-ordinal) var(--tw-slashed-zero) var(--tw-numeric-figure) var(--tw-numeric-spacing) var(--tw-numeric-fraction);
}

:global(.agent-detail-dialogs-td-9) {
  padding-right: 0.75rem;
  text-align: right;
  --tw-numeric-spacing: tabular-nums;
  font-variant-numeric: var(--tw-ordinal) var(--tw-slashed-zero) var(--tw-numeric-figure) var(--tw-numeric-spacing) var(--tw-numeric-fraction);
  --tw-text-opacity: 1;
  color: rgb(152 162 179 / var(--tw-text-opacity, 1));
}

:global(.agent-detail-dialogs-td-10) {
  text-align: right;
  --tw-numeric-spacing: tabular-nums;
  font-variant-numeric: var(--tw-ordinal) var(--tw-slashed-zero) var(--tw-numeric-figure) var(--tw-numeric-spacing) var(--tw-numeric-fraction);
  --tw-text-opacity: 1;
  color: rgb(152 162 179 / var(--tw-text-opacity, 1));
}

:global(.agent-detail-dialogs-content-2) {
  max-height: 220px;
  overflow-y: auto;
}

:global(.agent-detail-dialogs-table-2) {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.75rem;
  line-height: 1rem;
}

:global(.agent-detail-dialogs-th-4) {
  width: 4rem;
  text-align: right;
}

:global(.agent-detail-dialogs-td-11) {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  padding-right: 0.75rem;
  font-weight: 500;
  --tw-text-opacity: 1;
  color: rgb(16 24 40 / var(--tw-text-opacity, 1));
}

:global(.agent-detail-dialogs-stack-2 > :not([hidden]) ~ :not([hidden])) {
  --tw-space-y-reverse: 0;
  margin-top: calc(0.625rem * calc(1 - var(--tw-space-y-reverse)));
  margin-bottom: calc(0.625rem * var(--tw-space-y-reverse));
}

:global(.agent-detail-dialogs-row-3) {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

:global(.agent-detail-dialogs-label-10) {
  width: 3rem;
  flex-shrink: 0;
  font-size: 0.75rem;
  line-height: 1rem;
  --tw-text-opacity: 1;
  color: rgb(102 112 133 / var(--tw-text-opacity, 1));
}

:global(.agent-detail-dialogs-meter-2) {
  height: 0.5rem;
}

:global(.agent-detail-dialogs-label-11) {
  width: 6rem;
  flex-shrink: 0;
  text-align: right;
  font-size: 0.75rem;
  line-height: 1rem;
  --tw-numeric-spacing: tabular-nums;
  font-variant-numeric: var(--tw-ordinal) var(--tw-slashed-zero) var(--tw-numeric-figure) var(--tw-numeric-spacing) var(--tw-numeric-fraction);
  --tw-text-opacity: 1;
  color: rgb(16 24 40 / var(--tw-text-opacity, 1));
}

:global(.agent-detail-dialogs-label-12) {
  margin-left: 0.25rem;
  font-weight: 400;
  --tw-text-opacity: 1;
  color: rgb(152 162 179 / var(--tw-text-opacity, 1));
}

:global(.agent-detail-dialogs-text-3) {
  margin-top: 0.75rem;
  font-size: 0.75rem;
  line-height: 1rem;
  --tw-text-opacity: 1;
  color: rgb(102 112 133 / var(--tw-text-opacity, 1));
}

:global(.agent-detail-dialogs-text-4) {
  margin-top: 0.375rem;
  font-size: 0.75rem;
  line-height: 1rem;
  --tw-text-opacity: 1;
  color: rgb(102 112 133 / var(--tw-text-opacity, 1));
}

:global(.agent-detail-dialogs-section-3) {
  margin-top: 1rem;
}

:global(.agent-detail-dialogs-section-3 > :not([hidden]) ~ :not([hidden])) {
  --tw-divide-y-reverse: 0;
  border-top-width: calc(1px * calc(1 - var(--tw-divide-y-reverse)));
  border-bottom-width: calc(1px * var(--tw-divide-y-reverse));
  --tw-divide-opacity: 1;
  border-color: rgb(244 245 248 / var(--tw-divide-opacity, 1));
}

@media (min-width: 640px) {
  :global(.agent-detail-dialogs-grid) {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}
</style>
