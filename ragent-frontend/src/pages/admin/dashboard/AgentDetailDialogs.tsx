import { refSetter } from "@/composables/component";
import { defineComponent, computed, shallowRef } from "vue";
import { ArrowDown, ArrowUp, Search } from "lucide-vue-next";
import { VIZ_COLORS } from "@/components/admin/vizTokens";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { AgentDashboardPerformance } from "@/services/dashboardService";
import { DataNote, DetailDialog, DialogSection, Meter, Stat, compact, number, percent, percentStat, ratio, successRateClass } from "./DashboardPrimitives";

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
const clockTime = (timestamp: number | null) => timestamp === null ? null : new Date(timestamp).toLocaleString("zh-CN", {
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false
});

/** 一行「标签 + 计数 + 占比条」。状态构成与回复形态都是同一个总量的去向，共用这一种写法。 */
const BreakdownRow = defineComponent((componentProps: {
  label: string;
  value: number;
  share: number | null;
  color?: string;
}, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  return () => {
    return <div class="flex items-center gap-3 py-1.5">
      <span class="flex w-24 shrink-0 items-center gap-1.5 text-xs text-[#667085]">
        <span class="h-1.5 w-1.5 shrink-0 rounded-full" style={{
          backgroundColor: componentProps.color === undefined ? VIZ_COLORS.accent : componentProps.color
        }} aria-hidden="true" />
        <span class="truncate">{componentProps.label}</span>
      </span>
      <span class="min-w-0 flex-1">
        <Meter value={componentProps.share} color={componentProps.color === undefined ? VIZ_COLORS.accent : componentProps.color} />
      </span>
      <span class="w-12 shrink-0 text-right text-xs font-medium tabular-nums text-[#101828]">
        {number(componentProps.value)}
      </span>
      <span class="w-12 shrink-0 text-right text-xs tabular-nums text-[#98A2B3]">
        {percent(componentProps.share)}
      </span>
    </div>;
  };
}, {
  name: "BreakdownRow",
  inheritAttrs: false,
  props: ["label", "value", "share", "color"]
});
/** 可排序表头。箭头只画在当前排序列上，其余列靠 hover 变深提示可点。 */
const SortableHead = defineComponent((componentProps: {
  label: string;
  sortKey: ToolSortKey;
  active: boolean;
  desc: boolean;
  onSort: (key: ToolSortKey) => void;
  className?: string;
}, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  const Arrow = computed(() => componentProps.desc ? ArrowDown : ArrowUp);
  return () => {
    return <th scope="col" class={cn("font-medium", componentProps.className)}>
      <button type="button" onClick={() => componentProps.onSort(componentProps.sortKey)} aria-sort={componentProps.active ? componentProps.desc ? "descending" : "ascending" : "none"} class={cn("inline-flex w-full items-center justify-end gap-0.5 transition-colors hover:text-[#667085]", "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F6EF7]", componentProps.active && "text-[#4F6EF7] hover:text-[#405FE8]")}>
        {componentProps.label}
        <Arrow.value class={cn("h-3 w-3", !componentProps.active && "opacity-0")} aria-hidden="true" />
      </button>
    </th>;
  };
}, {
  name: "SortableHead",
  inheritAttrs: false,
  props: ["label", "sortKey", "active", "desc", "onSort", "className"]
});
export const HealthDetailDialog = defineComponent((componentProps: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  data: AgentDashboardPerformance;
  windowLabel: string;
}, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  const _derived = computed(() => componentProps.data);
  const missing = computed(() => _derived.value.replies.total - _derived.value.replies.withBlocks);
  const states = computed(() => [{
    label: "正常回复",
    value: _derived.value.replies.normal,
    color: VIZ_COLORS.good
  }, {
    label: "待确认",
    value: _derived.value.replies.awaitingConfirm,
    color: VIZ_COLORS.warning
  }, {
    label: "中断",
    value: _derived.value.replies.interrupted,
    color: VIZ_COLORS.critical
  }, {
    label: "其他状态",
    value: _derived.value.replies.unknown,
    color: VIZ_COLORS.neutral
  }]);
  return () => {
    return <DetailDialog open={componentProps.open} onOpenChange={componentProps.onOpenChange} title="Agent 运行健康详情" windowLabel={componentProps.windowLabel} v-slots={{
      default: () => [<div class="space-y-6">
        <DialogSection title="汇总" v-slots={{
          default: () => [<div class="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <Stat label="助手回复" value={number(_derived.value.replies.total)} unit="条" />
            <Stat label="正常回复占比" value={percentStat(ratio(_derived.value.replies.normal, _derived.value.replies.total))} />
            <Stat label="轨迹覆盖率" value={percentStat(ratio(_derived.value.replies.withBlocks, _derived.value.replies.total))} />
            <Stat label="待确认" value={number(_derived.value.replies.awaitingConfirm)} unit="条" />
          </div>]
        }} />

        <DialogSection title="回复状态构成" v-slots={{
          default: () => [<div class="divide-y divide-[#F4F5F8]">
            {states.value.map(state => <BreakdownRow key={state.label} label={state.label} value={state.value} share={ratio(state.value, _derived.value.replies.total)} color={state.color} />)}
          </div>]
        }} />

        {/* 覆盖率是后面几张卡的共同分母，把分子分母摊开写，省得每张卡各解释一遍 */}
        <DialogSection title="轨迹覆盖口径" v-slots={{
          default: () => [<p class="text-xs leading-5 text-[#667085]">
            有轨迹的回复 <span class="font-medium tabular-nums text-[#101828]">{number(_derived.value.replies.withBlocks)}</span> ÷
            全部回复 <span class="tabular-nums">{number(_derived.value.replies.total)}</span> ={" "}
            <span class="font-semibold tabular-nums text-[#101828]">
              {percent(ratio(_derived.value.replies.withBlocks, _derived.value.replies.total))}
            </span>
            。余下 <span class="tabular-nums">{number(missing.value)}</span> 条缺少执行轨迹，不代表未调用工具，工具与确认统计均未覆盖。
          </p>]
        }} />

        <DataNote v-slots={{
          default: () => ["\u72B6\u6001\u4EE5\u7EDF\u8BA1\u65F6\u523B\u7684\u6700\u65B0\u503C\u4E3A\u51C6\uFF0C\u56DE\u590D\u5728\u540E\u7EED\u5904\u7406\u540E\u53EF\u80FD\u53D8\u66F4\u72B6\u6001\u4F46\u4ECD\u5F52\u5C5E\u539F\u7A97\u53E3\u3002\u300C\u4E2D\u65AD\u300D\u5305\u542B\u4E3B\u52A8\u505C\u6B62\u4E0E\u6267\u884C\u5F02\u5E38\uFF0C\u6682\u65E0\u6CD5\u533A\u5206\u3002\u72B6\u6001\u53CD\u6620\u56DE\u590D\u7684\u5B8C\u7ED3\u60C5\u51B5\uFF0C\u4E0D\u7B49\u540C\u4E8E\u4EFB\u52A1\u662F\u5426\u5B8C\u6210\u3002"]
        }} />
      </div>]
    }} />;
  };
}, {
  name: "HealthDetailDialog",
  inheritAttrs: false,
  props: ["open", "onOpenChange", "data", "windowLabel"]
});
export const ToolDetailDialog = defineComponent((componentProps: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  data: AgentDashboardPerformance;
  windowLabel: string;
}, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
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
    const matched = keyword ? _derived2.value.tools.topTools.filter(tool => tool.displayName.toLowerCase().includes(keyword) || tool.name.toLowerCase().includes(keyword)) : [..._derived2.value.tools.topTools];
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
  const listedCalls = computed(() => _derived2.value.tools.topTools.reduce((sum, tool) => sum + tool.count, 0));
  const otherCalls = computed(() => Math.max(0, _derived2.value.tools.total - listedCalls.value));
  const onSort = (key: ToolSortKey) => {
    if (key === sortKey.value) {
      setDesc(prev => !prev);
      return;
    }
    setSortKey(key);
    setDesc(true);
  };
  return () => {
    return <DetailDialog open={componentProps.open} onOpenChange={componentProps.onOpenChange} title="工具调用详情" windowLabel={componentProps.windowLabel} v-slots={{
      default: () => [<div class="space-y-6">
        <DialogSection title="汇总" v-slots={{
          default: () => [<div class="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <Stat label="工具调用总数" value={_derived2.value.replies.withBlocks > 0 ? number(_derived2.value.tools.total) : null} unit="次" />
            <Stat label="工具调用成功率" value={percentStat(ratio(_derived2.value.tools.done, _derived2.value.tools.total))} />
            <Stat label="每条回复平均调用" value={_derived2.value.tools.callsPerRecordedReply?.toFixed(2) ?? null} unit="次" />
            <Stat label="知识检索" value={_derived2.value.replies.withBlocks > 0 ? number(_derived2.value.tools.knowledgeSearchCalls) : null} unit="次" />
          </div>]
        }} />

        {_derived2.value.tools.total > 0 && <DialogSection title="调用状态构成" v-slots={{
          default: () => [<div class="divide-y divide-[#F4F5F8]">
              <BreakdownRow label="完成" value={_derived2.value.tools.done} share={ratio(_derived2.value.tools.done, _derived2.value.tools.total)} color={VIZ_COLORS.good} />
              <BreakdownRow label="失败" value={_derived2.value.tools.failed} share={ratio(_derived2.value.tools.failed, _derived2.value.tools.total)} color={VIZ_COLORS.critical} />
              <BreakdownRow label="中断" value={_derived2.value.tools.interrupted} share={ratio(_derived2.value.tools.interrupted, _derived2.value.tools.total)} color={VIZ_COLORS.warning} />
              <BreakdownRow label="其他状态" value={_derived2.value.tools.other} share={ratio(_derived2.value.tools.other, _derived2.value.tools.total)} color={VIZ_COLORS.neutral} />
            </div>]
        }} />}

        {_derived2.value.replies.withBlocks > 0 && <DialogSection title="回复形态" v-slots={{
          default: () => [<div class="divide-y divide-[#F4F5F8]">
              <BreakdownRow label="直接回答" value={_derived2.value.replies.directReplies} share={ratio(_derived2.value.replies.directReplies, _derived2.value.replies.withBlocks)} color={VIZ_COLORS.reference} />
              <BreakdownRow label="单工具回复" value={_derived2.value.replies.singleToolReplies} share={ratio(_derived2.value.replies.singleToolReplies, _derived2.value.replies.withBlocks)} color={VIZ_COLORS.accentAlt} />
              <BreakdownRow label="多工具回复" value={_derived2.value.replies.multiToolReplies} share={ratio(_derived2.value.replies.multiToolReplies, _derived2.value.replies.withBlocks)} color={VIZ_COLORS.accent} />
            </div>]
        }} />}

        <DialogSection title="工具明细" action={<div class="relative w-48">
              <Search class="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#B0B8C4]" aria-hidden="true" />
              <Input value={query.value} onInput={event => setQuery((event.target as HTMLInputElement).value)} placeholder="搜索工具名称" aria-label="搜索工具名称" className="h-8 rounded-lg border-[#EAECF0] bg-white pl-8 text-xs" />
            </div>} v-slots={{
          default: () => [_derived2.value.tools.topTools.length === 0 ? <p class="rounded-xl border border-dashed border-[#EAECF0] px-4 py-6 text-center text-sm text-[#667085]">
              当前统计范围内没有工具调用轨迹。
            </p> : (/* 表体单独滚动，表头钉住：工具数变多时弹框自身高度不动 */
          <div class="max-h-[264px] overflow-y-auto">
              <table class="w-full min-w-[600px] border-collapse text-xs">
                <thead class="sticky top-0 z-10 bg-white">
                  <tr class="h-8 text-left align-middle text-[#98A2B3] [&>th]:border-b [&>th]:border-[#EEF0F3] [&>th]:font-medium">
                    <th scope="col" class="w-40 pr-3">
                      工具名称
                    </th>
                    <SortableHead label="调用次数" sortKey="count" active={sortKey.value === "count"} desc={desc.value} onSort={onSort} className="w-20 pr-3 text-right" />
                    {/*
                      与首页那张表同一种排法：百分数在左、条形接着往右伸，表头右边缘对齐百分数的 44px 盒子。
                      两处是同一份数据，排法不该一处一个样
                     */}
                    <th scope="col" class="w-[150px] pr-3 font-medium">
                      <span class="block w-11 text-right">占比</span>
                    </th>
                    <SortableHead label="失败数" sortKey="failed" active={sortKey.value === "failed"} desc={desc.value} onSort={onSort} className="w-16 pr-3 text-right" />
                    <SortableHead label="成功率" sortKey="successRate" active={sortKey.value === "successRate"} desc={desc.value} onSort={onSort} className="w-16 pr-3 text-right" />
                    <SortableHead label="最近调用" sortKey="lastCallAt" active={sortKey.value === "lastCallAt"} desc={desc.value} onSort={onSort} className="w-[86px] text-right" />
                  </tr>
                </thead>
                <tbody class="divide-y divide-[#F4F5F8]">
                  {rows.value.map(tool => <tr key={tool.name} class="h-10 align-middle">
                      <td class="max-w-40 truncate pr-3 font-medium text-[#101828]" title={tool.name}>
                        {tool.displayName}
                      </td>
                      <td class="pr-3 text-right tabular-nums text-[#101828]">
                        {number(tool.count)}
                      </td>
                      <td class="pr-3">
                        <div class="flex items-center gap-2.5">
                          <span class="w-11 shrink-0 text-right tabular-nums text-[#667085]">
                            {percent(ratio(tool.count, _derived2.value.tools.total))}
                          </span>
                          <Meter className="min-w-[24px] flex-1" value={ratio(tool.count, _derived2.value.tools.total)} />
                        </div>
                      </td>
                      <td class="pr-3 text-right tabular-nums" style={{
                    color: tool.failed > 0 ? VIZ_COLORS.critical : VIZ_COLORS.neutral
                  }}>
                        {number(tool.failed)}
                      </td>
                      <td class={cn("pr-3 text-right font-medium tabular-nums", successRateClass(tool.successRate))}>
                        {percent(tool.successRate)}
                      </td>
                      <td class="text-right tabular-nums text-[#667085]">
                        {clockTime(tool.lastCallAt) ?? <span class="text-[#B0B8C4]">—</span>}
                      </td>
                    </tr>)}
                  {rows.value.length === 0 && <tr>
                      <td colspan={6} class="h-16 text-center text-[#98A2B3]">
                        没有匹配「{query.value}」的工具
                      </td>
                    </tr>}
                </tbody>
                {/* 残余桶固定在表尾，不参与搜索与排序：它不是一个工具，是这张表之外的量 */}
                {otherCalls.value > 0 && <tfoot>
                    <tr class="h-10 align-middle border-t border-[#EEF0F3] text-[#667085]">
                      <td class="pr-3 font-medium">其他工具</td>
                      <td class="pr-3 text-right tabular-nums">{number(otherCalls.value)}</td>
                      <td class="pr-3">
                        <div class="flex items-center gap-2.5">
                          <span class="w-11 shrink-0 text-right tabular-nums">
                            {percent(ratio(otherCalls.value, _derived2.value.tools.total))}
                          </span>
                          <Meter className="min-w-[24px] flex-1" value={ratio(otherCalls.value, _derived2.value.tools.total)} color={VIZ_COLORS.neutral} />
                        </div>
                      </td>
                      <td class="pr-3 text-right tabular-nums text-[#98A2B3]">—</td>
                      <td class="pr-3 text-right tabular-nums text-[#98A2B3]">—</td>
                      <td class="text-right tabular-nums text-[#98A2B3]">—</td>
                    </tr>
                  </tfoot>}
              </table>
            </div>)]
        }} />

        {/* 中文句子不能跨源码行折——JSX 会把换行并成一个空格，读者会看到句号后多一格 */}
        <DataNote v-slots={{
          default: () => ["\u6392\u540D\u4E4B\u5916\u7684\u5DE5\u5177\u4EC5\u6709\u603B\u91CF\uFF0C\u8868\u5C3E\u7559\u7834\u6298\u53F7\u800C\u975E 0\u3002\u6210\u529F\u7387\u5206\u6BCD\u4E3A\u8BE5\u5DE5\u5177\u5168\u90E8\u8C03\u7528\uFF0C\u542B\u4E2D\u65AD\u7B49\u72B6\u6001\uFF0C\u5931\u8D25\u6570\u5E76\u975E\u8865\u6570\u3002\u300C\u6700\u8FD1\u8C03\u7528\u300D\u53D6\u81EA\u6240\u5728\u56DE\u590D\u7684\u521B\u5EFA\u65F6\u95F4\uFF0C\u6682\u65E0\u5355\u6B21\u8C03\u7528\u65F6\u95F4\u6233\u4E0E\u8017\u65F6\u3002"]
        }} />
      </div>]
    }} />;
  };
}, {
  name: "ToolDetailDialog",
  inheritAttrs: false,
  props: ["open", "onOpenChange", "data", "windowLabel"]
});
export const ConfirmDetailDialog = defineComponent((componentProps: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  data: AgentDashboardPerformance;
  windowLabel: string;
}, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  const _derived3 = computed(() => componentProps.data);
  const decided = computed(() => _derived3.value.confirmations.approved + _derived3.value.confirmations.denied);
  const states = computed(() => [{
    label: "已批准",
    value: _derived3.value.confirmations.approved,
    color: VIZ_COLORS.good
  }, {
    label: "已拒绝",
    value: _derived3.value.confirmations.denied,
    color: VIZ_COLORS.critical
  }, {
    label: "待确认",
    value: _derived3.value.confirmations.pending,
    color: VIZ_COLORS.warning
  }, {
    label: "已过期",
    value: _derived3.value.confirmations.expired,
    color: VIZ_COLORS.neutral
  }, {
    label: "其他状态",
    value: _derived3.value.confirmations.other,
    color: VIZ_COLORS.neutral
  }]);
  return () => {
    return <DetailDialog open={componentProps.open} onOpenChange={componentProps.onOpenChange} title="人工确认详情" windowLabel={componentProps.windowLabel} v-slots={{
      default: () => [<div class="space-y-6">
        <DialogSection title="汇总" v-slots={{
          default: () => [<div class="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <Stat label="确认卡" value={number(_derived3.value.confirmations.total)} unit="张" />
            <Stat label="批准率" value={percentStat(_derived3.value.confirmations.approvalRate)} />
            <Stat label="待确认" value={number(_derived3.value.confirmations.pending)} unit="张" />
            <Stat label="已过期" value={number(_derived3.value.confirmations.expired)} unit="张" />
          </div>]
        }} />

        {_derived3.value.confirmations.total > 0 ? <>
            <DialogSection title="状态构成" v-slots={{
            default: () => [<div class="divide-y divide-[#F4F5F8]">
                {states.value.map(state => <BreakdownRow key={state.label} label={state.label} value={state.value} share={ratio(state.value, _derived3.value.confirmations.total)} color={state.color} />)}
              </div>]
          }} />

            {/* 批准率的分子分母直接写出来：它与上面那张表用的不是同一个分母，不写清就会被当成占总数的比例 */}
            <DialogSection title="批准率口径" v-slots={{
            default: () => [<p class="text-xs leading-5 text-[#667085]">
                已批准 <span class="font-medium tabular-nums text-[#101828]">{number(_derived3.value.confirmations.approved)}</span> ÷
                （已批准 <span class="tabular-nums">{number(_derived3.value.confirmations.approved)}</span> + 已拒绝{" "}
                <span class="tabular-nums">{number(_derived3.value.confirmations.denied)}</span> ={" "}
                <span class="tabular-nums">{number(decided.value)}</span>） ={" "}
                <span class="font-semibold tabular-nums text-[#101828]">
                  {percent(_derived3.value.confirmations.approvalRate)}
                </span>
                。待确认与已过期这 {number(_derived3.value.confirmations.pending + _derived3.value.confirmations.expired)} 张还没有结论，不进分母。
              </p>]
          }} />

            {_derived3.value.confirmations.topTools.length > 0 && (/* 换了计数单位：上面几段数的是卡，这一段数的是卡里的调用，所以它不与上表同分母 */
          <DialogSection title="涉及的工具（按调用计）" v-slots={{
            default: () => [<div class="max-h-[220px] overflow-y-auto">
                  <table class="w-full border-collapse text-xs">
                    <thead class="sticky top-0 z-10 bg-white">
                      <tr class="h-8 text-left align-middle text-[#98A2B3] [&>th]:border-b [&>th]:border-[#EEF0F3] [&>th]:font-medium">
                        <th scope="col" class="pr-3">
                          工具名称
                        </th>
                        <th scope="col" class="w-20 pr-3 text-right">
                          调用次数
                        </th>
                        <th scope="col" class="w-16 pr-3 text-right">
                          已批准
                        </th>
                        <th scope="col" class="w-16 pr-3 text-right">
                          已拒绝
                        </th>
                        <th scope="col" class="w-16 text-right">
                          未裁决
                        </th>
                      </tr>
                    </thead>
                    <tbody class="divide-y divide-[#F4F5F8]">
                      {_derived3.value.confirmations.topTools.map(tool => {
                    const undecided = Math.max(0, tool.calls - tool.approved - tool.denied);
                    return <tr key={tool.name} class="h-10 align-middle">
                            <td class="truncate pr-3 font-medium text-[#101828]" title={tool.name}>
                              {tool.displayName}
                            </td>
                            <td class="pr-3 text-right tabular-nums text-[#101828]">
                              {number(tool.calls)}
                            </td>
                            <td class="pr-3 text-right tabular-nums" style={{
                        color: tool.approved > 0 ? VIZ_COLORS.good : VIZ_COLORS.neutral
                      }}>
                              {number(tool.approved)}
                            </td>
                            <td class="pr-3 text-right tabular-nums" style={{
                        color: tool.denied > 0 ? VIZ_COLORS.critical : VIZ_COLORS.neutral
                      }}>
                              {number(tool.denied)}
                            </td>
                            <td class="text-right tabular-nums text-[#98A2B3]">
                              {number(undecided)}
                            </td>
                          </tr>;
                  })}
                    </tbody>
                  </table>
                </div>]
          }} />)}
          </> : <p class="rounded-xl border border-dashed border-[#EAECF0] px-4 py-6 text-center text-sm text-[#667085]">
            当前统计范围内没有确认卡片。
          </p>}

        <DataNote v-slots={{
          default: () => ["\u5F53\u524D\u4EC5\u63D0\u4F9B\u805A\u5408\u7EDF\u8BA1\uFF0C\u6682\u65E0\u9010\u5F20\u5361\u7247\u7684\u7B5B\u9009\u5217\u8868\u3002\u5DE5\u5177\u8868\u6309\u300C\u8C03\u7528\u300D\u8BA1\u6570\uFF0C\u4E00\u5F20\u5361\u53EF\u542B\u591A\u4E2A\u8C03\u7528\u4E14\u6574\u5361\u88C1\u51B3\uFF0C\u56E0\u6B64\u5404\u5DE5\u5177\u8C03\u7528\u603B\u548C\u53EF\u80FD\u5927\u4E8E\u5361\u7247\u6570\u3002\u786E\u8BA4\u5361\u6309\u6240\u5C5E\u56DE\u590D\u7684\u521B\u5EFA\u65F6\u95F4\u5F52\u7A97\u53E3\uFF0C\u72B6\u6001\u4EE5\u7EDF\u8BA1\u65F6\u523B\u4E3A\u51C6\u3002"]
        }} />
      </div>]
    }} />;
  };
}, {
  name: "ConfirmDetailDialog",
  inheritAttrs: false,
  props: ["open", "onOpenChange", "data", "windowLabel"]
});
export const MemoryDetailDialog = defineComponent((componentProps: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  data: AgentDashboardPerformance;
  windowLabel: string;
}, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  const _derived4 = computed(() => componentProps.data);
  const before = computed(() => _derived4.value.memory.contextCharsBefore);
  const after = computed(() => _derived4.value.memory.contextCharsAfter);
  const saved = computed(() => Math.max(0, before.value - after.value));
  const net = computed(() => _derived4.value.memory.addedMemories - _derived4.value.memory.invalidatedMemories);
  // 字符数只来自记了字符的那批压缩事件，求「平均每次」时分母只能用它，不能用压缩总次数
  const sampled = computed(() => _derived4.value.memory.compactionsWithChars);
  const unsampled = computed(() => Math.max(0, _derived4.value.memory.compactions - sampled.value));
  return () => {
    return <DetailDialog open={componentProps.open} onOpenChange={componentProps.onOpenChange} title="记忆与上下文详情" windowLabel={componentProps.windowLabel} v-slots={{
      default: () => [<div class="space-y-6">
        <DialogSection title="上下文压缩" v-slots={{
          default: () => [<div class="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <Stat label="压缩次数" value={number(_derived4.value.memory.compactions)} unit="次" />
            <Stat label="缩减比例" value={percentStat(_derived4.value.memory.contextReductionPct)} />
            {/* 这两格是窗口内的合计而不是某一次的量，标签里写明「合计」，省得被读成单次压缩的前后 */}
            <Stat label="压缩前合计" value={compact(before.value)} unit="字符" />
            <Stat label="压缩后合计" value={compact(after.value)} unit="字符" />
          </div>]
        }} />

        {before.value > 0 ? <DialogSection title="压缩效果" v-slots={{
          default: () => [<div class="space-y-2.5">
              {[{
              label: "压缩前",
              value: before.value,
              width: 100,
              color: VIZ_COLORS.reference
            }, {
              label: "压缩后",
              value: after.value,
              width: after.value / before.value * 100,
              color: VIZ_COLORS.accent
            }].map(bar => <div key={bar.label} class="flex items-center gap-3">
                  <span class="w-12 shrink-0 text-xs text-[#667085]">{bar.label}</span>
                  <span class="min-w-0 flex-1">
                    <Meter value={bar.width} color={bar.color} className="h-2" />
                  </span>
                  <span class="w-24 shrink-0 text-right text-xs tabular-nums text-[#101828]">
                    {number(bar.value)}
                    <span class="ml-1 font-normal text-[#98A2B3]">字符</span>
                  </span>
                </div>)}
            </div>, <p class="mt-3 text-xs text-[#667085]">
              共省下 <span class="font-semibold tabular-nums text-[#101828]">{number(saved.value)}</span> 个字符，相当于压缩前的{" "}
              <span class="font-semibold tabular-nums text-[#101828]">{percent(_derived4.value.memory.contextReductionPct)}</span>。
            </p>, sampled.value > 0 && (/* 分母写在句子里：这两个平均值除的是「记了字符的那 N 次」，不是上面那格压缩总次数 */
          <p class="mt-1.5 text-xs text-[#667085]">
                平均每次 <span class="font-semibold tabular-nums text-[#101828]">
                  {number(Math.round(before.value / sampled.value))}
                </span> → <span class="font-semibold tabular-nums text-[#101828]">
                  {number(Math.round(after.value / sampled.value))}
                </span> 字符，取自 <span class="tabular-nums">{number(sampled.value)}</span> 次记录了压缩前后字符数的压缩
                {unsampled.value > 0 && <>
                    ，另有 <span class="tabular-nums">{number(unsampled.value)}</span> 次没有记录，不进这两个平均值
                  </>}
                。
              </p>)]
        }} /> : <DialogSection title="压缩效果" v-slots={{
          default: () => [<p class="text-xs leading-5 text-[#667085]">
              {_derived4.value.memory.compactions === 0 ? "本窗口未触发上下文压缩，因此没有压缩前后的字符数可比。" : `本窗口 ${number(_derived4.value.memory.compactions)} 次压缩都没有记录压缩前后字符数，因此算不出缩减比例与平均值。`}
            </p>]
        }} />}

        <DialogSection title="长期记忆变化" v-slots={{
          default: () => [<div class="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <Stat label="有效条数" value={number(_derived4.value.memory.activeMemories)} unit="条" />
            <Stat label="窗口内新增" value={number(_derived4.value.memory.addedMemories)} unit="条" />
            <Stat label="窗口内失效" value={number(_derived4.value.memory.invalidatedMemories)} unit="条" />
            <Stat label="净增长" value={`${net.value > 0 ? "+" : ""}${number(net.value)}`} unit="条" />
          </div>, _derived4.value.memory.addedMemories + _derived4.value.memory.invalidatedMemories > 0 && <div class="mt-4 divide-y divide-[#F4F5F8]">
              <BreakdownRow label="新增" value={_derived4.value.memory.addedMemories} share={ratio(_derived4.value.memory.addedMemories, _derived4.value.memory.addedMemories + _derived4.value.memory.invalidatedMemories)} color={VIZ_COLORS.accent} />
              <BreakdownRow label="失效" value={_derived4.value.memory.invalidatedMemories} share={ratio(_derived4.value.memory.invalidatedMemories, _derived4.value.memory.addedMemories + _derived4.value.memory.invalidatedMemories)} color={VIZ_COLORS.neutral} />
            </div>]
        }} />

        <DataNote v-slots={{
          default: () => ["\u538B\u7F29\u7EDF\u8BA1\u7684\u662F\u5B57\u7B26\u6570\u800C\u975E Token\uFF0C\u7F29\u51CF\u6BD4\u4F8B\u4E0D\u7B49\u4E8E Token \u8282\u7701\u7387\u3002\u5B57\u7B26\u91CF\u4EC5\u6765\u81EA\u8BB0\u5F55\u4E86\u524D\u540E\u503C\u7684", " ", number(sampled.value), "\u6B21\u538B\u7F29\uFF0C\u300C\u5E73\u5747\u6BCF\u6B21\u300D\u4E5F\u4EE5\u6B64\u4E3A\u5206\u6BCD\u3002\u6709\u6548\u6761\u6570\u4E3A\u622A\u81F3\u7EDF\u8BA1\u65F6\u523B\u7684\u5B58\u91CF\uFF0C\u4E0D\u53D7\u7A97\u53E3\u9650\u5236\u3002\u6682\u65E0\u9010\u6B21\u538B\u7F29\u4E0E\u9010\u6761\u8BB0\u5FC6\u7684\u53D8\u66F4\u660E\u7EC6\u3002"]
        }} />
      </div>]
    }} />;
  };
}, {
  name: "MemoryDetailDialog",
  inheritAttrs: false,
  props: ["open", "onOpenChange", "data", "windowLabel"]
});
