<script lang="ts">
import { createVNode, createTextVNode, Fragment, defineComponent, computed, shallowRef } from "vue";
import type { VNodeChild } from "vue";
import { resolveElement } from "@/composables/component";
import { CardHead, DashCard } from "./DashboardCard.vue";
import { VIZ_COLORS } from "./vizTokens";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog.vue";
import { cn } from "@/lib/utils";

/**
 * 概览页与三个详情弹框共用的读数原子。抽出来是因为弹框要和它开出来的那张卡
 * 用同一套写法：同一个数在两处长得不一样，读者会以为它们是两个数。
 */

export const number = (value: number) => value.toLocaleString("zh-CN");
export const percent = (value: number | null) => (value === null ? "—" : `${value.toFixed(1)}%`);
export const ratio = (part: number, whole: number) => (whole > 0 ? (part / whole) * 100 : null);
/**
 * 统计格里的百分比要把「没有值」交回 Stat 处理：percent() 的破折号是一个字符串，
 * Stat 会按真值渲染成粗黑，与同一行里真正缺值的浅灰破折号撞成两种写法。
 */
export const percentStat = (value: number | null) => (value === null ? null : percent(value));
/** 字符数折成 K/M：这几处读的是量级对比，精确到个位没有意义还会挤掉条形。 */
export const compact = (value: number) => {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1000) return `${(value / 1000).toFixed(1)}K`;
  return number(value);
};

/**
 * 成功率的文字色按档走，不是一律绿：整列都绿时读者会跳过这一列，
 * 而它恰恰是唯一能把「调用很多却一直失败」的那一行挑出来的地方。
 * 三档都比 VIZ_COLORS 深一档——状态色是给条与点定的，12px 文字上过不了 4.5:1
 */
export const successRateClass = (value: number | null) => {
  if (value === null) return "dashboard-rate-unavailable";
  if (value >= 95) return "dashboard-rate-high";
  if (value >= 80) return "dashboard-rate-medium";
  return "dashboard-rate-low";
};

/** 卡片外壳走公共的 DashCard/CardHead，两个引擎分支共用同一套卡片语言。 */
export const Card = defineComponent(
  (
    componentProps: {
      title: string;
      hint?: VNodeChild;
      action?: VNodeChild;
      children?: VNodeChild;
      className?: string;
    },
    { slots: componentSlots }
  ) => {
    return () => {
      return createVNode(
        DashCard,
        {
          className: componentProps.className
        },
        {
          default: () => [
            createVNode(
              CardHead,
              {
                className: "dashboard-primitives-card-head",
                title: componentProps.title,
                hint: componentProps.hint,
                action: componentProps.action
              },
              null
            ),
            componentSlots.default?.()
          ]
        }
      );
    };
  },
  {
    name: "Card",
    inheritAttrs: false,
    props: ["title", "hint", "action", "className"]
  }
);

/**
 * 空态占位。flex-1 只在卡片被拉成 flex 列时生效：卡被邻卡撑高时由它接住多出来的高度，
 * 否则那段白会落在卡底，读起来像"少画了点什么"而不是"这里本来就没有数据"。
 */
export const Empty = defineComponent(
  (
    componentProps: {
      children?: VNodeChild;
    },
    { slots: componentSlots }
  ) => {
    return () => {
      return createVNode(
        "div",
        {
          class:
            "dashboard-primitives-section"
        },
        [componentSlots.default?.()]
      );
    };
  },
  {
    name: "Empty",
    inheritAttrs: false,
    props: []
  }
);

/** 卡内统计格。无值时只留一个破折号，不带单位——「— 次」读起来像缺了个数。 */
export const Stat = defineComponent(
  (componentProps: { label: string; value: string | null; unit?: string; className?: string }) => {
    return () => {
      return createVNode(
        "div",
        {
          class: cn("dashboard-primitives-section-2", componentProps.className)
        },
        [
          createVNode(
            "p",
            {
              class: "dashboard-primitives-text"
            },
            [componentProps.label]
          ),
          createVNode(
            "p",
            {
              class: "dashboard-primitives-text-2"
            },
            [
              componentProps.value === null
                ? createVNode(
                    "span",
                    {
                      class: "dashboard-primitives-label"
                    },
                    [createTextVNode("—")]
                  )
                : createVNode(Fragment, null, [
                    componentProps.value,
                    componentProps.unit &&
                      createVNode(
                        "span",
                        {
                          class: "dashboard-primitives-label-2"
                        },
                        [componentProps.unit]
                      )
                  ])
            ]
          )
        ]
      );
    };
  },
  {
    name: "Stat",
    inheritAttrs: false,
    props: ["label", "value", "unit", "className"]
  }
);

/** 单条比例条。track 用中性浅灰而不是主色浅底，满槽代表 100%。 */
export const Meter = defineComponent(
  (componentProps: { value: number | null; color?: string; className?: string }) => {
    return () => {
      return createVNode(
        "div",
        {
          class: cn(
            "dashboard-primitives-content",
            componentProps.className
          ),
          "aria-hidden": "true"
        },
        [
          createVNode(
            "div",
            {
              class: "dashboard-primitives-section-3",
              style: {
                width: `${Math.max(0, Math.min(100, componentProps.value ?? 0))}%`,
                minWidth: componentProps.value && componentProps.value > 0 ? 3 : 0,
                backgroundColor:
                  componentProps.color === undefined ? VIZ_COLORS.accent : componentProps.color
              }
            },
            null
          )
        ]
      );
    };
  },
  {
    name: "Meter",
    inheritAttrs: false,
    props: ["value", "color", "className"]
  }
);

/**
 * 单值圆环。尺寸压到 64：它只承载一个百分比，做大了会成为整卡最重的一块，
 * 而卡里真正的主角是左侧那四格状态计数；它又是所在那一行的最高元素，行高就是它的直径，
 * 每缩 8px 都直接从第三层的高度里减掉。环内文字比环本身更该被读到，所以描边只给 7px。
 */
export const Ring = defineComponent(
  (componentProps: { value: number | null; label: string; size?: number }) => {
    // 描边 6 而不是 7：环缩到 64 之后，环内净宽是直径减两道描边，多一档描边就少两像素给读数
    const stroke = 6;
    const radius = computed(
      () => ((componentProps.size === undefined ? 64 : componentProps.size) - stroke) / 2
    );
    const circumference = computed(() => 2 * Math.PI * radius.value);
    const filled = computed(() => Math.max(0, Math.min(100, componentProps.value ?? 0)));
    return () => {
      return createVNode(
        "div",
        {
          class: "dashboard-primitives-section-4",
          style: {
            width: componentProps.size === undefined ? 64 : componentProps.size,
            height: componentProps.size === undefined ? 64 : componentProps.size
          }
        },
        [
          createVNode(
            "svg",
            {
              width: componentProps.size === undefined ? 64 : componentProps.size,
              height: componentProps.size === undefined ? 64 : componentProps.size,
              class: "dashboard-primitives-svg",
              "aria-hidden": "true"
            },
            [
              createVNode(
                "circle",
                {
                  cx: (componentProps.size === undefined ? 64 : componentProps.size) / 2,
                  cy: (componentProps.size === undefined ? 64 : componentProps.size) / 2,
                  r: radius.value,
                  fill: "none",
                  stroke: "#EEF2FF",
                  "stroke-width": stroke
                },
                null
              ),
              componentProps.value !== null &&
                createVNode(
                  "circle",
                  {
                    cx: (componentProps.size === undefined ? 64 : componentProps.size) / 2,
                    cy: (componentProps.size === undefined ? 64 : componentProps.size) / 2,
                    r: radius.value,
                    fill: "none",
                    stroke: VIZ_COLORS.accent,
                    "stroke-width": stroke,
                    "stroke-linecap": "round",
                    "stroke-dasharray": circumference.value,
                    "stroke-dashoffset":
                      circumference.value - (filled.value / 100) * circumference.value,
                    class: "dashboard-primitives-circle"
                  },
                  null
                )
            ]
          ),
          createVNode(
            "div",
            {
              class: "dashboard-primitives-stack"
            },
            [
              createVNode(
                "span",
                {
                  class: "dashboard-primitives-label-3"
                },
                [
                  componentProps.value === null
                    ? createVNode(
                        "span",
                        {
                          class: "dashboard-primitives-label"
                        },
                        [createTextVNode("—")]
                      )
                    : `${componentProps.value >= 99.95 ? "100" : componentProps.value.toFixed(1)}%`
                ]
              ),
              createVNode(
                "span",
                {
                  class: "dashboard-primitives-label-4"
                },
                [componentProps.label]
              )
            ]
          )
        ]
      );
    };
  },
  {
    name: "Ring",
    inheritAttrs: false,
    props: ["value", "label", "size"]
  }
);

/** 带色点的状态图例项，堆叠条与状态格共用同一套点色，两处对得上才算同一份编码。 */
export const LegendDot = defineComponent(
  (componentProps: { color: string; label: string; value?: string }) => {
    return () => {
      return createVNode(
        "span",
        {
          class: "dashboard-primitives-label-5"
        },
        [
          createVNode(
            "span",
            {
              class: "dashboard-primitives-marker",
              style: {
                backgroundColor: componentProps.color
              },
              "aria-hidden": "true"
            },
            null
          ),
          createVNode(
            "span",
            {
              class: "dashboard-primitives-marker-2"
            },
            [componentProps.label]
          ),
          componentProps.value &&
            createVNode(
              "span",
              {
                class: "dashboard-primitives-label-6"
              },
              [componentProps.value]
            )
        ]
      );
    };
  },
  {
    name: "LegendDot",
    inheritAttrs: false,
    props: ["color", "label", "value"]
  }
);

/**
 * 详情弹框外壳。首页各卡只放摘要，全量明细一律走这里而不是往页面下面继续接：
 * 弹框是同一页里开的一层，读者看完关掉就回到原处，不必再滚回去找刚才那张卡。
 */
export const DetailDialog = defineComponent(
  (
    componentProps: {
      open: boolean;
      onOpenChange: (open: boolean) => void;
      title: string;
      /** 与首页时间选择器同源，写进副标题让读者确认两处是同一批数 */
      windowLabel: string;
      children?: VNodeChild;
    },
    { slots: componentSlots }
  ) => {
    const contentRef = shallowRef<HTMLDivElement | null>(null);
    return () => {
      return createVNode(
        Dialog,
        {
          open: componentProps.open,
          "onUpdate:open": componentProps.onOpenChange
        },
        {
          default: () => [
            createVNode(
              DialogContent,
              {
                ref: (element) => (contentRef.value = resolveElement(element)),
                onOpenAutoFocus: (event: Event) => {
                  event.preventDefault();
                  contentRef.value?.focus();
                },
                className:
                  "dashboard-primitives-dialog-content"
              },
              {
                default: () => [
                  createVNode(
                    DialogHeader,
                    {
                      className: "dashboard-primitives-dialog-header"
                    },
                    {
                      default: () => [
                        createVNode(
                          DialogTitle,
                          {
                            className: "dashboard-primitives-dialog-title"
                          },
                          {
                            default: () => [componentProps.title]
                          }
                        ),
                        createVNode(
                          DialogDescription,
                          {
                            className: "dashboard-primitives-dialog-description"
                          },
                          {
                            default: () => [
                              "统计范围",
                              componentProps.windowLabel,
                              "，与概览首页一致"
                            ]
                          }
                        )
                      ]
                    }
                  ),
                  createVNode(
                    "div",
                    {
                      class: "dashboard-primitives-content-2"
                    },
                    [componentSlots.default?.()]
                  )
                ]
              }
            )
          ]
        }
      );
    };
  },
  {
    name: "DetailDialog",
    inheritAttrs: false,
    props: ["open", "onOpenChange", "title", "windowLabel"]
  }
);

/** 弹框内的分段标题。它分的是同一份数据的几个侧面，所以只给字重不给描边。 */
export const DialogSection = defineComponent(
  (
    componentProps: {
      title: string;
      action?: VNodeChild;
      children?: VNodeChild;
      className?: string;
    },
    { slots: componentSlots }
  ) => {
    return () => {
      return createVNode(
        "section",
        {
          class: cn("dashboard-primitives-section-2", componentProps.className)
        },
        [
          createVNode(
            "div",
            {
              class: "dashboard-primitives-row"
            },
            [
              createVNode(
                "h4",
                {
                  class: "dashboard-primitives-heading"
                },
                [componentProps.title]
              ),
              componentProps.action
            ]
          ),
          componentSlots.default?.()
        ]
      );
    };
  },
  {
    name: "DialogSection",
    inheritAttrs: false,
    props: ["title", "action", "className"]
  }
);

/**
 * 口径与缺口说明。接口没下发的东西宁可在这里写明「没有」，也不编一个看起来像真的表格：
 * 弹框比首页更容易被当成"完整版"，它缺什么必须自己说出来。
 */
export const DataNote = defineComponent(
  (
    componentProps: {
      children?: VNodeChild;
    },
    { slots: componentSlots }
  ) => {
    return () => {
      return createVNode(
        "p",
        {
          class: "dashboard-primitives-text-3"
        },
        [componentSlots.default?.()]
      );
    };
  },
  {
    name: "DataNote",
    inheritAttrs: false,
    props: []
  }
);
export default Card;
</script>

<style scoped>
:where(.dashboard-primitives-card-head):is(.dashboard-primitives-card-head) {
  margin-bottom: 0.75rem;
}

:global(.dashboard-primitives-section) {
  display: flex;
  min-height: 6rem;
  flex: 1 1 0%;
  align-items: center;
  justify-content: center;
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
  line-height: 1.625;
  --tw-text-opacity: 1;
  color: rgb(102 112 133 / var(--tw-text-opacity, 1));
}

:global(.dashboard-primitives-section-2) {
  min-width: 0px;
}

:global(.dashboard-primitives-text) {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 0.75rem;
  line-height: 1rem;
  --tw-text-opacity: 1;
  color: rgb(102 112 133 / var(--tw-text-opacity, 1));
}

:global(.dashboard-primitives-text-2) {
  margin-top: 0.375rem;
  font-size: 1.25rem;
  font-weight: 600;
  line-height: 1;
  letter-spacing: -0.025em;
  --tw-text-opacity: 1;
  color: rgb(16 24 40 / var(--tw-text-opacity, 1));
}

:global(.dashboard-primitives-label) {
  --tw-text-opacity: 1;
  color: rgb(176 184 196 / var(--tw-text-opacity, 1));
}

:global(.dashboard-primitives-label-2) {
  margin-left: 0.25rem;
  font-size: 0.75rem;
  line-height: 1rem;
  font-weight: 400;
  --tw-text-opacity: 1;
  color: rgb(152 162 179 / var(--tw-text-opacity, 1));
}

:global(.dashboard-primitives-content) {
  height: 0.375rem;
  width: 100%;
  overflow: hidden;
  border-radius: 9999px;
  --tw-bg-opacity: 1;
  background-color: rgb(241 243 247 / var(--tw-bg-opacity, 1));
}

:global(.dashboard-primitives-section-3) {
  height: 100%;
  border-radius: 9999px;
  transition-property: width;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 500ms;
}

:global(.dashboard-primitives-section-4) {
  position: relative;
  flex-shrink: 0;
}

:global(.dashboard-primitives-svg) {
  --tw-rotate: -90deg;
  transform: translate(var(--tw-translate-x), var(--tw-translate-y)) rotate(var(--tw-rotate)) skewX(var(--tw-skew-x)) skewY(var(--tw-skew-y)) scaleX(var(--tw-scale-x)) scaleY(var(--tw-scale-y));
}

:global(.dashboard-primitives-circle) {
  transition-property: stroke-dashoffset;
  transition-duration: 700ms;
  transition-timing-function: cubic-bezier(0, 0, 0.2, 1);
}

:global(.dashboard-primitives-stack) {
  position: absolute;
  inset: 0px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  line-height: 1;
}

:global(.dashboard-primitives-label-3) {
  font-size: 14px;
  font-weight: 600;
  --tw-numeric-spacing: tabular-nums;
  font-variant-numeric: var(--tw-ordinal) var(--tw-slashed-zero) var(--tw-numeric-figure) var(--tw-numeric-spacing) var(--tw-numeric-fraction);
  --tw-text-opacity: 1;
  color: rgb(16 24 40 / var(--tw-text-opacity, 1));
}

:global(.dashboard-primitives-label-4) {
  margin-top: 0.25rem;
  font-size: 10px;
  --tw-text-opacity: 1;
  color: rgb(152 162 179 / var(--tw-text-opacity, 1));
}

:global(.dashboard-primitives-label-5) {
  display: inline-flex;
  min-width: 0px;
  align-items: center;
  gap: 0.375rem;
  font-size: 0.75rem;
  line-height: 1rem;
  --tw-text-opacity: 1;
  color: rgb(102 112 133 / var(--tw-text-opacity, 1));
}

:global(.dashboard-primitives-marker) {
  height: 0.375rem;
  width: 0.375rem;
  flex-shrink: 0;
  border-radius: 9999px;
}

:global(.dashboard-primitives-marker-2) {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

:global(.dashboard-primitives-label-6) {
  --tw-numeric-spacing: tabular-nums;
  font-variant-numeric: var(--tw-ordinal) var(--tw-slashed-zero) var(--tw-numeric-figure) var(--tw-numeric-spacing) var(--tw-numeric-fraction);
  --tw-text-opacity: 1;
  color: rgb(16 24 40 / var(--tw-text-opacity, 1));
}

:global(.dashboard-primitives-dialog-content) {
  max-width: 720px;
  gap: 0px;
  border-radius: 14px;
  --tw-border-opacity: 1;
  border-color: rgb(234 236 240 / var(--tw-border-opacity, 1));
  --tw-bg-opacity: 1;
  background-color: rgb(255 255 255 / var(--tw-bg-opacity, 1));
  padding: 0px;
}

:global(.dashboard-primitives-dialog-header > :not([hidden]) ~ :not([hidden])) {
  --tw-space-y-reverse: 0;
  margin-top: calc(0.25rem * calc(1 - var(--tw-space-y-reverse)));
  margin-bottom: calc(0.25rem * var(--tw-space-y-reverse));
}

:global(.dashboard-primitives-dialog-header) {
  border-bottom-width: 1px;
  --tw-border-opacity: 1;
  border-color: rgb(238 240 243 / var(--tw-border-opacity, 1));
  padding-left: 1.5rem;
  padding-right: 1.5rem;
  padding-top: 1rem;
  padding-bottom: 1rem;
}

:global(.dashboard-primitives-dialog-title) {
  font-size: 1rem;
  font-weight: 600;
  line-height: 1.5rem;
  --tw-text-opacity: 1;
  color: rgb(16 24 40 / var(--tw-text-opacity, 1));
}

:global(.dashboard-primitives-dialog-description) {
  font-size: 0.75rem;
  line-height: 1rem;
  --tw-text-opacity: 1;
  color: rgb(152 162 179 / var(--tw-text-opacity, 1));
}

:global(.dashboard-primitives-content-2) {
  max-height: calc(85vh - 88px);
  overflow-y: auto;
  padding-left: 1.5rem;
  padding-right: 1.5rem;
  padding-top: 1.25rem;
  padding-bottom: 1.25rem;
}

:global(.dashboard-primitives-row) {
  margin-bottom: 0.75rem;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  column-gap: 0.75rem;
  row-gap: 0.375rem;
}

:global(.dashboard-primitives-heading) {
  font-size: 13px;
  font-weight: 600;
  line-height: 1.25rem;
  --tw-text-opacity: 1;
  color: rgb(16 24 40 / var(--tw-text-opacity, 1));
}

:global(.dashboard-primitives-text-3) {
  border-top-width: 1px;
  --tw-border-opacity: 1;
  border-color: rgb(238 240 243 / var(--tw-border-opacity, 1));
  padding-top: 1rem;
  font-size: 0.75rem;
  line-height: 18px;
  --tw-text-opacity: 1;
  color: rgb(102 112 133 / var(--tw-text-opacity, 1));
}

@media (min-width: 640px) {
  :global(.dashboard-primitives-dialog-content) {
    border-radius: 14px;
  }
}

:global(.dashboard-rate-unavailable) {
  color: #b0b8c4;
}

:global(.dashboard-rate-high) {
  color: #047857;
}

:global(.dashboard-rate-medium) {
  color: #b45309;
}

:global(.dashboard-rate-low) {
  color: #dc2626;
}
</style>
