import { refSetter, watchEffectWithCleanup } from "@/composables/component";
import { defineComponent, computed, shallowRef } from "vue";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ArrowUpRight, Copy, Eye, Loader2 } from "lucide-vue-next";
import { toast } from "vue-sonner";
import { RelativeTime } from "@/components/RelativeTime";
import { getRagTraceNodes, type RagTraceNode, type RagTraceRun } from "@/services/ragTraceService";
import { getErrorMessage } from "@/utils/error";
import TraceStatusChip from "@/pages/admin/traces/components/TraceStatusChip.vue";
import { formatDuration, normalizeStatus, prettifyNodeName, resolveNodeDuration } from "@/pages/admin/traces/traceUtils";
interface RunsTableProps {
  runs: RagTraceRun[];
  loading: boolean;
  current: number;
  pages: number;
  total: number;
  onOpenRun: (traceId: string) => void;
  onPrevPage: () => void;
  onNextPage: () => void;
}
const renderEmptyPlaceholder = () => <span class="trace-list-empty-placeholder">—</span>;
const renderTextOrEmpty = (value?: string | null, className?: string) => {
  const trimmed = (value ?? "").trim();
  if (!trimmed || trimmed === "-") return renderEmptyPlaceholder();
  return <span class={className ?? "trace-list-run-meta-line"} title={trimmed}>
      {trimmed}
    </span>;
};
const TraceIdCell = defineComponent((componentProps: {
  traceId: string;
}, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  const handleCopy = async (event: MouseEvent) => {
    event.stopPropagation();
    try {
      await navigator.clipboard.writeText(componentProps.traceId);
      toast.success("Trace Id 已复制");
    } catch {
      toast.error("复制失败");
    }
  };
  return () => {
    return <div class="trace-list-trace-id-row">
      <span class="trace-list-trace-id-text">{componentProps.traceId}</span>
      <button type="button" class="trace-list-trace-id-copy" onClick={handleCopy} aria-label="复制 Trace Id">
        <Copy class="h-3 w-3" />
      </button>
    </div>;
  };
}, {
  name: "TraceIdCell",
  inheritAttrs: false,
  props: ["traceId"]
});
interface BriefDialogProps {
  run: RagTraceRun | null;
  onClose: () => void;
  onOpenDetail: (traceId: string) => void;
}
interface NodeStat {
  nodeName: string;
  durationMs: number;
}
interface BriefStats {
  totalNodes: number;
  failedNodes: number;
  maxDepth: number;
  totalDurationMs: number;
  topSlowNodes: NodeStat[];
}
const NODE_ALIAS_GROUP: Record<string, string> = {
  "retrieval-engine": "retrieval-engine",
  "multi-channel-retrieval": "retrieval-engine"
};
const canonicalNodeKey = (rawName?: string | null): string => {
  const trimmed = (rawName || "").trim();
  if (!trimmed) return "";
  return NODE_ALIAS_GROUP[trimmed] || trimmed;
};
const computeBriefStats = (nodes: RagTraceNode[]): BriefStats => {
  const totalNodes = nodes.length;
  const failedNodes = nodes.filter(node => normalizeStatus(node.status) === "failed").length;
  const maxDepth = nodes.reduce((max, node) => {
    const d = Number(node.depth ?? 0);
    return Number.isFinite(d) && d > max ? d : max;
  }, 0);
  const totalDurationMs = nodes.reduce((sum, node) => sum + resolveNodeDuration(node), 0);
  const grouped = new Map<string, NodeStat>();
  for (const node of nodes) {
    const duration = resolveNodeDuration(node);
    if (duration <= 0) continue;
    const key = canonicalNodeKey(node.nodeName);
    if (!key) continue;
    const existing = grouped.get(key);
    if (!existing || duration > existing.durationMs) {
      grouped.set(key, {
        nodeName: prettifyNodeName(key),
        durationMs: duration
      });
    }
  }
  const topSlowNodes = Array.from(grouped.values()).sort((a, b) => b.durationMs - a.durationMs).slice(0, 3);
  return {
    totalNodes,
    failedNodes,
    maxDepth,
    totalDurationMs,
    topSlowNodes
  };
};
const BriefDialog = defineComponent((componentProps: BriefDialogProps, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  const nodes = shallowRef<RagTraceNode[] | null>(null),
    setNodes = refSetter(nodes);
  const loading = shallowRef(false),
    setLoading = refSetter(loading);
  watchEffectWithCleanup(() => {
    if (!componentProps.run) {
      setNodes(null);
      return;
    }
    let active = true;
    setLoading(true);
    getRagTraceNodes(componentProps.run.traceId).then(data => {
      if (!active) return;
      setNodes(data || []);
    }).catch(error => {
      if (!active) return;
      toast.error(getErrorMessage(error, "加载链路节点失败"));
      setNodes([]);
    }).finally(() => {
      if (!active) return;
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, () => [componentProps.run]);
  return () => {
    const run = componentProps.run;
    if (!run) return null;
    const handleCopy = async () => {
      try {
        await navigator.clipboard.writeText(run.traceId);
        toast.success("Trace Id 已复制");
      } catch {
        toast.error("复制失败");
      }
    };
    const stats = computed(() => nodes.value ? computeBriefStats(nodes.value) : null);
    return <Dialog open onUpdate:open={open => !open && componentProps.onClose()} v-slots={{
      default: () => [<DialogContent className="sm:max-w-[560px]" v-slots={{
        default: () => [<DialogHeader v-slots={{
          default: () => [<DialogTitle className="flex items-center gap-3" v-slots={{
            default: () => [<Eye class="h-4 w-4 text-indigo-500" />, <span>链路概览</span>, <TraceStatusChip status={run.status} />]
          }} />]
        }} />, <div class="trace-brief-body">
          <div class="trace-brief-id-row">
            <span class="trace-brief-label">Trace Id</span>
            <div class="trace-brief-id-value">
              <span class="trace-brief-id-text">{run.traceId}</span>
              <button type="button" class="trace-brief-id-copy" onClick={handleCopy} aria-label="复制 Trace Id">
                <Copy class="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {loading.value ? <div class="trace-brief-loading">
              <Loader2 class="h-4 w-4 animate-spin" />
              <span>加载节点信息...</span>
            </div> : stats.value ? <>
              <div class="trace-brief-stat-row">
                <div class="trace-brief-stat">
                  <span class="trace-brief-stat-value">{stats.value.totalNodes}</span>
                  <span class="trace-brief-stat-label">执行节点</span>
                </div>
                <div class="trace-brief-stat">
                  <span class={`trace-brief-stat-value ${stats.value.failedNodes > 0 ? "is-danger" : ""}`}>
                    {stats.value.failedNodes}
                  </span>
                  <span class="trace-brief-stat-label">失败节点</span>
                </div>
                <div class="trace-brief-stat">
                  <span class="trace-brief-stat-value">{stats.value.maxDepth}</span>
                  <span class="trace-brief-stat-label">最大深度</span>
                </div>
                <div class="trace-brief-stat">
                  <span class="trace-brief-stat-value">
                    {formatDuration(stats.value.totalDurationMs)}
                  </span>
                  <span class="trace-brief-stat-label">节点累计</span>
                </div>
              </div>

              <div class="trace-brief-section">
                <div class="trace-brief-section-head">
                  <span class="trace-brief-section-title">耗时 Top 3</span>
                  <span class="trace-brief-section-hint">
                    占总链路 {formatDuration(run.durationMs ?? undefined)} 比例
                  </span>
                </div>
                {stats.value.topSlowNodes.length === 0 ? <p class="trace-brief-empty">无可统计的节点耗时</p> : <ol class="trace-brief-top-list">
                    {stats.value.topSlowNodes.map((node, index) => {
                  const totalDuration = Number(run.durationMs ?? 0);
                  const percent = totalDuration > 0 ? Math.min(100, Math.round(node.durationMs / totalDuration * 100)) : 0;
                  return <li key={`${node.nodeName}-${index}`} class="trace-brief-top-item">
                          <div class="trace-brief-top-head">
                            <span class="trace-brief-top-rank">{index + 1}</span>
                            <span class="trace-brief-top-name" title={node.nodeName}>
                              {node.nodeName}
                            </span>
                            <span class="trace-brief-top-duration">
                              {formatDuration(node.durationMs)}
                            </span>
                          </div>
                          <div class="trace-brief-top-bar">
                            <div class="trace-brief-top-bar-fill" style={{
                        width: `${percent}%`
                      }} />
                            <span class="trace-brief-top-percent">{percent}%</span>
                          </div>
                        </li>;
                })}
                  </ol>}
              </div>

              <div class="trace-brief-meta-row">
                <div class="trace-brief-meta-item">
                  <span class="trace-brief-label">任务 ID</span>
                  <span class="trace-brief-meta-value font-mono text-xs" title={run.taskId || undefined}>
                    {run.taskId || "—"}
                  </span>
                </div>
                <div class="trace-brief-meta-item">
                  <span class="trace-brief-label">会话 ID</span>
                  <span class="trace-brief-meta-value font-mono text-xs" title={run.conversationId || undefined}>
                    {run.conversationId || "—"}
                  </span>
                </div>
              </div>

              {run.errorMessage ? <div class="trace-brief-error">
                  <span class="trace-brief-label">错误信息</span>
                  <p class="trace-brief-error-text">{run.errorMessage}</p>
                </div> : null}
            </> : null}
        </div>, <DialogFooter v-slots={{
          default: () => [<Button variant="outline" onClick={componentProps.onClose} v-slots={{
            default: () => ["\u5173\u95ED"]
          }} />, <Button onClick={() => {
            componentProps.onOpenDetail(run.traceId);
            componentProps.onClose();
          }} v-slots={{
            default: () => [<ArrowUpRight class="h-4 w-4 mr-1.5" />, "\u67E5\u770B\u8BE6\u60C5"]
          }} />]
        }} />]
      }} />]
    }} />;
  };
}, {
  name: "BriefDialog",
  inheritAttrs: false,
  props: ["run", "onClose", "onOpenDetail"]
});
export const RunsTable = defineComponent((componentProps: RunsTableProps, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  const briefRun = shallowRef<RagTraceRun | null>(null),
    setBriefRun = refSetter(briefRun);
  return () => {
    return <Card className="trace-list-table-card" v-slots={{
      default: () => [<CardContent className="trace-list-table-content" v-slots={{
        default: () => [componentProps.loading ? <div class="trace-list-table-empty">加载中...</div> : componentProps.runs.length === 0 ? <div class="trace-list-table-empty">暂无链路数据</div> : <div class="trace-list-table-wrap">
            <Table className="trace-list-table" v-slots={{
            default: () => [<TableHeader v-slots={{
              default: () => [<TableRow v-slots={{
                default: () => [<TableHead className="trace-col-question" v-slots={{
                  default: () => ["\u7528\u6237\u95EE\u9898"]
                }} />, <TableHead className="trace-col-trace-id" v-slots={{
                  default: () => ["Trace Id"]
                }} />, <TableHead className="trace-col-user" v-slots={{
                  default: () => ["\u7528\u6237\u540D"]
                }} />, <TableHead className="trace-col-duration" v-slots={{
                  default: () => ["\u8017\u65F6"]
                }} />, <TableHead className="trace-col-duration" v-slots={{
                  default: () => ["\u9996\u5B57\u8017\u65F6"]
                }} />, <TableHead className="trace-col-status" v-slots={{
                  default: () => ["\u72B6\u6001"]
                }} />, <TableHead className="trace-col-time" v-slots={{
                  default: () => ["\u6267\u884C\u65F6\u95F4"]
                }} />, <TableHead className="trace-col-action" v-slots={{
                  default: () => ["\u64CD\u4F5C"]
                }} />]
              }} />]
            }} />, <TableBody v-slots={{
              default: () => [componentProps.runs.map(run => <TableRow key={run.traceId} className="trace-list-table-row" v-slots={{
                default: () => [<TableCell className="trace-col-question" v-slots={{
                  default: () => [renderTextOrEmpty(run.question, "trace-list-question-text")]
                }} />, <TableCell className="trace-col-trace-id" v-slots={{
                  default: () => [<TraceIdCell traceId={run.traceId} />]
                }} />, <TableCell className="trace-col-user" v-slots={{
                  default: () => [renderTextOrEmpty(run.userName || run.username || run.userId)]
                }} />, <TableCell className="trace-col-duration trace-list-duration-cell" v-slots={{
                  default: () => [formatDuration(run.durationMs ?? undefined)]
                }} />, <TableCell className="trace-col-duration trace-list-duration-cell" v-slots={{
                  default: () => [run.ttftMs != null ? formatDuration(run.ttftMs) : renderEmptyPlaceholder()]
                }} />, <TableCell className="trace-col-status trace-list-status-cell" v-slots={{
                  default: () => [<TraceStatusChip status={run.status} />]
                }} />, <TableCell className="trace-col-time" v-slots={{
                  default: () => [<RelativeTime value={run.startTime ?? undefined} />]
                }} />, <TableCell className="trace-col-action trace-list-action-cell" v-slots={{
                  default: () => [<div class="trace-list-action-group">
                        {/* 弹窗看一眼用 Eye，跟审计日志列表的详情按钮对齐；跳详情页用 ArrowUpRight 区分「离开当前页」 */}
                        <Button size="sm" variant="outline" className="trace-list-action-btn trace-list-action-btn-primary" title="弹窗查看节点概览" onClick={() => setBriefRun(run)} v-slots={{
                      default: () => [<Eye class="h-3.5 w-3.5" />, "\u6982\u89C8"]
                    }} />
                        <Button size="sm" variant="ghost" className="trace-list-action-btn" title="进入链路详情页" onClick={() => componentProps.onOpenRun(run.traceId)} v-slots={{
                      default: () => [<ArrowUpRight class="h-3.5 w-3.5" />, "\u8BE6\u60C5"]
                    }} />
                      </div>]
                }} />]
              }} />)]
            }} />]
          }} />
          </div>, <div class="trace-list-table-footer">
          <span class="trace-list-table-meta">
            第 {componentProps.current} / {componentProps.pages} 页，共 {componentProps.total.toLocaleString("zh-CN")} 条
          </span>
          <div class="trace-list-pagination">
            <Button className="trace-list-pagination-btn" variant="outline" disabled={componentProps.current <= 1 || componentProps.loading} onClick={componentProps.onPrevPage} v-slots={{
              default: () => ["\u4E0A\u4E00\u9875"]
            }} />
            <Button className="trace-list-pagination-btn" variant="outline" disabled={componentProps.current >= componentProps.pages || componentProps.loading} onClick={componentProps.onNextPage} v-slots={{
              default: () => ["\u4E0B\u4E00\u9875"]
            }} />
          </div>
        </div>]
      }} />, <BriefDialog run={briefRun.value} onClose={() => setBriefRun(null)} onOpenDetail={componentProps.onOpenRun} />]
    }} />;
  };
}, {
  name: "RunsTable",
  inheritAttrs: false,
  props: ["runs", "loading", "current", "pages", "total", "onOpenRun", "onPrevPage", "onNextPage"]
});
