import type { LucideIcon } from "lucide-vue-next";
import { refSetter, watchEffectWithCleanup } from "@/composables/component";
import { defineComponent, computed, shallowRef } from "vue";
import { Link, useParams } from "@/router/navigation";
import { AlertTriangle, ArrowLeft, CheckCircle2, RefreshCw, XCircle, Loader2, Activity, Clock, Zap, User, Calendar, Hash, X, Copy } from "lucide-vue-next";
import { toast } from "vue-sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { getRagTraceDetail, type RagTraceDetail } from "@/services/ragTraceService";
import { getErrorMessage } from "@/utils/error";
import TraceStatusChip from "@/pages/admin/traces/components/TraceStatusChip.vue";
import { clamp, formatDateTime, formatDuration, nodeTypeChipClass, normalizeStatus, prettifyNodeName, resolveNodeDuration, toTimestamp, type TimelineNode } from "@/pages/admin/traces/traceUtils";

// ============ 工具函数 ============

const decodeTraceId = (value?: string): string => {
  if (!value) return "";
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
};
const copyToClipboard = (text: string, label: string) => {
  navigator.clipboard.writeText(text).then(() => {
    toast.success(`${label} 已复制`);
  }).catch(() => {
    toast.error("复制失败");
  });
};

// ============ 状态颜色 ============

type StatusType = "success" | "failed" | "running" | "default";
const STATUS_COLORS: Record<StatusType, {
  dot: string;
  bar: string;
}> = {
  success: {
    dot: "bg-emerald-500",
    bar: "bg-emerald-400"
  },
  failed: {
    dot: "bg-red-500",
    bar: "bg-red-400"
  },
  running: {
    dot: "bg-amber-500",
    bar: "bg-amber-400"
  },
  default: {
    dot: "bg-slate-300",
    bar: "bg-slate-300"
  }
};
const getStatusColors = (status?: string | null) => {
  const normalized = normalizeStatus(status) as StatusType;
  return STATUS_COLORS[normalized] || STATUS_COLORS.default;
};

// ============ 子组件 ============
const MetricItem = defineComponent((componentProps: {
  icon: LucideIcon;
  label: string;
  value: string | number;
  variant?: "default" | "success" | "error" | "warning" | "primary";
}, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  const styles = {
    default: "text-slate-600",
    success: "text-emerald-600",
    error: "text-red-600",
    warning: "text-amber-600",
    primary: "text-blue-600"
  };
  return () => {
    return <div class="flex items-center gap-2 px-4 py-2">
        <componentProps.icon class={cn("h-4 w-4", styles[componentProps.variant === undefined ? "default" : componentProps.variant])} />
        <span class={cn("text-lg font-semibold", styles[componentProps.variant === undefined ? "default" : componentProps.variant])}>{componentProps.value}</span>
        <span class="text-xs text-slate-500">{componentProps.label}</span>
      </div>;
  };
}, {
  name: "MetricItem",
  inheritAttrs: false,
  props: ["icon", "label", "value", "variant"]
});
const TimeScale = defineComponent((componentProps: {
  totalMs: number;
}, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  const ticks = [0, 25, 50, 75, 100];
  return () => {
    return <div class="relative h-6 border-b border-slate-200">
        {ticks.map(percent => <div key={percent} class="absolute top-0 bottom-0 flex flex-col items-center" style={{
        left: `${percent}%`,
        transform: "translateX(-50%)"
      }}>
              <div class="w-px h-2 bg-slate-300" />
              <span class="text-[10px] text-slate-400 mt-0.5">
            {formatDuration(componentProps.totalMs * percent / 100)}
          </span>
            </div>)}
      </div>;
  };
}, {
  name: "TimeScale",
  inheritAttrs: false,
  props: ["totalMs"]
});
const WaterfallRow = defineComponent((componentProps: {
  node: TimelineNode & {
    depthValue: number;
    resolvedDurationMs: number;
    offsetMs: number;
    leftPercent: number;
    widthPercent: number;
  };
  nodeDisplayName: string;
  nodeStatus: string | null;
  isTopSlowest?: boolean;
  isSelected?: boolean;
  isRoot?: boolean;
  onSelect?: () => void;
}, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  const colors = computed(() => getStatusColors(componentProps.nodeStatus));
  const depth = computed(() => componentProps.isRoot ? 0 : Math.min(Math.max(componentProps.node.depthValue - 1, 0), 6));
  const clickable = computed(() => !!componentProps.onSelect);
  return () => {
    return <div onClick={componentProps.onSelect} class={cn("grid grid-cols-[minmax(180px,1fr)_120px_2fr_100px] gap-4 px-4 py-2.5 transition-colors group", clickable.value && "cursor-pointer hover:bg-slate-50/80", componentProps.isRoot && "bg-indigo-50/40 border-b border-indigo-100", componentProps.isTopSlowest && !componentProps.isSelected && !componentProps.isRoot && "bg-amber-50/40", componentProps.isSelected && "bg-blue-50/60 ring-1 ring-inset ring-blue-200")}>
        <div class="flex items-center gap-1.5 min-w-0">
          {depth.value > 0 && <div class="flex items-stretch self-stretch shrink-0">
                {Array.from({
            length: depth.value
          }).map((_, idx) => {
            const isLast = idx === depth.value - 1;
            return <span key={idx} class={cn("w-4 border-slate-200", "border-l", isLast && "border-b")} style={{
              marginTop: isLast ? -10 : 0
            }} />;
          })}
              </div>}
          <span class={cn("h-2 w-2 rounded-full shrink-0 transition-transform group-hover:scale-125", colors.value.dot)} />
          <span class={cn("truncate", componentProps.isRoot ? "text-sm font-semibold text-indigo-900" : "text-sm text-slate-700")} title={componentProps.nodeDisplayName}>
            {componentProps.nodeDisplayName}
          </span>
          {componentProps.isTopSlowest && !componentProps.isRoot && <Zap class="h-3 w-3 text-amber-500 shrink-0" />}
        </div>

        <div class="flex items-center">
          <span class={cn("text-xs px-2 py-0.5 rounded truncate font-medium", nodeTypeChipClass(componentProps.node.nodeType))} title={componentProps.node.nodeType || "-"}>
            {componentProps.node.nodeType || "-"}
          </span>
        </div>

        <div class="flex items-center">
          <div class="relative w-full h-6 bg-slate-50 rounded overflow-hidden">
            {[25, 50, 75].map(p => <div key={p} class="absolute top-0 bottom-0 w-px bg-slate-200" style={{
            left: `${p}%`
          }} />)}
            <div class={cn("absolute top-1 bottom-1 rounded transition-all", colors.value.bar, "group-hover:brightness-110")} style={{
            left: `${componentProps.node.leftPercent}%`,
            width: `${Math.max(componentProps.node.widthPercent, 0.5)}%`,
            minWidth: "4px"
          }} title={`${componentProps.nodeDisplayName} - ${formatDuration(componentProps.node.resolvedDurationMs)}`} />
          </div>
        </div>

        <div class="text-right">
          <p class="text-sm font-medium text-slate-700">
            {formatDuration(componentProps.node.resolvedDurationMs)}
          </p>
          <p class="text-[10px] text-slate-400">
            @{formatDuration(componentProps.node.offsetMs)}
          </p>
        </div>
      </div>;
  };
}, {
  name: "WaterfallRow",
  inheritAttrs: false,
  props: ["node", "nodeDisplayName", "nodeStatus", "isTopSlowest", "isSelected", "isRoot", "onSelect"]
});
const NodeDetailCard = defineComponent((componentProps: {
  node: TimelineNode | RagTraceDetail["nodes"][number];
  onClose: () => void;
}, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  const nodeStatus = computed(() => normalizeStatus(componentProps.node.status));
  const displayName = computed(() => prettifyNodeName(componentProps.node.nodeName || componentProps.node.methodName || componentProps.node.nodeId));
  const durationMs = computed(() => resolveNodeDuration(componentProps.node));
  return () => {
    return <Card v-slots={{
      default: () => [<CardHeader className="py-3 px-4" v-slots={{
        default: () => [<div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-2 min-w-0">
              <CardTitle className="text-sm font-medium text-slate-700 truncate" title={displayName.value} v-slots={{
              default: () => [displayName.value]
            }} />
              <TraceStatusChip status={componentProps.node.status} />
              <span class={cn("text-xs px-2 py-0.5 rounded font-medium", nodeTypeChipClass(componentProps.node.nodeType))}>
                {componentProps.node.nodeType || "-"}
              </span>
            </div>
            <Button variant="ghost" size="sm" onClick={componentProps.onClose} className="h-7 px-2 text-slate-500 hover:text-slate-800" v-slots={{
            default: () => [<X class="h-4 w-4" />]
          }} />
          </div>]
      }} />, <CardContent className="px-4 pb-4 pt-0 space-y-3" v-slots={{
        default: () => [<div class="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-2 text-xs">
            <DetailField label="Node Id" value={componentProps.node.nodeId} mono copyable />
            <DetailField label="Parent Node Id" value={componentProps.node.parentNodeId || "-"} mono copyable={!!componentProps.node.parentNodeId} />
            <DetailField label="耗时" value={formatDuration(durationMs.value)} highlight={nodeStatus.value === "failed" ? "error" : "primary"} />
            <DetailField label="深度" value={String(componentProps.node.depth ?? 0)} />
            <DetailField label="开始时间" value={formatDateTime(componentProps.node.startTime ?? undefined)} />
            <DetailField label="结束时间" value={formatDateTime(componentProps.node.endTime ?? undefined)} />
            {componentProps.node.className && <DetailField label="类" value={componentProps.node.className} mono />}
            {componentProps.node.methodName && <DetailField label="方法" value={componentProps.node.methodName} mono />}
          </div>, componentProps.node.errorMessage && <div class="flex items-start gap-2 p-3 bg-red-50 border border-red-200 rounded-lg">
                <AlertTriangle class="h-4 w-4 text-red-500 shrink-0 mt-0.5" />
                <div class="text-xs">
                  <p class="font-medium text-red-800 mb-1">错误信息</p>
                  <p class="text-red-700 whitespace-pre-wrap break-all">{componentProps.node.errorMessage}</p>
                </div>
              </div>, componentProps.node.extraData && <div>
                <p class="text-xs font-medium text-slate-500 mb-1">额外数据</p>
                <pre class="text-xs bg-slate-50 border border-slate-200 rounded p-2 overflow-x-auto whitespace-pre-wrap break-all text-slate-700">
                  {tryPrettyJson(componentProps.node.extraData)}
                </pre>
              </div>]
      }} />]
    }} />;
  };
}, {
  name: "NodeDetailCard",
  inheritAttrs: false,
  props: ["node", "onClose"]
});
const DetailField = defineComponent((componentProps: {
  label: string;
  value: string;
  mono?: boolean;
  copyable?: boolean;
  highlight?: "primary" | "error";
}, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  const highlightClass = computed(() => componentProps.highlight === "error" ? "text-red-600 font-medium" : componentProps.highlight === "primary" ? "text-blue-600 font-medium" : "text-slate-700");
  return () => {
    return <div class="flex items-center gap-2 min-w-0">
        <span class="text-slate-500 shrink-0">{componentProps.label}</span>
        <span class={cn("truncate", componentProps.mono && "font-mono", highlightClass.value, componentProps.copyable && "cursor-pointer hover:text-blue-600 transition-colors")} title={componentProps.value} onClick={componentProps.copyable ? () => copyToClipboard(componentProps.value, componentProps.label) : undefined}>
          {componentProps.value}
        </span>
        {componentProps.copyable && <Copy class="h-3 w-3 text-slate-300 shrink-0" />}
      </div>;
  };
}, {
  name: "DetailField",
  inheritAttrs: false,
  props: ["label", "value", "mono", "copyable", "highlight"]
});
function tryPrettyJson(raw: string): string {
  try {
    return JSON.stringify(JSON.parse(raw), null, 2);
  } catch {
    return raw;
  }
}

// ============ 主组件 ============

export const RagTraceDetailPage = defineComponent((componentProps: any, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  const params = useParams<{
    traceId: string;
  }>();
  const traceId = computed(() => decodeTraceId(params.traceId));
  const detailRequestRef = shallowRef(0);
  const detail = shallowRef<RagTraceDetail | null>(null),
    setDetail = refSetter(detail);
  const detailLoading = shallowRef(false),
    setDetailLoading = refSetter(detailLoading);
  const activeNodeId = shallowRef<string | null>(null),
    setActiveNodeId = refSetter(activeNodeId);
  const loadDetail = async (nextTraceId: string) => {
    if (!nextTraceId) return;
    const requestId = ++detailRequestRef.value;
    setDetailLoading(true);
    try {
      const result = await getRagTraceDetail(nextTraceId);
      if (detailRequestRef.value !== requestId) return;
      setDetail(result);
    } catch (error) {
      if (detailRequestRef.value !== requestId) return;
      toast.error(getErrorMessage(error, "加载链路详情失败"));
      console.error(error);
      setDetail(null);
    } finally {
      if (detailRequestRef.value === requestId) {
        setDetailLoading(false);
      }
    }
  };
  const selectedRun = computed(() => detail.value?.run || null);
  const timeline = computed(() => {
    const nodes = detail.value?.nodes || [];
    if (!nodes.length && !selectedRun.value) return {
      totalWindowMs: 0,
      nodes: [] as TimelineNode[]
    };
    const normalized = nodes.map(node => {
      const startTs = toTimestamp(node.startTime);
      const endTs = toTimestamp(node.endTime);
      const resolvedDurationMs = resolveNodeDuration(node);
      const depthValue = Math.max(0, Number(node.depth ?? 0)) + 1;
      const resolvedStartTs = startTs ?? 0;
      const resolvedEndTs = endTs ?? (resolvedStartTs > 0 ? resolvedStartTs + resolvedDurationMs : 0);
      return {
        ...node,
        depthValue,
        resolvedDurationMs,
        startTs: resolvedStartTs,
        endTs: resolvedEndTs
      };
    });
    const withTime = normalized.filter(item => item.startTs > 0);
    const runStartTs = toTimestamp(selectedRun.value?.startTime);
    const baseStart = runStartTs ?? (withTime.length ? withTime.reduce((min, item) => Math.min(min, item.startTs), withTime[0].startTs) : Date.now());
    const runEndTs = toTimestamp(selectedRun.value?.endTime);
    const maxEnd = withTime.length ? withTime.reduce((max, item) => Math.max(max, item.endTs || item.startTs), withTime[0].endTs || withTime[0].startTs) : baseStart;
    const runDuration = Number(selectedRun.value?.durationMs ?? 0);
    const resolvedRunEnd = runEndTs ?? (runDuration > 0 ? baseStart + runDuration : maxEnd);
    const windowDuration = Math.max(resolvedRunEnd - baseStart, runDuration, maxEnd - baseStart, 1);
    const rootRow = selectedRun.value ? {
      traceId: selectedRun.value.traceId,
      nodeId: "__root__",
      parentNodeId: null,
      depth: -1,
      nodeType: "ROOT",
      nodeName: selectedRun.value.traceName || "rag-stream-chat",
      className: null,
      methodName: selectedRun.value.entryMethod || null,
      status: selectedRun.value.status,
      errorMessage: selectedRun.value.errorMessage,
      durationMs: selectedRun.value.durationMs ?? null,
      startTime: selectedRun.value.startTime ?? null,
      endTime: selectedRun.value.endTime ?? null,
      extraData: null,
      depthValue: 0,
      resolvedDurationMs: Math.max(resolvedRunEnd - baseStart, 1),
      startTs: baseStart,
      endTs: resolvedRunEnd
    } : null;

    // 使用 parentNodeId 构建树，DFS 遍历确定显示顺序
    const childrenMap = new Map<string, typeof normalized>();
    const treeRoots: typeof normalized = [];
    for (const node of normalized) {
      const parentId = node.parentNodeId;
      if (!parentId) {
        treeRoots.push(node);
      } else {
        let siblings = childrenMap.get(parentId);
        if (!siblings) {
          siblings = [];
          childrenMap.set(parentId, siblings);
        }
        siblings.push(node);
      }
    }
    const sortSiblings = (list: typeof normalized) => list.sort((a, b) => a.startTs - b.startTs || a.depthValue - b.depthValue);
    sortSiblings(treeRoots);
    for (const siblings of childrenMap.values()) {
      sortSiblings(siblings);
    }
    const ordered: typeof normalized = [];
    const dfsStack = [...treeRoots].reverse();
    while (dfsStack.length > 0) {
      const node = dfsStack.pop()!;
      ordered.push(node);
      const children = childrenMap.get(node.nodeId);
      if (children) {
        for (let i = children.length - 1; i >= 0; i--) {
          dfsStack.push(children[i]);
        }
      }
    }
    const orderedSet = new Set(ordered.map(n => n.nodeId));
    for (const node of normalized) {
      if (!orderedSet.has(node.nodeId)) {
        ordered.push(node);
      }
    }
    const rows = [...(rootRow ? [rootRow] : []), ...ordered].map(node => {
      const offsetMs = node.startTs > 0 ? Math.max(0, node.startTs - baseStart) : 0;
      const leftPercent = clamp(offsetMs / windowDuration * 100, 0, 99.2);
      const widthPercent = clamp(Math.max(node.resolvedDurationMs, 1) / windowDuration * 100, 0.8, 100 - leftPercent);
      return {
        ...node,
        offsetMs,
        leftPercent,
        widthPercent
      };
    });
    return {
      totalWindowMs: windowDuration,
      nodes: rows
    };
  });
  const stats = computed(() => {
    const nodes = detail.value?.nodes || [];
    const total = nodes.length;
    const failed = nodes.filter(n => normalizeStatus(n.status) === "failed").length;
    const success = nodes.filter(n => normalizeStatus(n.status) === "success").length;
    const running = nodes.filter(n => normalizeStatus(n.status) === "running").length;
    const durations = nodes.map(n => resolveNodeDuration(n));
    const avgDuration = total > 0 ? Math.round(durations.reduce((a, b) => a + b, 0) / total) : 0;
    const sortedByDuration = [...nodes].sort((a, b) => resolveNodeDuration(b) - resolveNodeDuration(a));
    const topSlowestId = sortedByDuration[0]?.nodeId;
    const userTtftNode = nodes.find(n => (n.nodeType || "").toUpperCase() === "USER_TTFT");
    const llmTtftNode = nodes.find(n => (n.nodeType || "").toUpperCase() === "LLM_TTFT");
    const ttftMs = userTtftNode ? resolveNodeDuration(userTtftNode) : llmTtftNode ? resolveNodeDuration(llmTtftNode) : null;
    const ttftKind: "user" | "llm" | null = userTtftNode ? "user" : llmTtftNode ? "llm" : null;
    return {
      total,
      failed,
      success,
      running,
      avgDuration,
      topSlowestId,
      ttftMs,
      ttftKind
    };
  });
  const activeNode = computed(() => {
    if (!activeNodeId.value) return null;
    return detail.value?.nodes?.find(n => n.nodeId === activeNodeId.value) || null;
  });
  watchEffectWithCleanup(() => {
    if (!traceId.value) {
      detailRequestRef.value += 1;
      setDetail(null);
      setDetailLoading(false);
      return;
    }
    loadDetail(traceId.value);
  }, () => [traceId.value]);
  return () => {
    if (detailLoading.value) {
      return <div class="min-h-[400px] flex items-center justify-center">
          <div class="flex flex-col items-center gap-3 text-slate-500">
            <Loader2 class="h-8 w-8 animate-spin" />
            <p>加载链路详情中...</p>
          </div>
        </div>;
    }
    if (!traceId.value || !selectedRun.value) {
      return <div class="space-y-6">
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-1.5 text-sm">
              <Link to="/admin/traces" class="text-slate-500 hover:text-slate-700" v-slots={{
              default: () => ["\u94FE\u8DEF\u8FFD\u8E2A"]
            }} />
              <span class="text-slate-300">/</span>
              <span class="text-slate-400">详情</span>
            </div>
            <Button asChild variant="outline" size="sm" className="text-slate-600 hover:text-slate-800" v-slots={{
            default: () => [<Link to="/admin/traces" v-slots={{
              default: () => [<ArrowLeft class="mr-1.5 h-4 w-4" />, "\u8FD4\u56DE\u5217\u8868"]
            }} />]
          }} />
          </div>
          <div class="min-h-[300px] flex items-center justify-center">
            <div class="text-center text-slate-500">
              <AlertTriangle class="h-12 w-12 mx-auto mb-4 text-slate-300" />
              <p>{!traceId.value ? "缺少 Trace Id" : "暂无数据"}</p>
            </div>
          </div>
        </div>;
    }
    return <div class="space-y-4 pb-8">
        {/* 标题栏 */}
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-3">
            <div class="flex items-center gap-1.5 text-sm">
              <Link to="/admin/traces" class="text-slate-500 hover:text-slate-700 transition-colors" v-slots={{
              default: () => ["RAG \u94FE\u8DEF\u5217\u8868"]
            }} />
              <span class="text-slate-300">/</span>
            </div>
            <div class="flex items-center gap-2">
              <h1 class="text-lg font-semibold text-slate-900">
                {selectedRun.value.traceName || "未命名链路"}
              </h1>
              <TraceStatusChip status={selectedRun.value.status} />
            </div>
          </div>

          {/* 右侧按钮组 */}
          <div class="flex items-center gap-2">
            <Button asChild variant="outline" size="sm" className="text-slate-600 hover:text-slate-800" v-slots={{
            default: () => [<Link to="/admin/traces" v-slots={{
              default: () => [<ArrowLeft class="mr-1.5 h-4 w-4" />, "\u8FD4\u56DE\u5217\u8868"]
            }} />]
          }} />
            <Button variant="outline" size="sm" className="text-slate-600 hover:text-slate-800" onClick={() => loadDetail(traceId.value)} disabled={detailLoading.value} v-slots={{
            default: () => [<RefreshCw class={cn("mr-1.5 h-4 w-4", detailLoading.value && "animate-spin")} />, "\u5237\u65B0"]
          }} />
          </div>
        </div>

        {/* 元信息 */}
        <div class="flex items-center gap-4 text-xs text-slate-500">
        <span class="font-mono cursor-pointer hover:text-slate-700 flex items-center gap-1 transition-colors" onClick={() => copyToClipboard(traceId.value, "Trace Id")} title="点击复制 Trace Id">
          <Hash class="h-3 w-3" />
          {traceId.value.length > 28 ? `${traceId.value.slice(0, 12)}...${traceId.value.slice(-8)}` : traceId.value}
        </span>
          <span class="flex items-center gap-1">
          <Calendar class="h-3 w-3" />
            {formatDateTime(selectedRun.value.startTime ?? undefined)}
        </span>
          {(selectedRun.value.username || selectedRun.value.userId) && <span class="flex items-center gap-1">
            <User class="h-3 w-3" />
                {selectedRun.value.username || selectedRun.value.userId}
          </span>}
        </div>

        {/* 错误提示 */}
        {selectedRun.value.errorMessage && <div class="flex items-start gap-3 p-3 bg-red-50 border border-red-200 rounded-lg">
              <AlertTriangle class="h-4 w-4 text-red-500 shrink-0 mt-0.5" />
              <div class="text-sm">
                <span class="font-medium text-red-800">执行出错：</span>
                <span class="text-red-600 ml-1">{selectedRun.value.errorMessage}</span>
              </div>
            </div>}

        {/* 指标条 */}
        <div class="flex items-center bg-slate-50 rounded-lg border border-slate-200 divide-x divide-slate-200">
          <MetricItem icon={Clock} label="总耗时" value={formatDuration(selectedRun.value.durationMs ?? undefined)} variant="primary" />
          {stats.value.ttftMs !== null && <MetricItem icon={Zap} label={stats.value.ttftKind === "user" ? "首包" : "LLM 首包"} value={formatDuration(stats.value.ttftMs)} variant={stats.value.ttftKind === "user" ? "primary" : "success"} />}
          <MetricItem icon={Activity} label="节点" value={stats.value.total} />
          <MetricItem icon={CheckCircle2} label="成功" value={stats.value.success} variant="success" />
          <MetricItem icon={XCircle} label="失败" value={stats.value.failed} variant={stats.value.failed > 0 ? "error" : "default"} />
          {stats.value.running > 0 && <MetricItem icon={Loader2} label="运行中" value={stats.value.running} variant="warning" />}
          <MetricItem icon={Zap} label="平均耗时" value={formatDuration(stats.value.avgDuration)} />
        </div>

        {/* 瀑布图 */}
        <Card v-slots={{
        default: () => [<CardHeader className="py-3 px-4" v-slots={{
          default: () => [<div class="flex items-center justify-between">
              <CardTitle className="text-sm font-medium text-slate-700" v-slots={{
              default: () => ["\u6267\u884C\u65F6\u5E8F"]
            }} />
              <span class="text-xs text-slate-500">
              窗口 {formatDuration(timeline.value.totalWindowMs)}
            </span>
            </div>]
        }} />, <CardContent className="p-0" v-slots={{
          default: () => [timeline.value.nodes.length === 0 ? <div class="py-16 text-center text-slate-400">
                  <Activity class="h-10 w-10 mx-auto mb-3 opacity-50" />
                  <p>暂无节点记录</p>
                </div> : <div>
                  <div class="grid grid-cols-[minmax(180px,1fr)_120px_2fr_100px] gap-4 px-4 py-2 text-xs font-medium text-slate-500 bg-slate-50 border-y border-slate-100">
                    <span>节点</span>
                    <span>类型</span>
                    <span>时间线</span>
                    <span class="text-right">耗时</span>
                  </div>

                  <div class="grid grid-cols-[minmax(180px,1fr)_120px_2fr_100px] gap-4 px-4 bg-white">
                    <div />
                    <div />
                    <TimeScale totalMs={timeline.value.totalWindowMs} />
                    <div />
                  </div>

                  <div class="divide-y divide-slate-50">
                    {timeline.value.nodes.map(node => {
                const nodeDisplayName = prettifyNodeName(node.nodeName || node.methodName || node.nodeId);
                const nodeStatus = normalizeStatus(node.status);
                const isTopSlowest = node.nodeId === stats.value.topSlowestId;
                const isSelected = node.nodeId === activeNodeId.value;
                const isRoot = node.nodeId === "__root__";
                return <WaterfallRow key={node.nodeId} node={node} nodeDisplayName={nodeDisplayName} nodeStatus={nodeStatus} isTopSlowest={isTopSlowest && !isRoot} isSelected={isSelected} isRoot={isRoot} onSelect={isRoot ? undefined : () => setActiveNodeId(isSelected ? null : node.nodeId)} />;
              })}
                  </div>
                </div>]
        }} />]
      }} />

        {activeNode.value && <NodeDetailCard node={activeNode.value} onClose={() => setActiveNodeId(null)} />}
      </div>;
  };
}, {
  name: "RagTraceDetailPage",
  inheritAttrs: false,
  props: []
});
