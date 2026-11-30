import type { VNodeChild } from "vue";
import { refSetter, watchEffectWithCleanup } from "@/composables/component";
import { defineComponent, computed, shallowRef } from "vue";
import { useNavigate } from "@/router/navigation";
import { Activity, Clock3, RefreshCw, Search, TrendingUp } from "lucide-vue-next";
import { toast } from "vue-sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getRagTraceRuns, type PageResult, type RagTraceRun } from "@/services/ragTraceService";
import { getErrorMessage } from "@/utils/error";
import { RunsTable } from "@/pages/admin/traces/components/RunsTable";
import { StatCard, type StatCardTone } from "@/pages/admin/traces/components/StatCard";
import { PAGE_SIZE, normalizeStatus } from "@/pages/admin/traces/traceUtils";
type DurationMetric = {
  value: string;
  unit: string;
};
const formatDurationMetric = (durationMs: number): DurationMetric => {
  const duration = Number.isFinite(durationMs) && durationMs > 0 ? durationMs : 0;
  if (duration < 1000) {
    return {
      value: `${Math.round(duration)}`,
      unit: "ms"
    };
  }
  if (duration < 60_000) {
    return {
      value: (duration / 1000).toFixed(2),
      unit: "s"
    };
  }
  return {
    value: (duration / 1000).toFixed(1),
    unit: "s"
  };
};
export const RagTracePage = defineComponent((componentProps: any, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  const navigate = useNavigate();
  const runsRequestRef = shallowRef(0);
  const traceIdFilter = shallowRef(""),
    setTraceIdFilter = refSetter(traceIdFilter);
  const queryTraceId = shallowRef(""),
    setQueryTraceId = refSetter(queryTraceId);
  const pageNo = shallowRef(1),
    setPageNo = refSetter(pageNo);
  const pageData = shallowRef<PageResult<RagTraceRun> | null>(null),
    setPageData = refSetter(pageData);
  const loading = shallowRef(false),
    setLoading = refSetter(loading);
  const runs = computed(() => pageData.value?.records || []);
  const loadRuns = async (current = pageNo.value, nextTraceId = queryTraceId.value) => {
    const requestId = ++runsRequestRef.value;
    setLoading(true);
    try {
      const result = await getRagTraceRuns({
        current,
        size: PAGE_SIZE,
        traceId: nextTraceId.trim() || undefined
      });
      if (runsRequestRef.value !== requestId) return;
      setPageData(result);
    } catch (error) {
      if (runsRequestRef.value !== requestId) return;
      toast.error(getErrorMessage(error, "加载链路运行列表失败"));
      console.error(error);
    } finally {
      if (runsRequestRef.value === requestId) {
        setLoading(false);
      }
    }
  };
  const handleSearch = () => {
    setPageNo(1);
    setQueryTraceId(traceIdFilter.value.trim());
  };
  const handleRefresh = () => {
    loadRuns(pageNo.value, queryTraceId.value);
  };
  const traceStats = computed(() => {
    const durations = runs.value.map(item => Number(item.durationMs ?? 0)).filter(value => Number.isFinite(value) && value > 0);
    const ttftValues = runs.value.map(item => Number(item.ttftMs ?? 0)).filter(value => Number.isFinite(value) && value > 0);
    const successCount = runs.value.filter(item => normalizeStatus(item.status) === "success").length;
    const failedCount = runs.value.filter(item => normalizeStatus(item.status) === "failed").length;
    const runningCount = runs.value.filter(item => normalizeStatus(item.status) === "running").length;
    const avgDuration = durations.length ? Math.round(durations.reduce((sum, value) => sum + value, 0) / durations.length) : 0;
    const avgTtft = ttftValues.length ? Math.round(ttftValues.reduce((sum, value) => sum + value, 0) / ttftValues.length) : 0;
    const successRate = runs.value.length ? Math.round(successCount / runs.value.length * 1000) / 10 : 0;
    return {
      totalRuns: pageData.value?.total ?? runs.value.length,
      successCount,
      failedCount,
      runningCount,
      avgDuration,
      avgTtft,
      successRate
    };
  });
  const current = computed(() => pageData.value?.current || pageNo.value);
  const pages = computed(() => pageData.value?.pages || 1);
  const total = computed(() => pageData.value?.total || 0);
  const avgDurationMetric = computed(() => formatDurationMetric(traceStats.value.avgDuration));
  const avgTtftMetric = computed(() => formatDurationMetric(traceStats.value.avgTtft));
  const statCards = computed<{
    key: string;
    title: string;
    value: string;
    unit?: string;
    icon: VNodeChild;
    tone: StatCardTone;
  }[]>(() => [{
    key: "status",
    title: "成功 / 失败 / 运行中",
    value: `${traceStats.value.successCount} / ${traceStats.value.failedCount} / ${traceStats.value.runningCount}`,
    icon: <Activity class="h-4 w-4" />,
    tone: "emerald"
  }, {
    key: "successRate",
    title: "成功率",
    value: `${traceStats.value.successRate}%`,
    icon: <TrendingUp class="h-4 w-4" />,
    tone: "cyan"
  }, {
    key: "avg",
    title: "平均耗时",
    value: avgDurationMetric.value.value,
    unit: avgDurationMetric.value.unit,
    icon: <Clock3 class="h-4 w-4" />,
    tone: "indigo"
  }, {
    key: "avgTtft",
    title: "平均首字",
    value: avgTtftMetric.value.value,
    unit: avgTtftMetric.value.unit,
    icon: <Clock3 class="h-4 w-4" />,
    tone: "sky"
  }]);
  watchEffectWithCleanup(() => {
    loadRuns();
  }, () => [loadRuns]);
  return () => {
    return <div class="admin-page trace-page trace-list-page">
      <div class="trace-list-shell">
        <div class="admin-page-header">
          <div>
            <h1 class="admin-page-title">链路追踪</h1>
            <p class="admin-page-subtitle">
              独立列表页聚焦运行检索，点击任意运行记录进入详情页分析慢节点与失败节点
            </p>
          </div>
          <div class="admin-page-actions">
            <Input value={traceIdFilter.value} onInput={event => setTraceIdFilter((event.target as HTMLInputElement).value)} placeholder="搜索 Trace Id" className="w-[300px]" />
            <Button className="admin-primary-gradient" onClick={handleSearch} v-slots={{
              default: () => [<Search class="h-4 w-4 mr-2" />, "\u67E5\u8BE2"]
            }} />
            <Button variant="outline" onClick={handleRefresh} v-slots={{
              default: () => [<RefreshCw class="h-4 w-4 mr-2" />, "\u5237\u65B0"]
            }} />
          </div>
        </div>

        <section class="trace-list-stat-section">
          <div class="trace-list-stat-caption">
            <span class="trace-list-stat-caption-label">当前页统计</span>
            <span class="trace-list-stat-caption-hint">仅反映本页 {runs.value.length} 条记录</span>
          </div>
          <div class="trace-list-stat-grid">
            {statCards.value.map(stat => <StatCard key={stat.key} title={stat.title} value={stat.value} unit={stat.unit} icon={stat.icon} tone={stat.tone} />)}
          </div>
        </section>

        <RunsTable runs={runs.value} loading={loading.value} current={current.value} pages={pages.value} total={total.value} onOpenRun={traceId => navigate(`/admin/traces/${encodeURIComponent(traceId)}`)} onPrevPage={() => setPageNo(prev => Math.max(1, prev - 1))} onNextPage={() => setPageNo(prev => prev + 1)} />
      </div>
    </div>;
  };
}, {
  name: "RagTracePage",
  inheritAttrs: false,
  props: []
});
