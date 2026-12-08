<script lang="ts">
import {
  shallowRef,
  createVNode,
  createTextVNode,
  mergeProps,
  defineComponent,
  computed
} from "vue";
import { refSetter, watchEffectWithCleanup } from "@/composables/component";
import type { VNodeChild } from "vue";
import { MessageSquare, RefreshCw, TrendingDown, TrendingUp, Users } from "lucide-vue-next";
import { CardHead, DashCard, Hint } from "./DashboardCard.vue";
import { ChartLegend, SimpleLineChart, type TrendSeries } from "./SimpleLineChart.vue";
import { VIZ_SURFACE } from "./vizTokens";
import { Button } from "@/components/ui/button.vue";
import { cn } from "@/lib/utils";
import {
  getDashboardOverview,
  getDashboardPerformance,
  getDashboardTrends,
  type DashboardOverview,
  type DashboardPerformance,
  type DashboardTrends
} from "@/services/dashboardService";
import type { EngineType } from "@/stores/engineStore";

// ==========================================================================
// Types
// ==========================================================================

export type DashboardTimeWindow = "24h" | "7d" | "30d";
export type DashboardTrendBundle = {
  sessions: DashboardTrends | null;
  messages: DashboardTrends | null;
  activeUsers: DashboardTrends | null;
  latency: DashboardTrends | null;
  quality: DashboardTrends | null;
  tools: DashboardTrends | null;
  replies: DashboardTrends | null;
};

/** 流量卡的三个标签页共用一套渲染，差异只在取哪条趋势、配哪个 KPI。 */
type TrafficMetric = "messages" | "sessions" | "activeUsers";
type KPIChange = {
  value: number;
  trend: "up" | "down" | "flat";
};

// ==========================================================================
// Constants
// ==========================================================================

const WINDOW_OPTIONS: Array<{
  value: DashboardTimeWindow;
  label: string;
}> = [
  {
    value: "24h",
    label: "24h"
  },
  {
    value: "7d",
    label: "7d"
  },
  {
    value: "30d",
    label: "30d"
  }
];
export const WINDOW_LABEL_MAP: Record<DashboardTimeWindow, string> = {
  "24h": "滚动 24h",
  "7d": "近 7 天",
  "30d": "近 30 天"
};
const EMPTY_TRENDS: DashboardTrendBundle = {
  sessions: null,
  messages: null,
  activeUsers: null,
  latency: null,
  quality: null,
  tools: null,
  replies: null
};
const TRAFFIC_TABS: Array<{
  value: TrafficMetric;
  label: string;
}> = [
  {
    value: "messages",
    label: "消息"
  },
  {
    value: "sessions",
    label: "新建会话"
  },
  {
    value: "activeUsers",
    label: "活跃用户"
  }
];

// ==========================================================================
// Utils
// ==========================================================================

const formatLastUpdated = (timestamp: number | null) => {
  if (!timestamp) return "-";
  return new Date(timestamp).toLocaleString("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false
  });
};
export const formatPercent = (value?: number | null) => {
  if (value === null || value === undefined) return "-";
  return `${value.toFixed(1)}%`;
};
export const formatNumber = (value?: number | null) => {
  if (value === null || value === undefined) return "-";
  return value.toLocaleString("zh-CN");
};

// ==========================================================================
// Hooks
// ==========================================================================

export const useDashboardData = () => {
  // 默认落在 7d：24h 的样本量常常小到一次异常就把成功率打穿，日粒度的七个点才看得出趋势
  const timeWindow = shallowRef<DashboardTimeWindow>("7d");
  const setTimeWindow = refSetter(timeWindow);
  const overview = shallowRef<DashboardOverview | null>(null);
  const setOverview = refSetter(overview);
  const performance = shallowRef<DashboardPerformance | null>(null);
  const setPerformance = refSetter(performance);
  const trends = shallowRef<DashboardTrendBundle>(EMPTY_TRENDS);
  const setTrends = refSetter(trends);
  const loading = shallowRef(true);
  const setLoading = refSetter(loading);
  const error = shallowRef<string | null>(null);
  const setError = refSetter(error);
  const lastUpdated = shallowRef<number | null>(null);
  const setLastUpdated = refSetter(lastUpdated);
  const engine = shallowRef<EngineType | null>(null);
  const setEngine = refSetter(engine);
  const requestIdRef = shallowRef(0);
  const loadData = async (windowValue: DashboardTimeWindow) => {
    const requestId = ++requestIdRef.value;
    setLoading(true);
    setError(null);
    // 保留上一次的渲染结果：切换时间窗时整页塌成骨架会让布局跳动，加载态由整体降透明度承载。
    const granularity = windowValue === "24h" ? "hour" : "day";
    try {
      const [overviewData, performanceData] = await Promise.all([
        getDashboardOverview(windowValue),
        getDashboardPerformance(windowValue)
      ]);
      if (requestIdRef.value !== requestId) return;
      if (
        !(["agent", "workflow"] as string[]).includes(overviewData.engine) ||
        performanceData.engine !== overviewData.engine
      ) {
        throw new Error("统计接口的引擎标识不一致，请确认前后端版本一致");
      }
      setEngine(overviewData.engine);
      setOverview(overviewData);
      setPerformance(performanceData);
      setLastUpdated(overviewData.updatedAt);
      try {
        const isAgent = overviewData.engine === "agent";
        // 两个引擎都支持 sessions/messages/activeusers，流量卡的三个标签页在两边都能画
        const [sessions, messages, activeUsers, firstEngineTrend, secondEngineTrend] =
          await Promise.all([
            getDashboardTrends("sessions", windowValue, granularity),
            getDashboardTrends("messages", windowValue, granularity),
            getDashboardTrends("activeusers", windowValue, granularity),
            getDashboardTrends(isAgent ? "tools" : "avgLatency", windowValue, granularity),
            getDashboardTrends(isAgent ? "replies" : "quality", windowValue, granularity)
          ]);
        if (requestIdRef.value !== requestId) return;
        setTrends({
          sessions,
          messages,
          activeUsers,
          latency: isAgent ? null : firstEngineTrend,
          quality: isAgent ? null : secondEngineTrend,
          tools: isAgent ? firstEngineTrend : null,
          replies: isAgent ? secondEngineTrend : null
        });
      } catch (trendErr) {
        if (requestIdRef.value !== requestId) return;
        console.error(trendErr);
        setTrends(EMPTY_TRENDS);
        setError("趋势数据加载失败");
      }
    } catch (err) {
      if (requestIdRef.value !== requestId) return;
      console.error(err);
      setError(err instanceof Error ? err.message : "数据加载失败");
    } finally {
      if (requestIdRef.value === requestId) {
        setLoading(false);
      }
    }
  };
  watchEffectWithCleanup(
    () => {
      void loadData(timeWindow.value);
      return () => {
        requestIdRef.value += 1;
      };
    },
    () => [timeWindow.value]
  );
  const refresh = async () => {
    await loadData(timeWindow.value);
  };
  return {
    engine,
    timeWindow,
    setTimeWindow,
    loading,
    error,
    lastUpdated,
    overview,
    performance,
    trends,
    refresh
  };
};

// ==========================================================================
// Base Components
// ==========================================================================

export const LoadingBlock = defineComponent(
  (componentProps: { className?: string }) => {
    return () => {
      return createVNode(
        "div",
        {
          class: cn("dashboard-common-section", componentProps.className)
        },
        null
      );
    };
  },
  {
    name: "LoadingBlock",
    inheritAttrs: false,
    props: ["className"]
  }
);

/**
 * 分段器：选中态用主色浅底而不是深底反白。
 * 深底那一格在浅色页面里是全页最重的一块，而它只是个筛选器，不该比它筛出来的数字更响
 */
const SEGMENT_TRACK = "dashboard-common-appearance";
const segmentItem = (active: boolean) =>
  cn(
    "dashboard-common-segment-item",
    "dashboard-common-segment-item-2",
    active ? "dashboard-common-segment-item-3" : "dashboard-common-segment-item-4"
  );

// ==========================================================================
// Header
// ==========================================================================

export const DashboardHeader = defineComponent(
  (componentProps: {
    engine: EngineType | null;
    timeWindow: DashboardTimeWindow;
    lastUpdated: number | null;
    loading?: boolean;
    onRefresh: () => void;
    onTimeWindowChange: (window: DashboardTimeWindow) => void;
  }) => {
    return () => {
      return createVNode(
        "header",
        {
          class: "dashboard-common-header"
        },
        [
          createVNode(
            "div",
            {
              class: "dashboard-common-section-2"
            },
            [
              createVNode(
                "div",
                {
                  class: "dashboard-common-row"
                },
                [
                  createVNode(
                    "h1",
                    {
                      class: "dashboard-common-heading"
                    },
                    [
                      componentProps.engine === "workflow"
                        ? "Workflow 运行概览"
                        : componentProps.engine === "agent"
                          ? "Agent 运行概览"
                          : "运行概览"
                    ]
                  ),
                  createVNode(
                    "span",
                    {
                      class:
                        "dashboard-common-label"
                    },
                    [
                      componentProps.engine
                        ? componentProps.engine === "agent"
                          ? "Agent · 自主执行"
                          : "Workflow · RAG 编排"
                        : componentProps.loading
                          ? "正在读取引擎"
                          : "引擎信息不可用"
                    ]
                  )
                ]
              )
            ]
          ),
          createVNode(
            "div",
            {
              class: "dashboard-common-row-2"
            },
            [
              createVNode(
                "div",
                {
                  class: SEGMENT_TRACK,
                  role: "group",
                  "aria-label": "统计时间范围"
                },
                [
                  WINDOW_OPTIONS.map((opt) =>
                    createVNode(
                      "button",
                      {
                        key: opt.value,
                        onClick: () => componentProps.onTimeWindowChange(opt.value),
                        disabled: componentProps.loading,
                        "aria-pressed": componentProps.timeWindow === opt.value,
                        class: segmentItem(componentProps.timeWindow === opt.value)
                      },
                      [opt.label]
                    )
                  )
                ]
              ),
              createVNode(
                "span",
                {
                  class: "dashboard-common-label-2"
                },
                [
                  createTextVNode("数据更新于 "),
                  formatLastUpdated(componentProps.lastUpdated),
                  createVNode(Hint, null, {
                    default: () => [
                      "按回复创建时间归组，状态随后续处理更新。缓存最长 30 秒。暂无精确执行耗时指标。"
                    ]
                  })
                ]
              ),
              createVNode(
                Button,
                {
                  variant: "outline",
                  size: "icon",
                  onClick: componentProps.onRefresh,
                  disabled: componentProps.loading,
                  "aria-label": "刷新统计",
                  className:
                    "dashboard-common-button"
                },
                {
                  default: () => [
                    createVNode(
                      RefreshCw,
                      {
                        class: cn("dashboard-common-refresh-cw", componentProps.loading && "dashboard-common-refresh-cw-2")
                      },
                      null
                    )
                  ]
                }
              )
            ]
          )
        ]
      );
    };
  },
  {
    name: "DashboardHeader",
    inheritAttrs: false,
    props: ["engine", "timeWindow", "lastUpdated", "loading", "onRefresh", "onTimeWindowChange"]
  }
);

// ==========================================================================
// KPI Cards
// ==========================================================================

export type KPICardProps = {
  /** null 表示这一格算不出来（缺分母等），渲染成灰破折号而不是 0 */
  value: string | null;
  label: string;
  change?: KPIChange;
  /** 该指标"向上是不是好事"。涨跌配色 = 变化方向 × 这个值，不能由 delta 自身的符号推导。 */
  upIsGood: boolean;
  icon: VNodeChild;
  /** 末行右侧的从属读数，补一个环比说不出来的绝对量；没有对比期时它独占末行 */
  sub?: string;
  /**
   * 图标片默认全蓝，只有真正带"成功"语义的那一格才允许转绿。
   * 一格一色时四个色相互相争，读者会以为蓝色那格和琥珀色那格分属两类东西
   */
  chipTone?: "accent" | "good";
};
const KPICardItem = defineComponent(
  (componentProps: KPICardProps) => {
    const showChange = computed(
      () => componentProps.change !== undefined && componentProps.change.trend !== "flat"
    );
    const isUp = computed(() => componentProps.change?.trend === "up");
    /*
     * 涨跌用的绿/红比状态色深一档：状态色（#12B76A / #F04438）是给条与点定的，
     * 对白底只有 2.6 / 3.8，落到 12px 文字上过不了 4.5 的门。色相一致、明度压深，语义不变
     */
    const changeColor = computed(() =>
      isUp.value === componentProps.upIsGood ? "dashboard-kpi-change-positive" : "dashboard-kpi-change-negative"
    );

    /*
     * 图标独占左列，标题、数字、涨跌共用右列的同一条左边界。
     * 图标压在标题行里、数字却退回卡片左边缘时，一张卡内会出现两条起始线，
     * 四格并排更明显——这是"图标行下面直接放数字"读起来不协调的根。
     *
     * 高度下限 108、内边距 16、数字行高 32：这一层在页面上只出现一次，
     * 省下的 12px 是整页四层里最便宜的一刀——三行内容（标题 / 数字 / 环比）一行没少，字号也没动
     */
    return () => {
      return createVNode(
        DashCard,
        {
          className: "dashboard-common-dash-card"
        },
        {
          default: () => [
            createVNode(
              "div",
              {
                class: "dashboard-common-row-3"
              },
              [
                createVNode(
                  "span",
                  {
                    class:
                      "dashboard-common-marker",
                    style: {
                      backgroundColor:
                        (componentProps.chipTone === undefined
                          ? "accent"
                          : componentProps.chipTone) === "good"
                          ? VIZ_SURFACE.goodSoft
                          : VIZ_SURFACE.accentSoft,
                      color:
                        (componentProps.chipTone === undefined
                          ? "accent"
                          : componentProps.chipTone) === "good"
                          ? "#12B76A"
                          : "#4F6EF7"
                    }
                  },
                  [componentProps.icon]
                ),
                createVNode(
                  "div",
                  {
                    class: "dashboard-common-section-3"
                  },
                  [
                    createVNode(
                      "p",
                      {
                        class: "dashboard-common-text"
                      },
                      [componentProps.label]
                    ),
                    createVNode(
                      "div",
                      {
                        class: "dashboard-common-row-4"
                      },
                      [
                        createVNode(
                          "p",
                          {
                            class:
                              "dashboard-common-text-2"
                          },
                          [
                            componentProps.value === null
                              ? createVNode(
                                  "span",
                                  {
                                    class: "dashboard-common-label-3"
                                  },
                                  [createTextVNode("—")]
                                )
                              : componentProps.value
                          ]
                        ),
                        componentProps.sub &&
                          createVNode(
                            "span",
                            {
                              class: "dashboard-common-label-4"
                            },
                            [componentProps.sub]
                          )
                      ]
                    ),
                    createVNode(
                      "div",
                      {
                        class: "dashboard-common-section-4"
                      },
                      [
                        showChange.value &&
                          componentProps.change &&
                          createVNode(
                            "span",
                            {
                              class: "dashboard-common-marker-2"
                            },
                            [
                              isUp.value
                                ? createVNode(
                                    TrendingUp,
                                    {
                                      class: cn("dashboard-common-trending-up", changeColor.value)
                                    },
                                    null
                                  )
                                : createVNode(
                                    TrendingDown,
                                    {
                                      class: cn("dashboard-common-trending-up", changeColor.value)
                                    },
                                    null
                                  ),
                              createVNode(
                                "span",
                                {
                                  class: cn("dashboard-common-label-5", changeColor.value)
                                },
                                [
                                  (componentProps.change?.value ?? 0) > 0 ? "+" : "",
                                  componentProps.change?.value.toFixed(1),
                                  createTextVNode("%")
                                ]
                              ),
                              createVNode(
                                "span",
                                {
                                  class: "dashboard-common-label-6"
                                },
                                [createTextVNode("较上周期")]
                              )
                            ]
                          )
                      ]
                    )
                  ]
                )
              ]
            )
          ]
        }
      );
    };
  },
  {
    name: "KPICardItem",
    inheritAttrs: false,
    props: ["value", "label", "change", "upIsGood", "icon", "sub", "chipTone"]
  }
);
export const toChange = (deltaPct?: number | null): KPIChange | undefined => {
  if (deltaPct === null || deltaPct === undefined) return undefined;
  if (deltaPct > 0)
    return {
      value: deltaPct,
      trend: "up"
    };
  if (deltaPct < 0)
    return {
      value: deltaPct,
      trend: "down"
    };
  return {
    value: 0,
    trend: "flat"
  };
};

/**
 * KPI 带只负责"几格并排"。哪四格由分支自己列：前两格两个引擎读的是同一批数，
 * 后两格分别是各自的主体与成功率，塞进同一个组件里用 null 区分等于把两套口径缝在一起
 */
export const KpiBand = defineComponent(
  (componentProps: { items: KPICardProps[]; className?: string }) => {
    return () => {
      return createVNode(
        "div",
        {
          class: cn("dashboard-common-grid", componentProps.className)
        },
        [
          componentProps.items.map((item) =>
            createVNode(
              KPICardItem,
              mergeProps(
                {
                  key: item.label
                },
                item
              ),
              null
            )
          )
        ]
      );
    };
  },
  {
    name: "KpiBand",
    inheritAttrs: false,
    props: ["items", "className"]
  }
);

/**
 * 活跃用户与活跃会话：两个引擎读的是同一张表的同一列，口径也是同一句话，
 * 所以由这里给出，分支只在后面接自己那两格。
 * 消息数与新建会话不占格——它们是流量卡的标签页，在那里连带趋势一起读
 */
export const baseKpiItems = (overview: DashboardOverview | null): KPICardProps[] => {
  const kpis = overview?.kpis;
  return [
    {
      value: formatNumber(kpis?.activeUsers.value),
      label: "活跃用户",
      change: toChange(kpis?.activeUsers.deltaPct),
      upIsGood: true,
      icon: createVNode(
        Users,
        {
          class: "dashboard-common-users"
        },
        null
      ),
      sub: `累计 ${formatNumber(kpis?.totalUsers.value)} 人`
    },
    {
      value: formatNumber(kpis?.activeSessions.value),
      label: "活跃会话",
      change: toChange(kpis?.activeSessions.deltaPct),
      upIsGood: true,
      icon: createVNode(
        MessageSquare,
        {
          class: "dashboard-common-users"
        },
        null
      ),
      sub: `新建 ${formatNumber(kpis?.sessions24h.value)} 个`
    }
  ];
};

// ==========================================================================
// Traffic Overview Section
// ==========================================================================

/**
 * 序列 → 图表色调。「上周期」在全页只认一个 tone，具体画成底槽还是折线由图表按横轴坐标制自己定：
 * 按桶计数的流量卡给底槽，逐时刻取值的响应时间给折线。这里只管别让它跟主序列同色。
 * 空序列直接丢掉：它画不出东西，却会在图例里留一个说不出所以然的条目。
 * currentKind 只作用在当前周期上：参照物无论主序列画成什么，都还是那件压低了的背景
 */
export const mapSeries = (
  trend: DashboardTrends | null,
  tone: TrendSeries["tone"],
  currentKind: TrendSeries["kind"] = "line"
): TrendSeries[] =>
  (trend?.series ?? [])
    .filter((item) => item.data.length > 0)
    .map((item) =>
      item.name === "上周期"
        ? {
            name: item.name,
            data: item.data,
            tone: "reference" as const
          }
        : {
            name: item.name,
            data: item.data,
            tone,
            kind: currentKind
          }
    );

/**
 * 消息流量趋势：全页唯一的主图，三个标签页换的是同一张图的度量。
 * Agent 分支下发「当前周期 + 上周期」两条序列，Workflow 只有一条，两种形状都要能画。
 */
export const TrafficCard = defineComponent(
  (componentProps: {
    trends: DashboardTrendBundle;
    overview: DashboardOverview | null;
    timeWindow: DashboardTimeWindow;
    loading?: boolean;
    /** 图区吃掉卡内剩余高，只有 Agent 分支给：那边这张卡就是分栏的高度本身 */
    plotFill?: boolean;
    className?: string;
  }) => {
    const metric = shallowRef<TrafficMetric>("messages"),
      setMetric = refSetter(metric);
    const kpis = computed(() => componentProps.overview?.kpis);
    const current = computed(
      () =>
        ({
          messages: {
            trend: componentProps.trends.messages,
            kpi: kpis.value?.messages24h,
            unit: "条",
            caption: "当前消息总数"
          },
          sessions: {
            trend: componentProps.trends.sessions,
            kpi: kpis.value?.sessions24h,
            unit: "个",
            caption: "当前新建会话数"
          },
          activeUsers: {
            trend: componentProps.trends.activeUsers,
            kpi: kpis.value?.activeUsers,
            unit: "人",
            caption: "当前活跃用户数"
          }
        })[metric.value]
    );

    /*
     * 当前周期画柱、上周期仍是线：这三个度量（消息数/新建会话数/活跃用户数）本来就是按桶计数的，
     * 一根柱就是那一天（或那一小时）发生的量，高度可以直接互相比长短；折线在两点之间画出的那段斜坡
     * 则暗示中间有过渡值，而这里并没有。参照物留在线上，两者形状不同，叠在一起也不会看成同一族
     */
    const series = computed(() => mapSeries(current.value.trend, "primary", "bar"));
    const change = computed(() => toChange(current.value.kpi?.deltaPct));

    /*
     * 三种状态（加载中 / 无数据 / 有图）共用这一个渲染，盒子高与是否跟着容器长由调用处给：
     * 两个分支对图高的要求不同，但"哪三种状态、各画什么"是同一件事，抄两份就会各自漂
     */
    const renderPlot = (boxClass: string, fill: boolean) =>
      componentProps.loading
        ? createVNode(
            LoadingBlock,
            {
              className: boxClass
            },
            null
          )
        : series.value.length === 0 || current.value.kpi?.value === 0
          ? createVNode(
              "div",
              {
                class: cn("dashboard-common-section-5", boxClass)
              },
              [createTextVNode("暂无流量数据")]
            )
          : createVNode(
              SimpleLineChart,
              {
                series: series.value,
                xAxisMode: componentProps.timeWindow === "24h" ? "hour" : "date",
                height: 140,
                fillHeight: fill,
                theme: "light",
                yAxisTickCount: 4,
                showLegend: false
              },
              null
            );
    return () => {
      return (
        /*
         * 下限 268 只是空态兜底，与右邻的健康卡取同一个数；这张卡实际多高由内容决定（288），
         * 第二层的高度就是它。下限不许写到比内容还高——
         * 那时压内容是压不动布局的
         */
        createVNode(
          DashCard,
          {
            className: cn("dashboard-common-dash-card-2", componentProps.className)
          },
          {
            default: () => [
              createVNode(
                CardHead,
                {
                  title: "消息流量趋势",
                  hint: "消息包含用户与助手双方记录。浅色底槽为上一周期对比，仅供参照。",
                  action: createVNode(
                    "div",
                    {
                      class: SEGMENT_TRACK,
                      role: "group",
                      "aria-label": "流量度量"
                    },
                    [
                      TRAFFIC_TABS.map((tab) =>
                        createVNode(
                          "button",
                          {
                            key: tab.value,
                            onClick: () => setMetric(tab.value),
                            "aria-pressed": metric.value === tab.value,
                            class: segmentItem(metric.value === tab.value)
                          },
                          [tab.label]
                        )
                      )
                    ]
                  )
                },
                null
              ),
              createVNode(
                "div",
                {
                  class: "dashboard-common-row-5"
                },
                [
                  createVNode(
                    "div",
                    {
                      class: "dashboard-common-section-2"
                    },
                    [
                      createVNode(
                        "p",
                        {
                          class: "dashboard-common-text-3"
                        },
                        [current.value.caption]
                      ),
                      createVNode(
                        "div",
                        {
                          class: "dashboard-common-row-6"
                        },
                        [
                          createVNode(
                            "span",
                            {
                              class:
                                "dashboard-common-label-7"
                            },
                            [formatNumber(current.value.kpi?.value)]
                          ),
                          createVNode(
                            "span",
                            {
                              class: "dashboard-common-label-8"
                            },
                            [current.value.unit]
                          ),
                          change.value &&
                            change.value.trend !== "flat" &&
                            /* 环比给药丸底：它是这行里唯一带方向的读数，纯文字放在 30px 数字旁边会被压没 */ createVNode(
                              "span",
                              {
                                class: cn(
                                  "dashboard-common-label-9",
                                  change.value.trend === "up"
                                    ? "dashboard-common-label-10"
                                    : "dashboard-common-label-11"
                                )
                              },
                              [
                                change.value.trend === "up"
                                  ? createVNode(
                                      TrendingUp,
                                      {
                                        class: "dashboard-common-trending-up-2"
                                      },
                                      null
                                    )
                                  : createVNode(
                                      TrendingDown,
                                      {
                                        class: "dashboard-common-trending-up-2"
                                      },
                                      null
                                    ),
                                change.value.value > 0 ? "+" : "",
                                change.value.value.toFixed(1),
                                createTextVNode("%")
                              ]
                            )
                        ]
                      )
                    ]
                  ),
                  createVNode(
                    ChartLegend,
                    {
                      series: series.value,
                      className: "dashboard-common-chart-legend"
                    },
                    null
                  )
                ]
              ),
              componentProps.plotFill
                ? /*
          Agent 分支：这张卡就是第二层分栏的高度本身，屏幕高过一屏时这个盒子吃掉余量
          （上限在 globals.css 的 dashboard-split--trend），140 从写死的图高退化成盒子的下限
        */
                  createVNode(
                    "div",
                    {
                      class: "dashboard-traffic-plot"
                    },
                    [renderPlot("dashboard-traffic-plot-fluid", true)]
                  )
                : /*
          Workflow 分支：那一列的余量由列末的洞察卡吃，图不参与分配，
          所以这边图高照旧写死 140——主图跟着屏幕长会把下面两张趋势图挤出首屏
        */
                  renderPlot("dashboard-traffic-plot-fixed", false)
            ]
          }
        )
      );
    };
  },
  {
    name: "TrafficCard",
    inheritAttrs: false,
    props: ["trends", "overview", "timeWindow", "loading", "plotFill", "className"]
  }
);
export default DashboardHeader;
</script>

<style scoped>
:global(.dashboard-common-section) {
  border-radius: 0.5rem;
  --tw-bg-opacity: 1;
  background-color: rgb(241 243 247 / var(--tw-bg-opacity, 1));
}

:global(.dashboard-common-appearance) {
  display: inline-flex;
  border-radius: 0.5rem;
  --tw-bg-opacity: 1;
  background-color: rgb(242 244 247 / var(--tw-bg-opacity, 1));
  padding: 0.125rem;
}

:global(.dashboard-common-segment-item) {
  border-radius: 7px;
  padding-left: 0.625rem;
  padding-right: 0.625rem;
  padding-top: 0.25rem;
  padding-bottom: 0.25rem;
  font-size: 0.75rem;
  line-height: 1rem;
  font-weight: 500;
  transition-property: color, background-color, border-color, text-decoration-color, fill, stroke;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;
}

:global(.dashboard-common-segment-item-2:focus-visible) {
  outline: 2px solid transparent;
  outline-offset: 2px;
  --tw-ring-offset-shadow: var(--tw-ring-inset) 0 0 0 var(--tw-ring-offset-width) var(--tw-ring-offset-color);
  --tw-ring-shadow: var(--tw-ring-inset) 0 0 0 calc(2px + var(--tw-ring-offset-width)) var(--tw-ring-color);
  box-shadow: var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow, 0 0 #0000);
  --tw-ring-opacity: 1;
  --tw-ring-color: rgb(79 110 247 / var(--tw-ring-opacity, 1));
}

:global(.dashboard-common-segment-item-3) {
  --tw-bg-opacity: 1;
  background-color: rgb(238 242 255 / var(--tw-bg-opacity, 1));
  --tw-text-opacity: 1;
  color: rgb(79 110 247 / var(--tw-text-opacity, 1));
}

:global(.dashboard-common-segment-item-4) {
  --tw-text-opacity: 1;
  color: rgb(102 112 133 / var(--tw-text-opacity, 1));
}

:global(.dashboard-common-segment-item-4:hover) {
  --tw-text-opacity: 1;
  color: rgb(16 24 40 / var(--tw-text-opacity, 1));
}

:where(.dashboard-common-header):is(.dashboard-common-header) {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  column-gap: 0.75rem;
  row-gap: 0.5rem;
}

:global(.dashboard-common-section-2) {
  min-width: 0px;
}

:where(.dashboard-common-row):is(.dashboard-common-row) {
  display: flex;
  min-width: 0px;
  flex-wrap: wrap;
  align-items: center;
  column-gap: 0.625rem;
  row-gap: 0.25rem;
}

:where(.dashboard-common-heading):is(.dashboard-common-heading) {
  font-size: 22px;
  font-weight: 650;
  line-height: 1.75rem;
  letter-spacing: -0.01em;
  --tw-text-opacity: 1;
  color: rgb(16 24 40 / var(--tw-text-opacity, 1));
}

:where(.dashboard-common-label):is(.dashboard-common-label) {
  border-radius: 0.375rem;
  --tw-bg-opacity: 1;
  background-color: rgb(238 242 255 / var(--tw-bg-opacity, 1));
  padding-left: 0.5rem;
  padding-right: 0.5rem;
  padding-top: 0.125rem;
  padding-bottom: 0.125rem;
  font-size: 0.75rem;
  font-weight: 500;
  line-height: 1.25rem;
  --tw-text-opacity: 1;
  color: rgb(64 95 232 / var(--tw-text-opacity, 1));
}

:where(.dashboard-common-row-2):is(.dashboard-common-row-2) {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.75rem;
}

:where(.dashboard-common-label-2):is(.dashboard-common-label-2) {
  display: flex;
  align-items: center;
  gap: 0.375rem;
  font-size: 0.75rem;
  line-height: 1rem;
  --tw-text-opacity: 1;
  color: rgb(152 162 179 / var(--tw-text-opacity, 1));
}

:where(.dashboard-common-button):is(.dashboard-common-button) {
  height: 2rem;
  width: 2rem;
  border-radius: 0.5rem;
  --tw-border-opacity: 1;
  border-color: rgb(234 236 240 / var(--tw-border-opacity, 1));
  --tw-bg-opacity: 1;
  background-color: rgb(255 255 255 / var(--tw-bg-opacity, 1));
  --tw-text-opacity: 1;
  color: rgb(102 112 133 / var(--tw-text-opacity, 1));
}

:where(.dashboard-common-button):is(.dashboard-common-button):hover {
  --tw-border-opacity: 1;
  border-color: rgb(217 221 231 / var(--tw-border-opacity, 1));
  --tw-text-opacity: 1;
  color: rgb(16 24 40 / var(--tw-text-opacity, 1));
}

:where(.dashboard-common-refresh-cw):is(.dashboard-common-refresh-cw) {
  height: 1rem;
  width: 1rem;
}

:global(.dashboard-common-dash-card) {
  min-height: 108px;
  padding: 1rem;
}

:global(.dashboard-common-row-3) {
  display: flex;
  gap: 0.75rem;
}

:global(.dashboard-common-marker) {
  margin-top: 0.125rem;
  display: flex;
  height: 2.25rem;
  width: 2.25rem;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border-radius: 10px;
}

:global(.dashboard-common-section-3) {
  min-width: 0px;
  flex: 1 1 0%;
}

:global(.dashboard-common-text) {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 13px;
  line-height: 1.25rem;
  --tw-text-opacity: 1;
  color: rgb(102 112 133 / var(--tw-text-opacity, 1));
}

:global(.dashboard-common-row-4) {
  margin-top: 0.25rem;
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  column-gap: 0.5rem;
}

:global(.dashboard-common-text-2) {
  font-size: 30px;
  font-weight: 600;
  line-height: 2rem;
  letter-spacing: -0.02em;
  --tw-text-opacity: 1;
  color: rgb(16 24 40 / var(--tw-text-opacity, 1));
}

:global(.dashboard-common-label-3) {
  --tw-text-opacity: 1;
  color: rgb(176 184 196 / var(--tw-text-opacity, 1));
}

:global(.dashboard-common-label-4) {
  min-width: 0px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 0.75rem;
  line-height: 1rem;
  --tw-text-opacity: 1;
  color: rgb(152 162 179 / var(--tw-text-opacity, 1));
}

:global(.dashboard-common-section-4) {
  margin-top: 0.25rem;
  display: flex;
  min-height: 1rem;
  align-items: center;
  font-size: 0.75rem;
  line-height: 1rem;
}

:global(.dashboard-common-marker-2) {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 0.25rem;
}

:global(.dashboard-common-trending-up) {
  height: 0.875rem;
  width: 0.875rem;
}

:global(.dashboard-common-label-5) {
  font-weight: 500;
  --tw-numeric-spacing: tabular-nums;
  font-variant-numeric: var(--tw-ordinal) var(--tw-slashed-zero) var(--tw-numeric-figure) var(--tw-numeric-spacing) var(--tw-numeric-fraction);
}

:global(.dashboard-common-label-6) {
  --tw-text-opacity: 1;
  color: rgb(152 162 179 / var(--tw-text-opacity, 1));
}

:global(.dashboard-common-grid) {
  display: grid;
  gap: 1rem;
}

:global(.dashboard-common-users) {
  height: 18px;
  width: 18px;
}

:global(.dashboard-common-section-5) {
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.875rem;
  line-height: 1.25rem;
  --tw-text-opacity: 1;
  color: rgb(152 162 179 / var(--tw-text-opacity, 1));
}

:global(.dashboard-common-dash-card-2) {
  display: flex;
  min-height: 268px;
  flex-direction: column;
}

:global(.dashboard-common-row-5) {
  margin-bottom: 0.5rem;
  margin-top: 0.375rem;
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  column-gap: 1rem;
  row-gap: 0.375rem;
}

:global(.dashboard-common-text-3) {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 0.75rem;
  line-height: 1rem;
  --tw-text-opacity: 1;
  color: rgb(102 112 133 / var(--tw-text-opacity, 1));
}

:global(.dashboard-common-row-6) {
  margin-top: 0.125rem;
  display: flex;
  align-items: flex-end;
  gap: 0.5rem;
}

:global(.dashboard-common-label-7) {
  font-size: 30px;
  font-weight: 600;
  line-height: 2.25rem;
  letter-spacing: -0.02em;
  --tw-text-opacity: 1;
  color: rgb(16 24 40 / var(--tw-text-opacity, 1));
}

:global(.dashboard-common-label-8) {
  padding-bottom: 0.375rem;
  font-size: 0.75rem;
  line-height: 1rem;
  --tw-text-opacity: 1;
  color: rgb(152 162 179 / var(--tw-text-opacity, 1));
}

:global(.dashboard-common-label-9) {
  margin-bottom: 0.25rem;
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  gap: 0.125rem;
  border-radius: 9999px;
  padding-left: 0.375rem;
  padding-right: 0.375rem;
  padding-top: 0.125rem;
  padding-bottom: 0.125rem;
  font-size: 0.75rem;
  line-height: 1rem;
  font-weight: 500;
  --tw-numeric-spacing: tabular-nums;
  font-variant-numeric: var(--tw-ordinal) var(--tw-slashed-zero) var(--tw-numeric-figure) var(--tw-numeric-spacing) var(--tw-numeric-fraction);
}

:global(.dashboard-common-label-10) {
  --tw-bg-opacity: 1;
  background-color: rgb(236 253 245 / var(--tw-bg-opacity, 1));
  --tw-text-opacity: 1;
  color: rgb(4 120 87 / var(--tw-text-opacity, 1));
}

:global(.dashboard-common-label-11) {
  --tw-bg-opacity: 1;
  background-color: rgb(254 242 242 / var(--tw-bg-opacity, 1));
  --tw-text-opacity: 1;
  color: rgb(220 38 38 / var(--tw-text-opacity, 1));
}

:global(.dashboard-common-trending-up-2) {
  height: 0.75rem;
  width: 0.75rem;
}

:global(.dashboard-common-chart-legend) {
  padding-bottom: 0.375rem;
}

@media (prefers-reduced-motion: no-preference) {
  :global(.dashboard-common-section) {
    animation: pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite;
  }
}

@media (prefers-reduced-motion: no-preference) {
  :where(.dashboard-common-refresh-cw-2):is(.dashboard-common-refresh-cw-2) {
    animation: spin 1s linear infinite;
  }
}

@keyframes pulse {
        50% {
            opacity: .5
        }
    }

@keyframes spin {
        to {
            transform: rotate(360deg)
        }
    }

:global(.dashboard-kpi-change-positive) {
  color: #047857;
}

:global(.dashboard-kpi-change-negative) {
  color: #dc2626;
}

:global(.dashboard-traffic-plot-fluid) {
  height: 100%;
}

:global(.dashboard-traffic-plot-fixed) {
  height: 140px;
}
</style>
