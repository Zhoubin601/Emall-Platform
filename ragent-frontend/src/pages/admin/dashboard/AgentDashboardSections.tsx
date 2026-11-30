import { refSetter } from "@/composables/component";
import { defineComponent, computed, shallowRef } from "vue";
import { Info } from "lucide-vue-next";
import { DetailButton } from "@/components/admin/DashboardCard";
import { VIZ_COLORS } from "@/components/admin/vizTokens";
import { cn } from "@/lib/utils";
import type { AgentDashboardPerformance } from "@/services/dashboardService";
import { ConfirmDetailDialog, HealthDetailDialog, MemoryDetailDialog, ToolDetailDialog } from "./AgentDetailDialogs";
import { Card, Empty, LegendDot, Meter, Ring, Stat, compact, number, percent, percentStat, ratio, successRateClass } from "./DashboardPrimitives";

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
const replyStates = (replies: AgentDashboardPerformance["replies"]) => [{
  label: "正常回复",
  value: replies.normal,
  color: VIZ_COLORS.good
}, {
  label: "待确认",
  value: replies.awaitingConfirm,
  color: VIZ_COLORS.warning
}, {
  label: "中断",
  value: replies.interrupted,
  color: VIZ_COLORS.critical
}, ...(replies.unknown > 0 ? [{
  label: "其他状态",
  value: replies.unknown,
  color: VIZ_COLORS.neutral
}] : [])];

/** Agent 运行健康：三列状态数字 + 覆盖率 + 状态分布条，右上开详情。 */
export const AgentRunHealth = defineComponent((componentProps: CardProps, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  const open = shallowRef(false),
    setOpen = refSetter(open);
  const _derived = computed(() => componentProps.data);
  return () => {
    if (_derived.value.replies.total === 0) {
      return <Card className={cn("flex min-h-[268px] flex-col", componentProps.className)} title="Agent 运行健康" v-slots={{
        default: () => [<Empty v-slots={{
          default: () => ["\u6682\u65E0\u52A9\u624B\u56DE\u590D\u8BB0\u5F55\uFF0C\u4EA7\u751F\u56DE\u590D\u540E\u8FD9\u91CC\u663E\u793A\u72B6\u6001\u6784\u6210\u3002"]
        }} />]
      }} />;
    }
    const states = computed(() => replyStates(_derived.value.replies));
    const coverage = computed(() => ratio(_derived.value.replies.withBlocks, _derived.value.replies.total));
    /*
     * 顶部固定三列：把「其他状态」也摆上来会让这排随数据在三列与四列之间跳，
     * 它的量本来就小，交给下面那条分布条的图例带出计数就够了
     */
    const primary = computed(() => states.value.slice(0, 3));
    const extras = computed(() => states.value.slice(3));
    return <>
      <Card
      /*
       * 与左侧流量卡同高：卡内容拉成 flex 列，多出来的高度由下面那层摊掉，两卡下沿才对得上。
       * 下限与流量卡同为 268——它比这张卡自己的内容还高时，第二层就由这个下限说了算，
       * 左边把图压矮也白压
       */ className={cn("flex min-h-[268px] flex-col", componentProps.className)} title="Agent 运行健康" action={<DetailButton onClick={() => setOpen(true)} />} hint={<>
            统计窗口内助手回复的完结状态，不等同于任务成功率。中断包含主动停止与执行异常。未覆盖的{" "}
            {number(_derived.value.replies.total - _derived.value.replies.withBlocks)} 条缺少执行轨迹，未纳入统计。
          </>} v-slots={{
        default: () => [<div class="flex flex-col gap-4">
          {/* 状态横排成格：竖排三行时每行只用掉右端一个数字，剩下的宽度全是空的，卡还高出一倍 */}
          <div class="grid grid-cols-3 gap-x-3">
            {primary.value.map(state => <div key={state.label} class="min-w-0">
                <p class="flex items-center gap-1.5 text-xs leading-4 text-[#667085]">
                  <span class="h-1.5 w-1.5 shrink-0 rounded-full" style={{
                  backgroundColor: state.color
                }} aria-hidden="true" />
                  <span class="truncate">{state.label}</span>
                </p>
                {/*
                  计数与占比上下两行，不并排：并排时「100」和「90.9%」中间只有一个空格，
                  两个数会先读成一个数（一百九十点九），换行后计数是主、占比是注，主次立刻分开
                 */}
                <p class="mt-2 text-[22px] font-semibold leading-none tracking-tight text-[#101828]">
                  {number(state.value)}
                </p>
                <p class="mt-1.5 text-xs leading-4 tabular-nums text-[#98A2B3]">
                  {percent(ratio(state.value, _derived.value.replies.total))}
                </p>
              </div>)}
          </div>

          {/* 标签与读数一行、条另起一行：三段挤成一行时条只剩半截宽，读不出它填了多少 */}
          <div>
            <div class="flex items-baseline justify-between gap-3">
              <span class="text-xs leading-4 text-[#667085]">轨迹覆盖率</span>
              <span class="text-sm font-semibold tabular-nums text-[#101828]">{percent(coverage.value)}</span>
            </div>
            <div class="mt-2">
              <Meter value={coverage.value} />
            </div>
          </div>

          <div>
            <p class="mb-2 text-xs leading-4 text-[#667085]">回复状态分布</p>
            {/* 段间 2px 用表面色留缝，相邻两段靠缝隙分开，不给标记描边；色点交给下面的图例 */}
            <div class="flex h-2 gap-0.5 overflow-hidden rounded-full bg-[#F1F3F7]" aria-hidden="true">
              {states.value.filter(state => state.value > 0).map(state => <div key={state.label} style={{
                flex: `${state.value} 0 0`,
                minWidth: 3,
                backgroundColor: state.color
              }} />)}
            </div>
            {/*
              只给没上过场的段补图例：前三段的色点和计数就在上面那排里，
              整排图例会把同样三个数原样再念一遍，读者会以为是另一组统计
             */}
            {extras.value.length > 0 && <div class="mt-2.5 flex flex-wrap gap-x-4 gap-y-1.5">
                {extras.value.map(state => <LegendDot key={state.label} color={state.color} label={state.label} value={number(state.value)} />)}
              </div>}
          </div>

          {/*
            这行是对上面三个数字的限定，不是告警：黄底红框会把它读成「出事了」，
            而它要说的恰恰是「这三个数正常也不代表任务成功」。底色连同上下 16px 内边距一起去掉——
            一句限定语要用一个色块把自己框起来才站得住的话，那说明它没被写清楚；
            图标和灰字已经把它和上面的读数分开了，省下的 16px 直接进第二层的高度
           */}
          <p class="flex items-start gap-1.5 text-xs leading-[18px] text-[#667085]">
            <Info class="mt-px h-3.5 w-3.5 shrink-0 text-[#98A2B3]" aria-hidden="true" />
            正常回复不代表任务最终成功
          </p>
        </div>]
      }} />

      <HealthDetailDialog open={open.value} onOpenChange={setOpen} data={componentProps.data} windowLabel={componentProps.windowLabel} />
    </>;
  };
}, {
  name: "AgentRunHealth",
  inheritAttrs: false,
  props: ["data", "windowLabel", "className"]
});

/** 工具调用分析：一排六个读数给总体，表格给前六个工具，完整明细走弹框。 */
export const AgentToolAnalysis = defineComponent((componentProps: CardProps, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  const open = shallowRef(false),
    setOpen = refSetter(open);
  const _derived2 = computed(() => componentProps.data);
  const shown = computed(() => _derived2.value.tools.topTools.slice(0, TOOL_ROW_LIMIT));
  const shownCalls = computed(() => shown.value.reduce((sum, tool) => sum + tool.count, 0));
  const otherCalls = computed(() => Math.max(0, _derived2.value.tools.total - shownCalls.value));
  const missing = computed(() => _derived2.value.replies.total - _derived2.value.replies.withBlocks);
  /*
   * 这两个是比例不是计数，跟前四个读数不同量纲。并成一列各配一条细条，
   * 既凑齐这一排六个指标，又不让两个百分比顶着 20px 字号和「684 次」抢首读
   */
  const shapeRatios = computed(() => [{
    label: "直接回答占比",
    value: ratio(_derived2.value.replies.directReplies, _derived2.value.replies.withBlocks),
    color: VIZ_COLORS.reference
  }, {
    label: "多工具回复占比",
    value: ratio(_derived2.value.replies.multiToolReplies, _derived2.value.replies.withBlocks),
    color: VIZ_COLORS.accent
  }]);
  return () => {
    return <>
      <Card className={cn("dashboard-tool-card flex flex-col", componentProps.className)} title="工具调用分析" action={<DetailButton onClick={() => setOpen(true)} />} hint={<>
            {missing.value > 0 ? `有 ${number(missing.value)} 条回复缺少轨迹，未纳入统计。` : "仅统计有轨迹的回复。"}
            首页展示前 {TOOL_ROW_LIMIT} 个工具，其余计入总数。成功率分母为全部调用，含中断等状态。占比分母为有轨迹的回复（{number(_derived2.value.replies.withBlocks)} 条）。
          </>} v-slots={{
        default: () => [<div class="dashboard-tool-metrics mb-4 grid">
          <Stat label="工具调用总数" value={_derived2.value.replies.withBlocks > 0 ? number(_derived2.value.tools.total) : null} unit="次" />
          <Stat label="每条回复平均调用" value={_derived2.value.tools.callsPerRecordedReply?.toFixed(2) ?? null} unit="次" />
          <Stat label="知识检索" value={_derived2.value.replies.withBlocks > 0 ? number(_derived2.value.tools.knowledgeSearchCalls) : null} unit="次" />
          <Stat label="工具调用成功率" value={percentStat(ratio(_derived2.value.tools.done, _derived2.value.tools.total))} />
          {/*
            两个占比在窄屏并排、在宽屏（末列只有 1.4 份宽）叠成两行：并排时它们是同一行里的两个读数，
            叠起来时它们是末列里的两行，两种排法都不会跟左边四个计数混成一片
           */}
          <div class="dashboard-tool-shape grid min-w-0 gap-x-4 gap-y-2">
            {shapeRatios.value.map(item => <div key={item.label} class="min-w-0">
                <div class="flex items-baseline justify-between gap-2">
                  <span class="truncate text-xs leading-4 text-[#667085]">{item.label}</span>
                  <span class="shrink-0 text-xs font-semibold tabular-nums text-[#101828]">
                    {percent(item.value)}
                  </span>
                </div>
                <Meter className="mt-1.5 h-1" value={item.value} color={item.color} />
              </div>)}
          </div>
        </div>, _derived2.value.tools.total === 0 ? <Empty v-slots={{
          default: () => [_derived2.value.replies.withBlocks === 0 ? "暂无可统计的工具轨迹。" : "有轨迹的回复中没有工具调用，直接回答也可能是正常行为。"]
        }} /> : <div class="dashboard-tool-table overflow-x-auto">
            {/*
              数在左、条向右伸：五个读数挨着排在左半边，条形接着往右铺满剩下的宽度。
              反过来（条在左、数贴右边缘）时，「调用次数」与它右边的百分数中间隔着一整根条，
              两个本该连读的数被推到一行的两头，中间那段又没有标题——看起来就是"分布不均"。
              条形是占比的图形副本，跟百分数同一格、紧挨着放，读者的视线才不用跳
             */}
            <table class="w-full min-w-[520px] table-fixed border-collapse text-xs">
              <thead>
                {/*
                  表头只靠一条发丝线与首行分开：行高拉到 43px 后表头与数据已经分得清，
                  再加一条浅底色条就是在正文里又画一个容器
                 */}
                <tr class="h-8 text-left align-middle text-[#98A2B3] [&>th]:border-b [&>th]:border-[#EEF0F3] [&>th]:font-medium">
                  {/* 25% 在最窄的 1280 控制台里是 134px，装得下十个字的工具名，再长才截 */}
                  <th scope="col" class="w-[25%] pr-3">
                    工具名称
                  </th>
                  {/*
                    14% 在 1280 下是 75px，扣掉 pr-3 还有 63px，比最宽的表头「调用次数」宽 15px。
                    这一列不再按"三个数字列等宽"分，而是按各自标题的实宽给——等宽会把这一列
                    推到行中间去，而它该紧跟在工具名后面被连读
                   */}
                  <th scope="col" class="w-[14%] pr-3 text-right">
                    调用次数
                  </th>
                  {/*
                    表头右边缘与百分数右边缘对齐（同一个 44px 盒子），不是对齐整格右边缘：
                    这一格右边还有一根条，标题跑到条的另一头去，就没人认得它管的是哪个数。
                    44px 是「100.0%」的宽度
                   */}
                  <th scope="col" class="w-[32%] pr-4">
                    <span class="block w-11 text-right">占比</span>
                  </th>
                  <th scope="col" class="w-[14%] pr-3 text-right">
                    失败数
                  </th>
                  <th scope="col" class="w-[15%] text-right">
                    成功率
                  </th>
                </tr>
              </thead>
              <tbody class="divide-y divide-[#F4F5F8]">
                {shown.value.map(tool => <tr key={tool.name} class="h-[43px] align-middle">
                    <td class="truncate pr-3 font-medium text-[#101828]" title={tool.name}>
                      {tool.displayName}
                    </td>
                    <td class="pr-3 text-right tabular-nums text-[#101828]">
                      {number(tool.count)}
                    </td>
                    <td class="pr-4">
                      {/* 数在左、条在右：百分数各行都右对齐在同一个 44px 盒子里，条形从盒子右侧起跑，起点也就各行一致 */}
                      <div class="flex items-center gap-2.5">
                        <span class="w-11 shrink-0 text-right tabular-nums text-[#667085]">
                          {percent(ratio(tool.count, _derived2.value.tools.total))}
                        </span>
                        <Meter className="min-w-[24px] flex-1" value={ratio(tool.count, _derived2.value.tools.total)} />
                      </div>
                    </td>
                    {/* 失败为 0 时转中性灰：全表零失败还整列红字，会把「没事」读成「到处是事」 */}
                    <td class="pr-3 text-right tabular-nums" style={{
                  color: tool.failed > 0 ? VIZ_COLORS.critical : VIZ_COLORS.neutral
                }}>
                      {number(tool.failed)}
                    </td>
                    <td class={cn("text-right font-medium tabular-nums", successRateClass(tool.successRate))}>
                      {percent(tool.successRate)}
                    </td>
                  </tr>)}
              </tbody>
            </table>
            {/*
              残余不占第五行：四行是这张卡的高度上限，多一行就等于让表格随工具数往下长，
              首页也就重新变成要往下拉。完整二十行在弹框里，这里只回答「主要是哪几个工具」。
              这里也不再放一个「查看详情」——同一张卡开两道通往同一处的门，读者会以为是两个地方
             */}
            {otherCalls.value > 0 && <p class="mt-2.5 text-xs leading-4 text-[#98A2B3]">
                另有 {number(otherCalls.value)} 次调用（占 {percent(ratio(otherCalls.value, _derived2.value.tools.total))}）来自未进前{" "}
                {TOOL_ROW_LIMIT} 名的工具。
              </p>}
          </div>]
      }} />

      <ToolDetailDialog open={open.value} onOpenChange={setOpen} data={componentProps.data} windowLabel={componentProps.windowLabel} />
    </>;
  };
}, {
  name: "AgentToolAnalysis",
  inheritAttrs: false,
  props: ["data", "windowLabel", "className"]
});

/** 人工确认：总量与批准率打头，四个状态按点色区分，完整口径走弹框。 */
export const AgentConfirmations = defineComponent((componentProps: CardProps, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  const open = shallowRef(false),
    setOpen = refSetter(open);
  const _derived3 = computed(() => componentProps.data);
  return () => {
    if (_derived3.value.confirmations.total === 0) {
      return <Card className={cn("flex flex-col p-[18px]", componentProps.className)} title="人工确认" v-slots={{
        default: () => [<Empty v-slots={{
          default: () => [_derived3.value.replies.withBlocks === 0 ? "暂无可统计的确认轨迹。" : "当前统计范围内没有确认卡片。"]
        }} />]
      }} />;
    }

    /*
     * 只给状态点上色、数字与文字一律留深色：这四格是同一个总量的四个去向，
     * 真正要区分的是「哪一格」而不是「哪一格更重要」。数字也跟着染色的话，
     * 一眼扫过去会读成红的那格出了问题，而「已拒绝 7」本身可能正是该有的结果
     */
    const states = computed(() => [{
      label: "已批准",
      value: _derived3.value.confirmations.approved,
      color: VIZ_COLORS.good
    }, {
      label: "待确认",
      value: _derived3.value.confirmations.pending,
      color: VIZ_COLORS.warning
    }, {
      label: "已拒绝",
      value: _derived3.value.confirmations.denied,
      color: VIZ_COLORS.critical
    }, {
      label: "已过期",
      value: _derived3.value.confirmations.expired,
      color: VIZ_COLORS.neutral
    }, ...(_derived3.value.confirmations.other > 0 ? [{
      label: "其他状态",
      value: _derived3.value.confirmations.other,
      color: VIZ_COLORS.neutral
    }] : [])]);
    return <>
      <Card className={cn("flex flex-col p-[18px]", componentProps.className)} title="人工确认" action={<DetailButton onClick={() => setOpen(true)} />} hint={<>
            按卡计数。批准率仅含已批准与已拒绝的卡片，待确认与已过期不计入分母。
            {_derived3.value.confirmations.pending > 0 && `当前窗口有 ${number(_derived3.value.confirmations.pending)} 张待处理。`}
            {_derived3.value.confirmations.topTools.length > 0 && "详情中按调用计数，与此处按卡计数口径不同。"}
          </>} v-slots={{
        default: () => [<div class="flex flex-col gap-3">
          {/*
            环压到 64px 并且只承载批准率这一个数：做大它会成为整卡最重的一块，
            而这张卡真正的主角是下面那四格状态计数
           */}
          <div class="flex items-center gap-4">
            <Stat className="flex-1" label="确认卡" value={number(_derived3.value.confirmations.total)} unit="张" />
            <Ring value={_derived3.value.confirmations.approvalRate} label="批准率" />
          </div>

          <div class="grid grid-cols-2 gap-x-4 gap-y-0.5">
            {states.value.map(state => (
            /*
              标签与数字贴着排，不用两端对齐：格子有近 200px 宽而「已批准」和「34」加起来不到 80px，
              推到两端会在中间留一段空白，读者得横跨这段空白才能把数字认回它的标签。
              标签宽度定死，四格的数字仍然各自成列对得齐
            */
            <div key={state.label} class="flex items-center gap-2 py-0.5">
                <span class="flex w-16 shrink-0 items-center gap-1.5 text-xs text-[#667085]">
                  <span class="h-1.5 w-1.5 shrink-0 rounded-full" style={{
                  backgroundColor: state.color
                }} aria-hidden="true" />
                  <span class="truncate">{state.label}</span>
                </span>
                <span class="text-sm font-semibold tabular-nums text-[#101828]">
                  {number(state.value)}
                </span>
              </div>))}
          </div>

          {/*
            按工具拆分的那两行挪进了弹框：这张卡是右列的下半段，它和记忆卡的高度之和
            决定第三层有多高，而这两行回答的「主要是哪几件事在等人点头」属于明细而不是摘要。
            摘要是上面那两块——一共多少张、批了多少、四个去向各多少
           */}
        </div>]
      }} />

      <ConfirmDetailDialog open={open.value} onOpenChange={setOpen} data={componentProps.data} windowLabel={componentProps.windowLabel} />
    </>;
  };
}, {
  name: "AgentConfirmations",
  inheritAttrs: false,
  props: ["data", "windowLabel", "className"]
});

/** 记忆与上下文：三个读数 + 记忆增减 + 压缩前后对比条，完整口径走弹框。 */
export const AgentMemoryContext = defineComponent((componentProps: CardProps, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  const open = shallowRef(false),
    setOpen = refSetter(open);
  const _derived4 = computed(() => componentProps.data);
  const before = computed(() => _derived4.value.memory.contextCharsBefore);
  const after = computed(() => _derived4.value.memory.contextCharsAfter);
  // 净增长是上面两个数的差，不是另测的量：写出来只是省掉读者自己减一次
  const net = computed(() => _derived4.value.memory.addedMemories - _derived4.value.memory.invalidatedMemories);
  /*
   * 求平均只能用 compactionsWithChars 当分母：字符数那几列只有这批事件记了，
   * 拿 compactions 会把没记字符数的那几次也摊进去，把平均值摊小
   */
  const sampled = computed(() => _derived4.value.memory.compactionsWithChars);
  return () => {
    return <>
      <Card className={cn("flex flex-col p-[18px]", componentProps.className)} title="记忆与上下文" action={<DetailButton onClick={() => setOpen(true)} />} hint={<>
            缩减比例按字符数计算，不等于 Token 节省率。字符统计仅覆盖记录了前后值的{" "}
            {number(sampled.value)} 次压缩。长期记忆存量截至统计时刻，净增长 = 新增 − 失效。
          </>} v-slots={{
        default: () => [<div class="flex flex-col gap-3">
        <div>
          <div class="grid grid-cols-3 gap-x-3">
            <Stat label="上下文压缩" value={number(_derived4.value.memory.compactions)} unit="次" />
            <Stat label="上下文缩减" value={percentStat(_derived4.value.memory.contextReductionPct)} />
            <Stat label="有效长期记忆" value={number(_derived4.value.memory.activeMemories)} unit="条" />
          </div>

          {/* 这行是上一格「有效长期记忆」的增减来源，贴着它走，与下面的压缩条分属两件事 */}
          <p class="mt-2 text-xs tabular-nums text-[#98A2B3]">
            新增 {number(_derived4.value.memory.addedMemories)} · 失效 {number(_derived4.value.memory.invalidatedMemories)} · 净增长{" "}
            {net.value > 0 ? "+" : ""}
            {number(net.value)}
          </p>
        </div>

        {before.value > 0 ?
          // 「压缩前」定为满槽，「压缩后」按同一分母收缩：两条条长之比就是缩减比例
          <div>
            <div class="flex items-center gap-3">
              <div class="min-w-0 flex-1 space-y-2">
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
                }].map(bar => (/* 标签、条、读数并成一行：分成上下两层时两条对比条被读数隔开，量级差反而不好比 */
                <div key={bar.label} class="flex items-center gap-2.5">
                    <span class="w-10 shrink-0 text-xs text-[#667085]">{bar.label}</span>
                    <span class="min-w-0 flex-1">
                      <Meter value={bar.width} color={bar.color} />
                    </span>
                    {/*
                      定宽 80 且不许换行：读数最长是「999.9M 字符」＝71px，64 会让它折成两行，
                      两条条各多一行、整卡多 32px，而这张卡的高度直接进第三层。
                      宽出来的 16px 从中间那条比例条身上出，比例条只读长短，短一档不影响
                     */}
                    <span class="w-20 shrink-0 whitespace-nowrap text-right text-xs tabular-nums text-[#101828]">
                      {compact(bar.value)}
                      <span class="ml-1 font-normal text-[#98A2B3]">字符</span>
                    </span>
                  </div>))}
              </div>
              {/* 缩减比例贴在两条条的右侧、跨两行居中：它说的是这两条之间的关系，不属于任何一行 */}
              {_derived4.value.memory.contextReductionPct !== null && <span class="shrink-0 text-sm font-semibold tabular-nums text-[#101828]">
                  ↓ {_derived4.value.memory.contextReductionPct.toFixed(1)}%
                </span>}
            </div>
            {/*
              折回单次的「平均每次 A → B」留在弹框里：它要跟着「分母是 N 次有字符记录的压缩」
              一起读才不会被当成上面那个「压缩 N 次」，两句话在首页占两行，在弹框里本来就有
             */}
          </div> : (
          /*
           * 没有字符数时整块消失会读成"这张卡到这就画完了"，而实际是两种完全不同的情况：
           * 一次都没压缩，和压过但没记字符数。两句话分开写，不合并成一句含糊的"暂无数据"
           */
          <p class="text-xs text-[#98A2B3]">
            {_derived4.value.memory.compactions === 0 ? "本窗口未触发上下文压缩，因此没有压缩前后字符数。" : `本窗口 ${number(_derived4.value.memory.compactions)} 次压缩均未记录压缩前后字符数。`}
          </p>)}
        </div>]
      }} />

      <MemoryDetailDialog open={open.value} onOpenChange={setOpen} data={componentProps.data} windowLabel={componentProps.windowLabel} />
    </>;
  };
}, {
  name: "AgentMemoryContext",
  inheritAttrs: false,
  props: ["data", "windowLabel", "className"]
});
