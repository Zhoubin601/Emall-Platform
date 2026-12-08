<script lang="ts">
import {
  createVNode,
  createTextVNode,
  useId,
  defineComponent,
  computed,
  shallowRef,
  type CSSProperties
} from "vue";
import { refSetter, mountEffect } from "@/composables/component";
import { cn } from "@/lib/utils";
import { VIZ_COLORS } from "./vizTokens";
export type TrendPoint = {
  ts: number;
  value: number;
};
export type ChartTone =
  "primary" | "secondary" | "success" | "warning" | "danger" | "neutral" | "reference";
export type TrendSeries = {
  name: string;
  data: TrendPoint[];
  /**
   * tone 同时决定这条序列在图上的分量：reference 一档是参照物，
   * 线更细、不铺面积、不标点、压在主序列下面。不另设 lineStyle 开关表达同一件事：
   * 两个旋钮编码同一个意思就允许它们互相矛盾（一条 primary 的虚线是什么意思？），所以只留 tone
   */
  tone?: ChartTone;
  /**
   * 这条序列画成柱还是线。柱只给「一个桶就是一段独立时间里的量」的序列用——
   * 柱子的高度是可以互相比长短的，而折线的斜率暗示两点之间有连续变化。
   * 同一张图里只要有一条柱，横轴就从"点落在刻度上"改成"每个桶占一格"，线也跟着落到格心
   */
  kind?: "line" | "bar";
};
export type ChartYAxisType = "number" | "percent" | "duration";
export type ChartXAxisMode = "date" | "hour";
export type ChartThreshold = {
  value: number;
  label?: string;
  tone?: "warning" | "critical" | "info";
};
interface SimpleLineChartProps {
  series: TrendSeries[];
  height?: number;
  yAxisType?: ChartYAxisType;
  xAxisMode?: ChartXAxisMode;
  thresholds?: ChartThreshold[];
  theme?: "light" | "dark";
  yAxisTickCount?: number;
  /** 关掉图内图例，改由调用方用 ChartLegend 摆到自己的读数行里 */
  showLegend?: boolean;
  /**
   * 图高跟着容器走，height 退化为下限。
   * 开了它容器就绝对定位铺满父级，父级必须是 relative 且自己有确定高度——
   * 图不再把自己的高算进父级的内容高，否则「量到多高就画多高」会反过来改父级的高
   */
  fillHeight?: boolean;
  /**
   * 给主序列铺一层向下渐隐的面积。
   * 参照序列不受它管：折线形态下不铺（两层半透明叠着就分不出谁在上），
   * 底槽形态下的填充是这条序列的画法本身，不是这个开关加的装饰
   */
  showArea?: boolean;
}

/**
 * 参照序列（上周期）。它与当前周期的区别压在色、线宽与画法上，不用虚线：
 * 虚线是把一条连续的线切成一串短横，读者的眼睛会挨个去接那些断点，
 * 于是整条线看起来是"拼出来的"而不是"走出来的"
 */
const isReferenceSeries = (item: TrendSeries) => item.tone === "reference";

/** 参照物上沿 2px：比主序列的 2.5 细一档，主次不会反过来 */
const REFERENCE_STROKE_WIDTH = 2;

/**
 * 底槽填充。参照色对白底本来就只有 1.74:1，铺成整块再压到实色，网格线就全被吃掉了；
 * 0.45 是"看得出是一块地形、网格还透得过来"的那一档，读数仍由上沿那条线给
 */
const TROUGH_FILL_OPACITY = 0.45;

/** 非 0 的桶保底画出这么高的柱：1.5px 在 1x 屏上还剩得下一道看得见的边 */
const MIN_BAR_HEIGHT = 1.5;

/**
 * 参照物画成底槽还是折线，跟着横轴的坐标制走，不另开开关：
 * 底槽和阶梯都以"一个读数占满一格"为前提，而这个前提正是有柱时横轴的语义。
 * 点制坐标下（响应时间那类逐时刻的量）没有"一格"可言，参照物就还是一条线。
 * 图与图例共用这一个判据，否则两处会各自画成一种样子
 */
const hasBarSeries = (series: TrendSeries[]) => series.some((item) => item.kind === "bar");

/** reference 不进轮转：它是刻意压低的参照色，只能显式指定，不能被自动分配到某条主序列上。 */
const FALLBACK_TONES: ChartTone[] = [
  "primary",
  "success",
  "warning",
  "danger",
  "secondary",
  "neutral"
];
const CHART_COLOR_VARS: CSSProperties = {
  ["--chart-primary" as string]: VIZ_COLORS.accent,
  ["--chart-secondary" as string]: VIZ_COLORS.accentAlt,
  ["--chart-success" as string]: VIZ_COLORS.good,
  ["--chart-warning" as string]: VIZ_COLORS.warning,
  ["--chart-danger" as string]: VIZ_COLORS.critical,
  ["--chart-neutral" as string]: VIZ_COLORS.neutral,
  ["--chart-reference" as string]: VIZ_COLORS.reference
};
const TONE_STROKE: Record<ChartTone, string> = {
  primary: "var(--chart-primary)",
  secondary: "var(--chart-secondary)",
  success: "var(--chart-success)",
  warning: "var(--chart-warning)",
  danger: "var(--chart-danger)",
  neutral: "var(--chart-neutral)",
  reference: "var(--chart-reference)"
};
const CHART_THEME = {
  light: {
    grid: "#EEF0F4",
    axis: "#E4E7EC",
    label: "#98A2B3",
    legend: "#667085",
    hoverLine: "#98A2B3",
    pointStroke: "#ffffff",
    tooltipBg: "rgba(255,255,255,0.97)",
    tooltipBorder: "#EAECF0",
    tooltipText: "#101828",
    tooltipSecondary: "#667085"
  },
  dark: {
    grid: "rgba(148,163,184,0.12)",
    axis: "rgba(148,163,184,0.35)",
    label: "#64748b",
    legend: "#94a3b8",
    hoverLine: "rgba(148,163,184,0.45)",
    pointStroke: "#0f172a",
    tooltipBg: "rgba(15,23,42,0.95)",
    tooltipBorder: "rgba(71,85,105,0.65)",
    tooltipText: "#e2e8f0",
    tooltipSecondary: "#94a3b8"
  }
} as const;
const DEFAULT_HEIGHT = 220;

/**
 * 图例单拎出来，是为了让调用方能把它摆进自己的读数行——那一行本来就有空位，
 * 而图内图例会在图上方再占一行高。样片照抄图上的画法（柱给柱、线给线、粗细也照搬），
 * 否则「当前周期」和「上周期」在图例上长得一模一样。
 * CHART_COLOR_VARS 得跟着一起挂：色值是 var(--chart-*)，离开图表容器就没人定义了。
 */
export const ChartLegend = defineComponent(
  (componentProps: { series: TrendSeries[]; className?: string; style?: CSSProperties }) => {
    return () => {
      if (componentProps.series.length < 2) return null;
      return createVNode(
        "div",
        {
          class: cn("simple-line-chart-row", componentProps.className),
          style: {
            ...CHART_COLOR_VARS,
            color: CHART_THEME.light.legend,
            ...componentProps.style
          }
        },
        [
          componentProps.series.map((item) => {
            const color = TONE_STROKE[item.tone || "primary"];
            const reference = isReferenceSeries(item);
            if (reference && hasBarSeries(componentProps.series)) {
              return createVNode(
                "div",
                {
                  key: item.name,
                  class: "simple-line-chart-row-2"
                },
                [
                  createVNode(
                    "svg",
                    {
                      width: "18",
                      height: "10",
                      viewBox: "0 0 18 10",
                      "aria-hidden": true,
                      class: "simple-line-chart-svg"
                    },
                    [
                      createVNode(
                        "rect",
                        {
                          x: "0",
                          y: "3",
                          width: "18",
                          height: "7",
                          fill: color,
                          opacity: TROUGH_FILL_OPACITY
                        },
                        null
                      ),
                      createVNode(
                        "line",
                        {
                          x1: "0",
                          y1: "4",
                          x2: "18",
                          y2: "4",
                          stroke: color,
                          "stroke-width": REFERENCE_STROKE_WIDTH
                        },
                        null
                      )
                    ]
                  ),
                  createVNode("span", null, [item.name])
                ]
              );
            }
            if (item.kind === "bar") {
              return createVNode(
                "div",
                {
                  key: item.name,
                  class: "simple-line-chart-row-2"
                },
                [
                  createVNode(
                    "svg",
                    {
                      width: "18",
                      height: "10",
                      viewBox: "0 0 18 10",
                      "aria-hidden": true,
                      class: "simple-line-chart-svg"
                    },
                    [
                      createVNode(
                        "rect",
                        {
                          x: "1",
                          y: "3",
                          width: "4",
                          height: "7",
                          rx: "1",
                          fill: color
                        },
                        null
                      ),
                      createVNode(
                        "rect",
                        {
                          x: "7",
                          y: "0.5",
                          width: "4",
                          height: "9.5",
                          rx: "1",
                          fill: color
                        },
                        null
                      ),
                      createVNode(
                        "rect",
                        {
                          x: "13",
                          y: "4.5",
                          width: "4",
                          height: "5.5",
                          rx: "1",
                          fill: color
                        },
                        null
                      )
                    ]
                  ),
                  createVNode("span", null, [item.name])
                ]
              );
            }
            return createVNode(
              "div",
              {
                key: item.name,
                class: "simple-line-chart-row-2"
              },
              [
                createVNode(
                  "svg",
                  {
                    width: "18",
                    height: "10",
                    viewBox: "0 0 18 10",
                    "aria-hidden": true,
                    class: "simple-line-chart-svg"
                  },
                  [
                    createVNode(
                      "line",
                      {
                        x1: "0",
                        y1: "5",
                        x2: "18",
                        y2: "5",
                        stroke: color,
                        "stroke-width": reference ? REFERENCE_STROKE_WIDTH : 2.5,
                        "stroke-linecap": "round"
                      },
                      null
                    ),
                    reference
                      ? null
                      : createVNode(
                          "circle",
                          {
                            cx: "9",
                            cy: "5",
                            r: "3",
                            fill: color,
                            stroke: CHART_THEME.light.pointStroke,
                            "stroke-width": 1.5
                          },
                          null
                        )
                  ]
                ),
                createVNode("span", null, [item.name])
              ]
            );
          })
        ]
      );
    };
  },
  {
    name: "ChartLegend",
    inheritAttrs: false,
    props: ["series", "className", "style"]
  }
);

/*
 * 千位只加分隔号不缩写：读者要拿 y 轴刻度去比对折线上的点，而 1.5K 把 1500 和 1549 印成同一个数。
 * 到百万才转 M——「1,250,000」比刻度栏还宽
 */
const formatCompactNumber = (value: number) => {
  if (Math.abs(value) >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (Math.abs(value) >= 1_000) return Math.round(value).toLocaleString("en-US");
  return `${Math.round(value * 10) / 10}`;
};
const formatDuration = (ms: number) => {
  if (ms < 1000) return `${Math.round(ms)}ms`;
  if (ms < 60_000) return `${(ms / 1000).toFixed(1)}s`;
  const minutes = Math.floor(ms / 60_000);
  const seconds = ((ms % 60_000) / 1000).toFixed(1);
  return `${minutes}m${seconds}s`;
};
const formatYAxisValue = (value: number, yAxisType: ChartYAxisType) => {
  if (yAxisType === "percent") {
    return `${(Math.round(value * 10) / 10).toFixed(1)}%`;
  }
  if (yAxisType === "duration") {
    return formatDuration(value);
  }
  return formatCompactNumber(value);
};
const formatXAxisValue = (ts: number, mode: ChartXAxisMode, includeDate = false) => {
  const date = new Date(ts);
  if (mode === "hour") {
    if (includeDate) {
      return date.toLocaleString("zh-CN", {
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false
      });
    }
    return date.toLocaleTimeString("zh-CN", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false
    });
  }
  return date.toLocaleDateString("zh-CN", {
    month: "2-digit",
    day: "2-digit"
  });
};
const formatTooltipTime = (ts: number, mode: ChartXAxisMode) => {
  const date = new Date(ts);
  if (mode === "hour") {
    return date.toLocaleString("zh-CN", {
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false
    });
  }
  return date.toLocaleDateString("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  });
};
const getNiceStep = (roughStep: number) => {
  if (!Number.isFinite(roughStep) || roughStep <= 0) return 1;
  const magnitude = 10 ** Math.floor(Math.log10(roughStep));
  const normalized = roughStep / magnitude;
  if (normalized <= 1) return magnitude;
  if (normalized <= 2) return 2 * magnitude;
  if (normalized <= 5) return 5 * magnitude;
  return 10 * magnitude;
};
type PlotPoint = {
  x: number;
  y: number;
  ts: number;
  value: number;
};

/**
 * 平滑折线。切线取中心差分（Catmull-Rom），控制点夹两道，落成三次贝塞尔。
 *
 * 要紧的是「夹在哪一层」。逐段夹（Fritsch-Carlson 那套单调性保形）不能用：
 * 一个点只要比两侧都高或都低，它的切线就必须归零，曲线经过这个点时是水平的。
 * 而真实流量几乎每个点都是局部高低点，于是整条线成了「平一下、荡一下、再平一下」的重复贴片，
 * 每个节点顶着一小段平顶，看着僵硬，换插值公式动不了它
 * （中心差分换调和平均实测只差 0.1px，因为归零发生在夹限那一步，不在求平均那一步）。
 *
 * 所以夹限不是「一律不许越过本段」，而是「最多越过本段落差的一半」：
 * 三次贝塞尔落在四个控制点的凸包内，两个端点本就是真实读数，控制点的活动范围就是曲线的活动范围。
 * 按本段自己的落差给余量有个要紧的副作用——平段的落差是 0，余量也就是 0，
 * 一段本来平着的数据不会因为隔壁有个尖峰就提前拱起来（Catmull-Rom 的老毛病），
 * 而有涨跌的那些段才拿得到余量，局部峰谷于是圆得过来。
 * 外面再套一层全序列的最高最低读数：无论怎么圆滑，曲线高不过这条线自己的最大值、
 * 也低不过最小值，柱图基线恒为 0 所以更不会拱成负数。越过局部峰的那一点点是圆滑的代价，
 * 该点的真实读数由画在上面的标记钉住
 */
const buildSmoothPath = (points: PlotPoint[]) => {
  if (points.length === 0) return "";
  if (points.length === 1) {
    const p = points[0];
    return `M${p.x.toFixed(2)} ${p.y.toFixed(2)}`;
  }
  const x = points.map((point) => point.x);
  const y = points.map((point) => point.y);
  const segmentCount = points.length - 1;
  const dx = new Array<number>(segmentCount);
  const delta = new Array<number>(segmentCount);
  for (let i = 0; i < segmentCount; i += 1) {
    const span = x[i + 1] - x[i];
    dx[i] = span;
    delta[i] = span <= 0 ? 0 : (y[i + 1] - y[i]) / span;
  }

  // 全序列的纵向边界，是控制点无论如何都出不去的那一层
  const yTop = Math.min(...y);
  const yBottom = Math.max(...y);
  /** 余量按本段自己的落差给：平段没有余量，涨跌大的段余量也大 */
  const clampY = (value: number, from: number, to: number) => {
    if (!Number.isFinite(value)) return from;
    const pad = Math.abs(to - from) / 2;
    const low = Math.max(yTop, Math.min(from, to) - pad);
    const high = Math.min(yBottom, Math.max(from, to) + pad);
    return Math.min(high, Math.max(low, value));
  };
  const slope = new Array<number>(points.length).fill(0);
  for (let i = 1; i < points.length - 1; i += 1) {
    const span = x[i + 1] - x[i - 1];
    slope[i] = span <= 0 ? 0 : (y[i + 1] - y[i - 1]) / span;
  }

  /*
   * 端点用三点外推（Fritsch-Butland）而不是直接取首段斜率：取首段斜率等于让曲线
   * 以直线出发，第一段就没有弧。外推值可能偏大，但控制点最后还要过 clampY 那一关
   */
  if (segmentCount >= 2) {
    const last = points.length - 1;
    slope[0] = (3 * delta[0] - slope[1]) / 2;
    slope[last] = (3 * delta[segmentCount - 1] - slope[last - 1]) / 2;
  } else {
    slope[0] = Number.isFinite(delta[0]) ? delta[0] : 0;
    slope[1] = slope[0];
  }
  let path = `M${x[0].toFixed(2)} ${y[0].toFixed(2)}`;
  for (let i = 0; i < segmentCount; i += 1) {
    const span = dx[i];
    if (!Number.isFinite(span) || span <= 0) {
      path += ` L${x[i + 1].toFixed(2)} ${y[i + 1].toFixed(2)}`;
      continue;
    }
    const c1x = x[i] + span / 3;
    const c1y = clampY(y[i] + (slope[i] * span) / 3, y[i], y[i + 1]);
    const c2x = x[i + 1] - span / 3;
    const c2y = clampY(y[i + 1] - (slope[i + 1] * span) / 3, y[i], y[i + 1]);
    path += ` C${c1x.toFixed(2)} ${c1y.toFixed(2)} ${c2x.toFixed(2)} ${c2y.toFixed(2)} ${x[i + 1].toFixed(2)} ${y[i + 1].toFixed(2)}`;
  }
  return path;
};

/**
 * 阶梯路径：每个读数占满自己那一格，格与格之间垂直跳变，格内是一段平的。
 *
 * 参照序列与当前周期读的是同一个按桶计数的量——一根柱就是那一天发生的量，
 * 两天之间并没有过渡值。平滑曲线却必须在两个读数之间画出一段斜坡，
 * 点稀且落差大时（0 → 497 这种阶跃）那段斜坡会鼓成一个谁都没测过的包，
 * 于是整条线读起来像一条波浪而不像数据。阶梯不插值，画出来的每一段都是真读数。
 *
 * 相邻两格的边界重合（右边缘 = 下一格左边缘），垂直段是接上去时自然出现的，不用另画。
 * 缺数据的区间由外面的 segments 切开，各段独立成路径，不会跨着缺口连成一条
 */
const buildStepPath = (points: PlotPoint[], halfBand: number) => {
  if (points.length === 0) return "";
  const commands: string[] = [];
  points.forEach((point, index) => {
    const left = (point.x - halfBand).toFixed(2);
    const right = (point.x + halfBand).toFixed(2);
    const y = point.y.toFixed(2);
    commands.push(`${index === 0 ? "M" : "L"}${left} ${y}`, `L${right} ${y}`);
  });
  return commands.join(" ");
};

/** 阶梯落到基线闭合成底槽。沿用上沿那条路径，另算一条会让填充边缘与上沿脱开一两像素 */
const buildStepAreaPath = (points: PlotPoint[], halfBand: number, baseline: number) => {
  if (points.length === 0) return "";
  const left = (points[0].x - halfBand).toFixed(2);
  const right = (points[points.length - 1].x + halfBand).toFixed(2);
  return `${buildStepPath(points, halfBand)} L${right} ${baseline.toFixed(2)} L${left} ${baseline.toFixed(2)} Z`;
};

/**
 * 只圆上面两角的柱。整根 rect 加 rx 时底边也会跟着圆，柱脚就与基线脱开一道弯，
 * 四根柱并排时那四道弯连成一排小括号，比柱子本身更抢眼。
 * 圆角还要同时被半宽和柱高夹住：矮柱（值接近 0）给 3px 圆角会把柱子画成一颗药丸
 */
const buildBarPath = (x: number, y: number, width: number, barHeight: number, corner: number) => {
  const r = Math.max(0, Math.min(corner, width / 2, barHeight));
  const bottom = y + barHeight;
  return [
    `M${x.toFixed(2)} ${bottom.toFixed(2)}`,
    `L${x.toFixed(2)} ${(y + r).toFixed(2)}`,
    `Q${x.toFixed(2)} ${y.toFixed(2)} ${(x + r).toFixed(2)} ${y.toFixed(2)}`,
    `L${(x + width - r).toFixed(2)} ${y.toFixed(2)}`,
    `Q${(x + width).toFixed(2)} ${y.toFixed(2)} ${(x + width).toFixed(2)} ${(y + r).toFixed(2)}`,
    `L${(x + width).toFixed(2)} ${bottom.toFixed(2)}`,
    "Z"
  ].join(" ");
};
const getThresholdToneColor = (tone?: ChartThreshold["tone"]) => {
  if (tone === "critical") return VIZ_COLORS.critical;
  if (tone === "warning") return VIZ_COLORS.warning;
  return VIZ_COLORS.accent;
};
const buildYAxisTicks = (
  minValue: number,
  maxValue: number,
  yAxisType: ChartYAxisType,
  yAxisTickCount: number
) => {
  if (yAxisType === "percent") {
    const step = 100 / Math.max(yAxisTickCount, 1);
    return Array.from(
      {
        length: yAxisTickCount + 1
      },
      (_, index) => Math.round((100 - index * step) * 10) / 10
    );
  }
  const segmentCount = Math.max(yAxisTickCount, 2);
  const range = Math.max(maxValue - minValue, 1);
  const step = getNiceStep(range / segmentCount);
  const tickMin = Math.floor(minValue / step) * step;
  const tickMax = Math.ceil(maxValue / step) * step;
  const ticks: number[] = [];
  const maxTicks = segmentCount + 2;
  for (let cursor = tickMax; cursor >= tickMin - step / 2; cursor -= step) {
    ticks.push(Number(cursor.toFixed(6)));
    if (ticks.length > maxTicks) break;
  }
  if (ticks.length < 2) {
    return [tickMax, tickMin];
  }
  return ticks;
};
export const SimpleLineChart = defineComponent(
  (componentProps: SimpleLineChartProps) => {
    // 同一页可以并排放好几张图，渐变 id 必须逐实例唯一，否则后挂载的那张会把前一张的填充抢走
    const gradientPrefix = useId().replace(/:/g, "");
    const containerRef = shallowRef<HTMLDivElement | null>(null);
    const width = shallowRef(0),
      setWidth = refSetter(width);
    const boxHeight = shallowRef(0),
      setBoxHeight = refSetter(boxHeight);
    const hoverIndex = shallowRef<number | null>(null),
      setHoverIndex = refSetter(hoverIndex);
    const hoverPosition = shallowRef<{
        x: number;
        y: number;
      } | null>(null),
      setHoverPosition = refSetter(hoverPosition);
    const normalizedSeries = computed(() => {
      return componentProps.series.map((item, index) => ({
        ...item,
        tone: item.tone || FALLBACK_TONES[index % FALLBACK_TONES.length]
      }));
    });
    const xValues = computed(() => {
      const values = new Set<number>();
      normalizedSeries.value.forEach((item) => {
        item.data.forEach((point) => values.add(point.ts));
      });
      return Array.from(values).sort((a, b) => a - b);
    });
    const hasData = computed(() => xValues.value.length > 0);
    const hasBars = computed(() => hasBarSeries(normalizedSeries.value));
    const pointMaps = computed(() => {
      return normalizedSeries.value.map((item) => {
        const map = new Map<number, number>();
        item.data.forEach((point) => map.set(point.ts, point.value));
        return map;
      });
    });
    const values = computed(() => {
      const lineValues = pointMaps.value
        .flatMap((map) => Array.from(map.values()))
        .filter((value) => Number.isFinite(value));
      const thresholdValues = (
        componentProps.thresholds === undefined ? [] : componentProps.thresholds
      )
        .map((item) => item.value)
        .filter((value) => Number.isFinite(value));
      return [...lineValues, ...thresholdValues];
    });
    const _memo = computed(() => {
      if (!values.value.length) {
        return {
          minValue: 0,
          maxValue:
            (componentProps.yAxisType === undefined ? "number" : componentProps.yAxisType) ===
            "percent"
              ? 100
              : 1
        };
      }
      let min = Math.min(...values.value);
      let max = Math.max(...values.value);
      if (
        (componentProps.yAxisType === undefined ? "number" : componentProps.yAxisType) === "percent"
      ) {
        min = Math.min(0, min);
        max = Math.max(100, max);
      }
      if (
        (componentProps.yAxisType === undefined ? "number" : componentProps.yAxisType) ===
        "duration"
      ) {
        min = Math.min(0, min);
      }
      /*
       * 有柱就必须从 0 起：柱子是拿高度当读数的，轴底截在 100 时，120 与 140 会画成 1:2 的两根柱。
       * 折线没有这个问题——它读的是走势，所以只在这一种情况下放弃"贴着数据取轴"的省空间做法
       */
      if (hasBars.value) {
        min = Math.min(0, min);
      }
      if (min === max) {
        max = min + 1;
      }
      return {
        minValue: min,
        maxValue: max
      };
    });
    const yTicks = computed(() => {
      return buildYAxisTicks(
        _memo.value.minValue,
        _memo.value.maxValue,
        componentProps.yAxisType === undefined ? "number" : componentProps.yAxisType,
        componentProps.yAxisTickCount === undefined ? 4 : componentProps.yAxisTickCount
      );
    });
    const yAxisTop = computed(() => yTicks.value[0] ?? _memo.value.maxValue);
    const yAxisBottom = computed(
      () => yTicks.value[yTicks.value.length - 1] ?? _memo.value.minValue
    );
    const showDateOnHourAxis = computed(() => {
      if (
        (componentProps.xAxisMode === undefined ? "date" : componentProps.xAxisMode) !== "hour" ||
        xValues.value.length <= 1
      )
        return false;
      const firstDate = new Date(xValues.value[0]).toDateString();
      const lastDate = new Date(xValues.value[xValues.value.length - 1]).toDateString();
      const uniqueClock = new Set(
        xValues.value.map((ts) => {
          const date = new Date(ts);
          return `${date.getHours()}-${date.getMinutes()}`;
        })
      ).size;
      return firstDate !== lastDate && uniqueClock <= 2;
    });
    const noDataColor = computed(() =>
      (componentProps.theme === undefined ? "light" : componentProps.theme) === "dark"
        ? "#64748b"
        : "#94a3b8"
    );
    mountEffect(() => {
      const element = containerRef.value;
      if (!element) return;
      const update = () => {
        setWidth(element.clientWidth);
        setBoxHeight(element.clientHeight);
      };
      update();
      if (typeof ResizeObserver === "undefined") {
        window.addEventListener("resize", update);
        return () => window.removeEventListener("resize", update);
      }
      const observer = new ResizeObserver(() => update());
      observer.observe(element);
      return () => observer.disconnect();
    });
    return () => {
      if (!hasData.value) {
        return createVNode(
          "div",
          {
            class: cn(
              "simple-line-chart-section",
              // 这条分支在容器外提前返回，拿不到 fillHeight 的绝对定位，只能自己撑满调用方的盒子
              (componentProps.fillHeight === undefined ? false : componentProps.fillHeight)
                ? "simple-line-chart-section-2"
                : "simple-line-chart-section-3"
            ),
            style: {
              color: noDataColor.value
            }
          },
          [createTextVNode("暂无数据")]
        );
      }
      const outerWidth = computed(() => Math.max(width.value, 320));
      // height 在 fillHeight 下是下限：屏幕不够高时仍按调用方给的配额画
      const outerHeight = computed(() =>
        (componentProps.fillHeight === undefined ? false : componentProps.fillHeight)
          ? Math.max(
              boxHeight.value,
              componentProps.height === undefined ? DEFAULT_HEIGHT : componentProps.height
            )
          : componentProps.height === undefined
            ? DEFAULT_HEIGHT
            : componentProps.height
      );
      // 左边距按最宽的 y 刻度（percent 轴的「100.0%」，12px 下约 40px）留，再多就是白吃绘图区
      const margin = {
        top: 10,
        right: 12,
        bottom: 30,
        left: 52
      };
      const innerWidth = computed(() => Math.max(outerWidth.value - margin.left - margin.right, 1));
      const innerHeight = computed(() =>
        Math.max(outerHeight.value - margin.top - margin.bottom, 1)
      );
      const xIndexMap = new Map<number, number>();
      xValues.value.forEach((ts, index) => xIndexMap.set(ts, index));

      /*
       * 有柱时横轴换成"每个桶占一格、点落在格心"：柱是有宽度的，让它对齐端点的话，
       * 首末两根会各有一半画到绘图区外面去。折线跟着一起落到格心——两种坐标混用，
       * 上周期那条线就会整体偏出半格，读者会以为它比当前周期早了半个桶
       */
      const band = computed(() => innerWidth.value / Math.max(xValues.value.length, 1));
      const xAt = (index: number) => {
        if (hasBars.value) {
          return margin.left + (index + 0.5) * band.value;
        }
        if (xValues.value.length <= 1) {
          return margin.left + innerWidth.value / 2;
        }
        return margin.left + (index / (xValues.value.length - 1)) * innerWidth.value;
      };

      /*
       * 柱宽取格距的一半，上限 44：7 天窗口在整幅宽的卡里一格有 190 多，不封顶柱子会画成近百像素的方块，
       * 那时读者比的是色块面积不是柱高；下限 2 是 30 天窗口挤到最窄卡时还看得见一根柱
       */
      const barWidth = computed(() => Math.max(2, Math.min(band.value * 0.5, 44)));
      const yAt = (value: number) => {
        const denominator = Math.max(yAxisTop.value - yAxisBottom.value, 1);
        const ratio = (value - yAxisBottom.value) / denominator;
        return margin.top + (1 - ratio) * innerHeight.value;
      };

      // 上限 8 是给 7 天窗口留的：它一共 8 个点，上限比点数小就得跳着标，日期看起来像少了几天。
      // 但刻度数还得跟着可用宽度走，固定 8 个在小倍数图里会挤成两两一对
      const xLabelPitch = computed(() => (showDateOnHourAxis.value ? 104 : 60));
      const xTickCount = computed(() =>
        Math.max(
          2,
          Math.min(
            showDateOnHourAxis.value ? 4 : 8,
            xValues.value.length,
            Math.floor(innerWidth.value / xLabelPitch.value) + 1
          )
        )
      );
      // 从末点向前按固定步长取：最新的点必然有标签，且刻度间距处处相等。
      // 按首末两端插值再四舍五入会得到 1、2、1、2 的错落间距，标签就会看起来两两成对。
      const xStride = computed(() =>
        Math.max(1, Math.ceil((xValues.value.length - 1) / Math.max(xTickCount.value - 1, 1)))
      );
      const xTickIndexes: number[] = [];
      for (let index = xValues.value.length - 1; index >= 0; index -= xStride.value) {
        xTickIndexes.unshift(index);
      }
      const activeTs = hoverIndex.value !== null ? xValues.value[hoverIndex.value] : null;
      const onMouseMove = (event: MouseEvent) => {
        if (!(event.currentTarget instanceof SVGRectElement)) return;
        const svgRect = event.currentTarget.ownerSVGElement?.getBoundingClientRect();
        if (!svgRect) return;
        const x = event.clientX - svgRect.left;
        const clampedX = Math.min(Math.max(x, margin.left), margin.left + innerWidth.value);
        const ratio = innerWidth.value <= 1 ? 0 : (clampedX - margin.left) / innerWidth.value;
        // 格心坐标下取"落在第几格"，不取"离哪个格心近"：两者在格心制下等价，但前者在最右边缘不会溢出一格
        const index = hasBars.value
          ? Math.min(xValues.value.length - 1, Math.floor(ratio * xValues.value.length))
          : Math.round(ratio * (xValues.value.length - 1));
        setHoverIndex(index);
        setHoverPosition({
          x: clampedX,
          y: event.clientY - svgRect.top
        });
      };
      const onMouseLeave = () => {
        setHoverIndex(null);
        setHoverPosition(null);
      };
      const tooltipWidth = 190;
      const tooltipLeft = computed(() =>
        hoverPosition.value
          ? Math.min(Math.max(8, hoverPosition.value.x + 12), outerWidth.value - tooltipWidth - 8)
          : 0
      );
      const tooltipTop = computed(() =>
        hoverPosition.value ? Math.max(8, hoverPosition.value.y - 12) : 0
      );
      const palette = computed(
        () => CHART_THEME[componentProps.theme === undefined ? "light" : componentProps.theme]
      );
      const plotBottom = computed(() => margin.top + innerHeight.value);
      const seriesGeometry = computed(() =>
        normalizedSeries.value.map((item, seriesIndex) => {
          const map = pointMaps.value[seriesIndex];
          const segments: PlotPoint[][] = [];
          let currentSegment: PlotPoint[] = [];
          xValues.value.forEach((ts) => {
            const value = map.get(ts);
            if (value === undefined || value === null || Number.isNaN(value)) {
              if (currentSegment.length > 0) {
                segments.push(currentSegment);
                currentSegment = [];
              }
              return;
            }
            const xIndex = xIndexMap.get(ts) || 0;
            currentSegment.push({
              x: xAt(xIndex),
              y: yAt(value),
              ts,
              value
            });
          });
          if (currentSegment.length > 0) {
            segments.push(currentSegment);
          }
          const asTrough = hasBars.value && isReferenceSeries(item);
          const linePath = segments
            .map((segment) =>
              asTrough ? buildStepPath(segment, band.value / 2) : buildSmoothPath(segment)
            )
            .filter(Boolean)
            .join(" ");
          const lastSegment = segments[segments.length - 1];
          const endpoint = lastSegment ? lastSegment[lastSegment.length - 1] : null;

          /*
           * 面积沿用线自己那条路径，再垂直落到基线闭合：另算一条会让填充边缘与线脱开一两像素。
           * 断点处各段独立闭合，缺数据的区间不会被填成"有值"。
           * 平滑面积要两个点才有一段曲线可闭合，底槽的一个点就是一格宽的一块，所以只有前者要滤
           */
          const areaPath = asTrough
            ? segments
                .map((segment) => buildStepAreaPath(segment, band.value / 2, plotBottom.value))
                .filter(Boolean)
                .join(" ")
            : segments
                .filter((segment) => segment.length > 1)
                .map((segment) => {
                  const first = segment[0];
                  const last = segment[segment.length - 1];
                  const baseline = plotBottom.value.toFixed(2);
                  return `${buildSmoothPath(segment)} L${last.x.toFixed(2)} ${baseline} L${first.x.toFixed(2)} ${baseline} Z`;
                })
                .join(" ");
          return {
            linePath,
            areaPath,
            endpoint,
            points: segments.flat(),
            asTrough
          };
        })
      );

      // 同色两条线共用一份渐变定义：id 按色调去重，不按序列名，否则同一个 id 会在 defs 里出现两次
      const areaTones = computed(() =>
        Array.from(
          new Set(
            normalizedSeries.value
              .filter((item) => !isReferenceSeries(item) && item.kind !== "bar")
              .map((item) => item.tone)
          )
        )
      );
      return createVNode(
        "div",
        {
          ref: containerRef,
          class: cn(
            "simple-line-chart-section-4",
            (componentProps.fillHeight === undefined ? false : componentProps.fillHeight) &&
              "simple-line-chart-section-5"
          ),
          style: CHART_COLOR_VARS
        },
        [
          (componentProps.showLegend === undefined ? true : componentProps.showLegend) &&
            createVNode(
              ChartLegend,
              {
                series: normalizedSeries.value,
                className: "simple-line-chart-chart-legend",
                style: {
                  color: palette.value.legend
                }
              },
              null
            ),
          createVNode(
            "svg",
            {
              width: outerWidth.value,
              height: outerHeight.value,
              class: "simple-line-chart-svg-2"
            },
            [
              (componentProps.showArea === undefined ? false : componentProps.showArea) &&
                createVNode("defs", null, [
                  areaTones.value.map((tone) =>
                    createVNode(
                      "linearGradient",
                      {
                        key: tone,
                        id: `${gradientPrefix}-${tone}`,
                        x1: "0",
                        y1: "0",
                        x2: "0",
                        y2: "1"
                      },
                      [
                        createVNode(
                          "stop",
                          {
                            offset: "0%",
                            "stop-color": TONE_STROKE[tone],
                            "stop-opacity": 0.16
                          },
                          null
                        ),
                        createVNode(
                          "stop",
                          {
                            offset: "100%",
                            "stop-color": TONE_STROKE[tone],
                            "stop-opacity": 0
                          },
                          null
                        )
                      ]
                    )
                  )
                ]),
              (componentProps.showArea === undefined ? false : componentProps.showArea) &&
                normalizedSeries.value.map((item, index) =>
                  isReferenceSeries(item) ||
                  item.kind === "bar" ||
                  !seriesGeometry.value[index].areaPath
                    ? null
                    : createVNode(
                        "path",
                        {
                          key: `${item.name}-area`,
                          d: seriesGeometry.value[index].areaPath,
                          fill: `url(#${gradientPrefix}-${item.tone})`,
                          stroke: "none"
                        },
                        null
                      )
                ),
              (componentProps.thresholds === undefined ? [] : componentProps.thresholds).map(
                (threshold) => {
                  const clamped = Math.max(
                    Math.min(threshold.value, yAxisTop.value),
                    yAxisBottom.value
                  );
                  const y = yAt(clamped);
                  const toneColor = getThresholdToneColor(threshold.tone);
                  const bandHeight = Math.max(0, margin.top + innerHeight.value - y);
                  if (bandHeight <= 0) return null;
                  return createVNode(
                    "rect",
                    {
                      key: `threshold-band-${threshold.value}-${threshold.label || ""}`,
                      x: margin.left,
                      y: y,
                      width: innerWidth.value,
                      height: bandHeight,
                      fill: toneColor,
                      opacity: 0.04
                    },
                    null
                  );
                }
              ),
              yTicks.value.map((tick) => {
                const y = yAt(tick);
                return createVNode(
                  "g",
                  {
                    key: `${tick}-${y}`
                  },
                  [
                    createVNode(
                      "line",
                      {
                        x1: margin.left,
                        y1: y,
                        x2: margin.left + innerWidth.value,
                        y2: y,
                        stroke: palette.value.grid
                      },
                      null
                    ),
                    createVNode(
                      "text",
                      {
                        x: margin.left - 8,
                        y: y + 4,
                        "text-anchor": "end",
                        fill: palette.value.label,
                        "font-size": 12
                      },
                      [
                        formatYAxisValue(
                          tick,
                          componentProps.yAxisType === undefined
                            ? "number"
                            : componentProps.yAxisType
                        )
                      ]
                    )
                  ]
                );
              }),
              normalizedSeries.value.map((item, seriesIndex) => {
                const { areaPath, linePath, asTrough } = seriesGeometry.value[seriesIndex];
                if (!asTrough || !areaPath) return null;
                const color = TONE_STROKE[item.tone || "reference"];
                return createVNode(
                  "g",
                  {
                    key: `${item.name}-trough`
                  },
                  [
                    createVNode(
                      "path",
                      {
                        d: areaPath,
                        fill: color,
                        opacity: TROUGH_FILL_OPACITY,
                        stroke: "none"
                      },
                      null
                    ),
                    createVNode(
                      "path",
                      {
                        d: linePath,
                        fill: "none",
                        stroke: color,
                        "stroke-width": REFERENCE_STROKE_WIDTH,
                        "stroke-linejoin": "miter",
                        "stroke-linecap": "butt"
                      },
                      null
                    )
                  ]
                );
              }),
              normalizedSeries.value.map((item, seriesIndex) =>
                item.kind !== "bar"
                  ? null
                  : createVNode(
                      "g",
                      {
                        key: `${item.name}-bars`,
                        fill: TONE_STROKE[item.tone || "primary"]
                      },
                      [
                        seriesGeometry.value[seriesIndex].points.map((point) => {
                          /*
                           * 值不为 0 却算出不到 1px 的柱要保底画出来。按算出的高度丢掉的话，
                           * "那天有 2 条消息"和"那天一条都没有"在图上长得一模一样——
                           * 前者读成后者是把有的数说成没有，比柱高差一点点要紧
                           */
                          if (point.value <= 0) return null;
                          const barHeight = Math.max(
                            margin.top + innerHeight.value - point.y,
                            MIN_BAR_HEIGHT
                          );
                          return createVNode(
                            "path",
                            {
                              key: point.ts,
                              d: buildBarPath(
                                point.x - barWidth.value / 2,
                                point.y,
                                barWidth.value,
                                barHeight,
                                3
                              ),
                              opacity:
                                hoverIndex.value === null ||
                                xValues.value[hoverIndex.value] === point.ts
                                  ? 1
                                  : 0.45
                            },
                            null
                          );
                        })
                      ]
                    )
              ),
              createVNode(
                "line",
                {
                  x1: margin.left,
                  y1: margin.top + innerHeight.value,
                  x2: margin.left + innerWidth.value,
                  y2: margin.top + innerHeight.value,
                  stroke: palette.value.axis
                },
                null
              ),
              xTickIndexes.map((index) => {
                const x = xAt(index);
                const ts = xValues.value[index];
                return createVNode(
                  "text",
                  {
                    key: ts,
                    x: x,
                    y: margin.top + innerHeight.value + 18,
                    "text-anchor": "middle",
                    fill: palette.value.label,
                    "font-size": 12
                  },
                  [
                    formatXAxisValue(
                      ts,
                      componentProps.xAxisMode === undefined ? "date" : componentProps.xAxisMode,
                      showDateOnHourAxis.value
                    )
                  ]
                );
              }),
              (componentProps.thresholds === undefined ? [] : componentProps.thresholds).map(
                (threshold) => {
                  const clamped = Math.max(
                    Math.min(threshold.value, yAxisTop.value),
                    yAxisBottom.value
                  );
                  const y = yAt(clamped);
                  const toneColor = getThresholdToneColor(threshold.tone);
                  return createVNode(
                    "g",
                    {
                      key: `threshold-${threshold.value}-${threshold.label || ""}`
                    },
                    [
                      createVNode(
                        "line",
                        {
                          x1: margin.left,
                          y1: y,
                          x2: margin.left + innerWidth.value,
                          y2: y,
                          stroke: toneColor,
                          "stroke-width": 1,
                          "stroke-dasharray": "5 4",
                          opacity: 0.9
                        },
                        null
                      ),
                      threshold.label
                        ? createVNode(
                            "text",
                            {
                              x: margin.left + innerWidth.value - 4,
                              y: y - 4,
                              "text-anchor": "end",
                              fill: palette.value.label,
                              "font-size": 10
                            },
                            [threshold.label]
                          )
                        : null
                    ]
                  );
                }
              ),
              normalizedSeries.value.map((item, index) => {
                // 底槽已经在柱底下画完了，这一趟只走还是折线的那些序列
                if (item.kind === "bar" || seriesGeometry.value[index].asTrough) return null;
                return createVNode(
                  "path",
                  {
                    key: item.name,
                    d: seriesGeometry.value[index].linePath,
                    fill: "none",
                    stroke: TONE_STROKE[item.tone || "primary"],
                    "stroke-width": isReferenceSeries(item) ? REFERENCE_STROKE_WIDTH : 2.5,
                    "stroke-linejoin": "round",
                    "stroke-linecap": "round"
                  },
                  null
                );
              }),
              normalizedSeries.value.map((item, index) => {
                if (item.kind === "bar" || isReferenceSeries(item)) return null;
                const { points, endpoint } = seriesGeometry.value[index];
                const color = TONE_STROKE[item.tone || "primary"];
                const gap =
                  xValues.value.length > 1
                    ? innerWidth.value / (xValues.value.length - 1)
                    : innerWidth.value;
                const marked = gap >= 28 ? points : endpoint ? [endpoint] : [];
                if (marked.length === 0) return null;
                return createVNode(
                  "g",
                  {
                    key: `${item.name}-markers`
                  },
                  [
                    endpoint
                      ? createVNode(
                          "circle",
                          {
                            cx: endpoint.x,
                            cy: endpoint.y,
                            r: 5.5,
                            fill: color,
                            opacity: 0.18
                          },
                          null
                        )
                      : null,
                    marked.map((point) =>
                      createVNode(
                        "circle",
                        {
                          key: point.ts,
                          cx: point.x,
                          cy: point.y,
                          r: 3,
                          fill: color,
                          stroke: palette.value.pointStroke,
                          "stroke-width": 1.5
                        },
                        null
                      )
                    )
                  ]
                );
              }),
              activeTs !== null
                ? createVNode("g", null, [
                    hasBars.value
                      ? null
                      : createVNode(
                          "line",
                          {
                            x1: xAt(hoverIndex.value || 0),
                            y1: margin.top,
                            x2: xAt(hoverIndex.value || 0),
                            y2: margin.top + innerHeight.value,
                            stroke: palette.value.hoverLine,
                            "stroke-dasharray": "4 4"
                          },
                          null
                        ),
                    normalizedSeries.value.map((item, index) => {
                      // 底槽不跟着光标标点：上沿在一格里是一整段平线，标个点也指不出比"这一格"更细的位置，
                      // 而这一格的读数 tooltip 里就有
                      if (item.kind === "bar" || seriesGeometry.value[index].asTrough) return null;
                      const value = pointMaps.value[index].get(activeTs);
                      if (value === undefined || value === null || Number.isNaN(value)) return null;
                      return createVNode(
                        "circle",
                        {
                          key: item.name,
                          cx: xAt(hoverIndex.value || 0),
                          cy: yAt(value),
                          r: 3.5,
                          fill: TONE_STROKE[item.tone || "primary"],
                          stroke: palette.value.pointStroke,
                          "stroke-width": 1.5
                        },
                        null
                      );
                    })
                  ])
                : null,
              createVNode(
                "rect",
                {
                  x: margin.left,
                  y: margin.top,
                  width: innerWidth.value,
                  height: innerHeight.value,
                  fill: "transparent",
                  onMousemove: onMouseMove,
                  onMouseleave: onMouseLeave
                },
                null
              )
            ]
          ),
          activeTs !== null && hoverPosition.value
            ? createVNode(
                "div",
                {
                  class:
                    "simple-line-chart-section-6",
                  style: {
                    left: tooltipLeft.value,
                    top: tooltipTop.value,
                    width: tooltipWidth,
                    borderColor: palette.value.tooltipBorder,
                    backgroundColor: palette.value.tooltipBg
                  }
                },
                [
                  createVNode(
                    "div",
                    {
                      class: "simple-line-chart-section-7",
                      style: {
                        color: palette.value.tooltipSecondary
                      }
                    },
                    [
                      formatTooltipTime(
                        activeTs,
                        componentProps.xAxisMode === undefined ? "date" : componentProps.xAxisMode
                      )
                    ]
                  ),
                  createVNode(
                    "div",
                    {
                      class: "simple-line-chart-stack"
                    },
                    [
                      normalizedSeries.value.map((item, index) => {
                        const value = pointMaps.value[index].get(activeTs);
                        return createVNode(
                          "div",
                          {
                            key: item.name,
                            class: "simple-line-chart-row-3"
                          },
                          [
                            createVNode(
                              "div",
                              {
                                class: "simple-line-chart-row-4",
                                style: {
                                  color: palette.value.tooltipSecondary
                                }
                              },
                              [
                                createVNode(
                                  "span",
                                  {
                                    class: cn(
                                      "simple-line-chart-marker",
                                      item.kind === "bar" || seriesGeometry.value[index].asTrough
                                        ? "simple-line-chart-marker-2"
                                        : "simple-line-chart-marker-3"
                                    ),
                                    style: {
                                      backgroundColor: TONE_STROKE[item.tone || "primary"]
                                    }
                                  },
                                  null
                                ),
                                createVNode("span", null, [item.name])
                              ]
                            ),
                            createVNode(
                              "span",
                              {
                                class: "simple-line-chart-label",
                                style: {
                                  color: palette.value.tooltipText
                                }
                              },
                              [
                                value === undefined || value === null
                                  ? "-"
                                  : formatYAxisValue(
                                      value,
                                      componentProps.yAxisType === undefined
                                        ? "number"
                                        : componentProps.yAxisType
                                    )
                              ]
                            )
                          ]
                        );
                      })
                    ]
                  )
                ]
              )
            : null
        ]
      );
    };
  },
  {
    name: "SimpleLineChart",
    inheritAttrs: false,
    props: [
      "series",
      "height",
      "yAxisType",
      "xAxisMode",
      "thresholds",
      "theme",
      "yAxisTickCount",
      "showLegend",
      "fillHeight",
      "showArea"
    ]
  }
);
export default SimpleLineChart;
</script>

<style scoped>
:global(.simple-line-chart-row) {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.75rem;
  font-size: 0.75rem;
  line-height: 1rem;
}

:global(.simple-line-chart-row-2) {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
}

:global(.simple-line-chart-svg) {
  flex-shrink: 0;
}

:where(.simple-line-chart-section):is(.simple-line-chart-section) {
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.875rem;
  line-height: 1.25rem;
}

:where(.simple-line-chart-section-2):is(.simple-line-chart-section-2) {
  height: 100%;
}

:where(.simple-line-chart-section-3):is(.simple-line-chart-section-3) {
  height: 180px;
}

:where(.simple-line-chart-section-4):is(.simple-line-chart-section-4) {
  position: relative;
  width: 100%;
}

:where(.simple-line-chart-section-5):is(.simple-line-chart-section-5) {
  position: absolute;
  inset: 0px;
}

:where(.simple-line-chart-chart-legend):is(.simple-line-chart-chart-legend) {
  margin-bottom: 0.5rem;
}

:where(.simple-line-chart-svg-2):is(.simple-line-chart-svg-2) {
  width: 100%;
  overflow: visible;
}

:where(.simple-line-chart-section-6):is(.simple-line-chart-section-6) {
  pointer-events: none;
  position: absolute;
  z-index: 10;
  border-radius: 0.375rem;
  border-width: 1px;
  padding-left: 0.75rem;
  padding-right: 0.75rem;
  padding-top: 0.5rem;
  padding-bottom: 0.5rem;
  font-size: 0.75rem;
  line-height: 1rem;
  --tw-shadow: 0 1px 2px 0 rgb(0 0 0 / 0.05);
  --tw-shadow-colored: 0 1px 2px 0 var(--tw-shadow-color);
  box-shadow: var(--tw-ring-offset-shadow, 0 0 #0000), var(--tw-ring-shadow, 0 0 #0000), var(--tw-shadow);
}

:where(.simple-line-chart-section-7):is(.simple-line-chart-section-7) {
  margin-bottom: 0.25rem;
}

:where(.simple-line-chart-stack):is(.simple-line-chart-stack) :deep(> :not([hidden]) ~ :not([hidden])) {
  --tw-space-y-reverse: 0;
  margin-top: calc(0.25rem * calc(1 - var(--tw-space-y-reverse)));
  margin-bottom: calc(0.25rem * var(--tw-space-y-reverse));
}

:where(.simple-line-chart-row-3):is(.simple-line-chart-row-3) {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}

:where(.simple-line-chart-row-4):is(.simple-line-chart-row-4) {
  display: flex;
  align-items: center;
  gap: 0.375rem;
}

:where(.simple-line-chart-marker):is(.simple-line-chart-marker) {
  height: 0.5rem;
  width: 0.5rem;
}

:where(.simple-line-chart-marker-2):is(.simple-line-chart-marker-2) {
  border-radius: 2px;
}

:where(.simple-line-chart-marker-3):is(.simple-line-chart-marker-3) {
  border-radius: 9999px;
}

:where(.simple-line-chart-label):is(.simple-line-chart-label) {
  font-weight: 500;
}
</style>
