import type { VNodeChild } from "vue";
import { resolveElement } from "@/composables/component";
import { defineComponent, computed, shallowRef } from "vue";
import { CardHead, DashCard } from "@/components/admin/DashboardCard";
import { VIZ_COLORS } from "@/components/admin/vizTokens";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

/**
 * 概览页与三个详情弹框共用的读数原子。抽出来是因为弹框要和它开出来的那张卡
 * 用同一套写法：同一个数在两处长得不一样，读者会以为它们是两个数。
 */

export const number = (value: number) => value.toLocaleString("zh-CN");
export const percent = (value: number | null) => value === null ? "—" : `${value.toFixed(1)}%`;
export const ratio = (part: number, whole: number) => whole > 0 ? part / whole * 100 : null;
/**
 * 统计格里的百分比要把「没有值」交回 Stat 处理：percent() 的破折号是一个字符串，
 * Stat 会按真值渲染成粗黑，与同一行里真正缺值的浅灰破折号撞成两种写法。
 */
export const percentStat = (value: number | null) => value === null ? null : percent(value);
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
  if (value === null) return "text-[#B0B8C4]";
  if (value >= 95) return "text-emerald-700";
  if (value >= 80) return "text-amber-700";
  return "text-red-600";
};

/** 卡片外壳走公共的 DashCard/CardHead，两个引擎分支共用同一套卡片语言。 */
export const Card = defineComponent((componentProps: {
  title: string;
  hint?: VNodeChild;
  action?: VNodeChild;
  children?: VNodeChild;
  className?: string;
}, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  return () => {
    return <DashCard className={componentProps.className} v-slots={{
      default: () => [<CardHead
      // 标题到内容 12px：标题是这张卡的名字，不是一段引言，隔太开会让首行读数像另起一段
      className="mb-3" title={componentProps.title} hint={componentProps.hint} action={componentProps.action} />, componentSlots.default?.()]
    }} />;
  };
}, {
  name: "Card",
  inheritAttrs: false,
  props: ["title", "hint", "action", "className"]
});

/**
 * 空态占位。flex-1 只在卡片被拉成 flex 列时生效：卡被邻卡撑高时由它接住多出来的高度，
 * 否则那段白会落在卡底，读起来像"少画了点什么"而不是"这里本来就没有数据"。
 */
export const Empty = defineComponent((componentProps: {
  children?: VNodeChild;
}, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  return () => {
    return <div class="flex min-h-24 flex-1 items-center justify-center rounded-xl border border-dashed border-[#EAECF0] px-4 py-6 text-center text-sm leading-relaxed text-[#667085]">
      {componentSlots.default?.()}
    </div>;
  };
}, {
  name: "Empty",
  inheritAttrs: false,
  props: []
});

/** 卡内统计格。无值时只留一个破折号，不带单位——「— 次」读起来像缺了个数。 */
export const Stat = defineComponent((componentProps: {
  label: string;
  value: string | null;
  unit?: string;
  className?: string;
}, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  return () => {
    return <div class={cn("min-w-0", componentProps.className)}>
      <p class="truncate text-xs leading-4 text-[#667085]">{componentProps.label}</p>
      <p class="mt-1.5 text-xl font-semibold leading-none tracking-tight text-[#101828]">
        {componentProps.value === null ? <span class="text-[#B0B8C4]">—</span> : <>
            {componentProps.value}
            {componentProps.unit && <span class="ml-1 text-xs font-normal text-[#98A2B3]">{componentProps.unit}</span>}
          </>}
      </p>
    </div>;
  };
}, {
  name: "Stat",
  inheritAttrs: false,
  props: ["label", "value", "unit", "className"]
});

/** 单条比例条。track 用中性浅灰而不是主色浅底，满槽代表 100%。 */
export const Meter = defineComponent((componentProps: {
  value: number | null;
  color?: string;
  className?: string;
}, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  return () => {
    return <div class={cn("h-1.5 w-full overflow-hidden rounded-full bg-[#F1F3F7]", componentProps.className)} aria-hidden="true">
      <div class="h-full rounded-full transition-[width] duration-500" style={{
        width: `${Math.max(0, Math.min(100, componentProps.value ?? 0))}%`,
        minWidth: componentProps.value && componentProps.value > 0 ? 3 : 0,
        backgroundColor: componentProps.color === undefined ? VIZ_COLORS.accent : componentProps.color
      }} />
    </div>;
  };
}, {
  name: "Meter",
  inheritAttrs: false,
  props: ["value", "color", "className"]
});

/**
 * 单值圆环。尺寸压到 64：它只承载一个百分比，做大了会成为整卡最重的一块，
 * 而卡里真正的主角是左侧那四格状态计数；它又是所在那一行的最高元素，行高就是它的直径，
 * 每缩 8px 都直接从第三层的高度里减掉。环内文字比环本身更该被读到，所以描边只给 7px。
 */
export const Ring = defineComponent((componentProps: {
  value: number | null;
  label: string;
  size?: number;
}, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  // 描边 6 而不是 7：环缩到 64 之后，环内净宽是直径减两道描边，多一档描边就少两像素给读数
  const stroke = 6;
  const radius = computed(() => ((componentProps.size === undefined ? 64 : componentProps.size) - stroke) / 2);
  const circumference = computed(() => 2 * Math.PI * radius.value);
  const filled = computed(() => Math.max(0, Math.min(100, componentProps.value ?? 0)));
  return () => {
    return <div class="relative shrink-0" style={{
      width: componentProps.size === undefined ? 64 : componentProps.size,
      height: componentProps.size === undefined ? 64 : componentProps.size
    }}>
      <svg width={componentProps.size === undefined ? 64 : componentProps.size} height={componentProps.size === undefined ? 64 : componentProps.size} class="-rotate-90" aria-hidden="true">
        <circle cx={(componentProps.size === undefined ? 64 : componentProps.size) / 2} cy={(componentProps.size === undefined ? 64 : componentProps.size) / 2} r={radius.value} fill="none" stroke="#EEF2FF" stroke-width={stroke} />
        {componentProps.value !== null && <circle cx={(componentProps.size === undefined ? 64 : componentProps.size) / 2} cy={(componentProps.size === undefined ? 64 : componentProps.size) / 2} r={radius.value} fill="none" stroke={VIZ_COLORS.accent} stroke-width={stroke} stroke-linecap="round" stroke-dasharray={circumference.value} stroke-dashoffset={circumference.value - filled.value / 100 * circumference.value} class="transition-[stroke-dashoffset] duration-700 ease-out" />}
      </svg>
      <div class="absolute inset-0 flex flex-col items-center justify-center leading-none">
        <span class="text-[14px] font-semibold tabular-nums text-[#101828]">
          {/*
            字号 14 而不是 15：环内净宽 64−2×6＝52，15px 下「82.9%」要 48.4，两侧各只剩 0.8px，
            读数看上去是贴在环上的。14px 下是 45.5，两侧各留 3.2px 才像一个居中的数。
            满值仍要特判：14px 下「100.0%」是 54.5，六个字符照样出界。
            100 与 100.0 是同一个数，去掉的只是一个恒为零的小数位，口径没变
           */}
          {componentProps.value === null ? <span class="text-[#B0B8C4]">—</span> : `${componentProps.value >= 99.95 ? "100" : componentProps.value.toFixed(1)}%`}
        </span>
        <span class="mt-1 text-[10px] text-[#98A2B3]">{componentProps.label}</span>
      </div>
    </div>;
  };
}, {
  name: "Ring",
  inheritAttrs: false,
  props: ["value", "label", "size"]
});

/** 带色点的状态图例项，堆叠条与状态格共用同一套点色，两处对得上才算同一份编码。 */
export const LegendDot = defineComponent((componentProps: {
  color: string;
  label: string;
  value?: string;
}, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  return () => {
    return <span class="inline-flex min-w-0 items-center gap-1.5 text-xs text-[#667085]">
      <span class="h-1.5 w-1.5 shrink-0 rounded-full" style={{
        backgroundColor: componentProps.color
      }} aria-hidden="true" />
      <span class="truncate">{componentProps.label}</span>
      {componentProps.value && <span class="tabular-nums text-[#101828]">{componentProps.value}</span>}
    </span>;
  };
}, {
  name: "LegendDot",
  inheritAttrs: false,
  props: ["color", "label", "value"]
});

/**
 * 详情弹框外壳。首页各卡只放摘要，全量明细一律走这里而不是往页面下面继续接：
 * 弹框是同一页里开的一层，读者看完关掉就回到原处，不必再滚回去找刚才那张卡。
 */
export const DetailDialog = defineComponent((componentProps: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  /** 与首页时间选择器同源，写进副标题让读者确认两处是同一批数 */
  windowLabel: string;
  children?: VNodeChild;
}, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  const contentRef = shallowRef<HTMLDivElement | null>(null);
  return () => {
    return <Dialog open={componentProps.open} onUpdate:open={componentProps.onOpenChange} v-slots={{
      default: () => [<DialogContent ref={element => contentRef.value = resolveElement(element)}
      /*
       * 打开时把焦点放在弹框本身，不交给里面第一个可聚焦的控件。
       * 这几个弹框第一件东西是搜索框，默认聚焦会让它一开就顶着光标和高亮边框，
       * 读者是来看明细的，却先被指去输入——而搜索是看完之后才会用的动作。
       * 焦点仍留在弹框内：Esc 关闭、Tab 循环、读屏播报标题都还照旧，只是不预选任何一个控件
       */ onOpenAutoFocus={event => {
        event.preventDefault();
        contentRef.value?.focus();
      }} className="max-w-[720px] gap-0 rounded-[14px] border-[#EAECF0] bg-white p-0 sm:rounded-[14px]" v-slots={{
        default: () => [<DialogHeader className="space-y-1 border-b border-[#EEF0F3] px-6 py-4" v-slots={{
          default: () => [<DialogTitle className="text-base font-semibold leading-6 text-[#101828]" v-slots={{
            default: () => [componentProps.title]
          }} />, <DialogDescription className="text-xs text-[#98A2B3]" v-slots={{
            default: () => ["\u7EDF\u8BA1\u8303\u56F4", componentProps.windowLabel, "\uFF0C\u4E0E\u6982\u89C8\u9996\u9875\u4E00\u81F4"]
          }} />]
        }} />, <div class="max-h-[calc(85vh-88px)] overflow-y-auto px-6 py-5">{componentSlots.default?.()}</div>]
      }} />]
    }} />;
  };
}, {
  name: "DetailDialog",
  inheritAttrs: false,
  props: ["open", "onOpenChange", "title", "windowLabel"]
});

/** 弹框内的分段标题。它分的是同一份数据的几个侧面，所以只给字重不给描边。 */
export const DialogSection = defineComponent((componentProps: {
  title: string;
  action?: VNodeChild;
  children?: VNodeChild;
  className?: string;
}, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  return () => {
    return <section class={cn("min-w-0", componentProps.className)}>
      <div class="mb-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
        <h4 class="text-[13px] font-semibold leading-5 text-[#101828]">{componentProps.title}</h4>
        {componentProps.action}
      </div>
      {componentSlots.default?.()}
    </section>;
  };
}, {
  name: "DialogSection",
  inheritAttrs: false,
  props: ["title", "action", "className"]
});

/**
 * 口径与缺口说明。接口没下发的东西宁可在这里写明「没有」，也不编一个看起来像真的表格：
 * 弹框比首页更容易被当成"完整版"，它缺什么必须自己说出来。
 */
export const DataNote = defineComponent((componentProps: {
  children?: VNodeChild;
}, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  return () => {
    return <p class="border-t border-[#EEF0F3] pt-4 text-xs leading-[18px] text-[#667085]">
      {componentSlots.default?.()}
    </p>;
  };
}, {
  name: "DataNote",
  inheritAttrs: false,
  props: []
});
