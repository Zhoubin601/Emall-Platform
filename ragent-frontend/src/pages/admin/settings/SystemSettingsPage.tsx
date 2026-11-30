import type { LucideIcon } from "lucide-vue-next";
import type { VNodeChild } from "vue";
import { refSetter, mountEffect } from "@/composables/component";
import { defineComponent, computed, shallowRef } from "vue";
import { AlertCircle, Check, ChevronDown, ChevronRight, Cpu, Database, Globe, HardDrive, KeyRound, Minus, RefreshCw, Share2 } from "lucide-vue-next";
import { toast } from "vue-sonner";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { AgentSettings, ModelGroup, RetrievalChannel, SystemSettings } from "@/services/settingsService";
import { getSystemSettings } from "@/services/settingsService";
import { cn } from "@/lib/utils";
import { getErrorMessage } from "@/utils/error";
type Tone = "cyan" | "emerald" | "indigo" | "amber" | "sky" | "slate";

// 选型值到展示文案的映射，未知取值原样透出
const ENGINE_CAPTIONS: Record<string, string> = {
  workflow: "工作流编排管线",
  agent: "ReAct 主智能体"
};
const VECTOR_CAPTIONS: Record<string, string> = {
  pg: "PostgreSQL · pgvector",
  milvus: "Milvus"
};

// 通道行空间紧凑，用短名
const VECTOR_SHORT_CAPTIONS: Record<string, string> = {
  pg: "pgvector",
  milvus: "Milvus"
};
const KEYWORD_CAPTIONS: Record<string, string> = {
  none: "未接入",
  es: "Elasticsearch"
};
const GRAPH_CAPTIONS: Record<string, string> = {
  none: "未接入",
  lightrag: "LightRAG"
};
const STORAGE_CAPTIONS: Record<string, string> = {
  s3: "S3 兼容（rustfs / minio）",
  oss: "阿里云 OSS"
};
function formatBytes(bytes: number): string {
  const mb = bytes / 1024 / 1024;
  if (mb >= 1024) {
    return `${(mb / 1024).toFixed(mb % 1024 === 0 ? 0 : 1)} GB`;
  }
  return `${Math.round(mb)} MB`;
}
function formatDurationMs(ms: number): string {
  if (ms < 1000) return `${ms} ms`;
  if (ms % 60000 === 0) return `${ms / 60000} min`;
  const seconds = ms / 1000;
  return `${Number.isInteger(seconds) ? seconds : seconds.toFixed(1)} s`;
}
function formatPercent(ratio: number): string {
  return `${Math.round(ratio * 100)}%`;
}
const Section = defineComponent((componentProps: {
  title: string;
  hint?: string;
  children?: VNodeChild;
}, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  return () => {
    return <section class="settings-section">
      <div class="settings-section-head">
        <h2 class="settings-section-title">{componentProps.title}</h2>
        {componentProps.hint ? <span class="settings-section-hint">{componentProps.hint}</span> : null}
      </div>
      {componentSlots.default?.()}
    </section>;
  };
}, {
  name: "Section",
  inheritAttrs: false,
  props: ["title", "hint"]
});
const StateTag = defineComponent((componentProps: {
  on: boolean;
  onText?: string;
  offText?: string;
  tone?: "indigo" | "violet";
}, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  const toneClass = computed(() => componentProps.on ? componentProps.tone ? `is-${componentProps.tone}` : "is-on" : "is-off");
  return () => {
    return <span class={cn("settings-tag", toneClass.value)}>{componentProps.on ? componentProps.onText === undefined ? "启用" : componentProps.onText : componentProps.offText === undefined ? "未启用" : componentProps.offText}</span>;
  };
}, {
  name: "StateTag",
  inheritAttrs: false,
  props: ["on", "onText", "offText", "tone"]
});
const KV = defineComponent((componentProps: {
  label: string;
  value: VNodeChild;
  mono?: boolean;
}, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  return () => {
    return <div class="settings-kv">
      <span class="settings-kv-label">{componentProps.label}</span>
      <div class={cn("settings-kv-value", componentProps.mono && "font-mono")}>{componentProps.value}</div>
    </div>;
  };
}, {
  name: "KV",
  inheritAttrs: false,
  props: ["label", "value", "mono"]
});
const AgentRuntimeSection = defineComponent((componentProps: {
  settings: AgentSettings;
}, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  const _derived = computed(() => componentProps.settings);
  const trimEnabled = computed(() => _derived.value.memory.evictableTools.length > 0);
  const chars = (value: number) => `${value.toLocaleString("zh-CN")} 字符`;
  return () => {
    return <Section title="主 Agent" hint="主模型、执行限制与会话记忆" v-slots={{
      default: () => [<div class="grid grid-cols-1 items-start gap-4 xl:grid-cols-3">
        <div class="settings-card">
          <div class="settings-card-title">模型与执行</div>
          <div class="settings-kv-grid">
            <KV label="供应商" value={_derived.value.chat.provider} mono />
            <KV label="主模型" value={_derived.value.chat.model} mono />
            <KV label="ReAct 循环上限" value={componentProps.settings.maxIters} mono />
            <KV label="模型调用尝试次数（含首次）" value={componentProps.settings.maxRetries} mono />
            <KV label="每用户并发会话上限" value={componentProps.settings.maxConcurrentRunsPerUser} mono />
            <KV label="SSE 超时" value={formatDurationMs(componentProps.settings.sseTimeoutMs)} />
            <KV label="Agent 链路追踪" value={<StateTag on={componentProps.settings.traceEnabled} />} />
          </div>
        </div>
        <div class="settings-card">
          <div class="settings-card-title">上下文与裁剪</div>
          <div class="settings-kv-grid">
            <KV label="会话上下文预算" value={chars(_derived.value.memory.contextWindowChars)} />
            <KV label="旧工具结果裁剪" value={<StateTag on={trimEnabled.value} />} />
            {trimEnabled.value ? <KV label="裁剪触发阈值" value={chars(_derived.value.memory.trimTriggerChars)} /> : null}
            <div class="sm:col-span-2">
              <KV label="允许裁剪的工具" value={_derived.value.memory.evictableTools.join("、") || "无"} mono />
            </div>
          </div>
          <p class="settings-scope-note mt-4">预算按字符计，不等同于模型 Token 窗口；触发阈值由当前预算派生</p>
        </div>
        <div class="settings-card">
          <div class="settings-card-title">摘要与长期记忆</div>
          <div class="settings-kv-grid">
            <KV label="历史摘要压缩" value={<StateTag on={_derived.value.memory.summaryEnabled} />} />
            <KV label="跨会话长期记忆" value={<StateTag on={_derived.value.memory.longTermEnabled} />} />
            {_derived.value.memory.summaryEnabled ? <>
                <KV label="摘要触发阈值" value={chars(_derived.value.memory.compactTriggerChars)} />
                <KV label="近期原文保留量" value={chars(_derived.value.memory.keepRecentChars)} />
                <KV label="摘要目标长度" value={chars(_derived.value.memory.summaryTargetChars)} />
              </> : null}
          </div>
        </div>
      </div>]
    }} />;
  };
}, {
  name: "AgentRuntimeSection",
  inheritAttrs: false,
  props: ["settings"]
});
const ArchCard = defineComponent((componentProps: {
  icon: LucideIcon;
  tone: Tone;
  label: string;
  value: string;
  caption: string;
  off?: boolean;
}, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  return () => {
    return <div class={cn("settings-arch-card", componentProps.off && "is-off")}>
      <span class={cn("settings-icon", componentProps.off ? "is-slate" : `is-${componentProps.tone}`)}>
        <componentProps.icon class="h-[18px] w-[18px]" />
      </span>
      <div class="min-w-0">
        <div class="settings-arch-label">{componentProps.label}</div>
        <div class="settings-arch-value">{componentProps.value}</div>
        <div class="settings-arch-caption">{componentProps.caption}</div>
      </div>
    </div>;
  };
}, {
  name: "ArchCard",
  inheritAttrs: false,
  props: ["icon", "tone", "label", "value", "caption", "off"]
});
const ChannelRow = defineComponent((componentProps: {
  icon: LucideIcon;
  tone: Tone;
  name: string;
  meta: string;
  channel: RetrievalChannel;
  backendMissing?: boolean;
}, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  return () => {
    return <div class={cn("settings-channel", !componentProps.channel.enabled && "is-off")}>
      <span class={cn("settings-icon h-8 w-8", componentProps.channel.enabled ? `is-${componentProps.tone}` : "is-slate")}>
        <componentProps.icon class="h-4 w-4" />
      </span>
      <div class="min-w-0 flex-1">
        <div class="settings-channel-name">{componentProps.name}</div>
        <div class="settings-channel-meta truncate" title={componentProps.meta}>
          {componentProps.meta}
        </div>
      </div>
      <span class="settings-channel-weight">权重 {componentProps.channel.weight.toFixed(1)}</span>
      {componentProps.channel.enabled && componentProps.backendMissing ? <span class="settings-tag shrink-0 bg-amber-50 text-amber-600">后端未接入</span> : <StateTag on={componentProps.channel.enabled} />}
    </div>;
  };
}, {
  name: "ChannelRow",
  inheritAttrs: false,
  props: ["icon", "tone", "name", "meta", "channel", "backendMissing"]
});
const FunnelStage = defineComponent((componentProps: {
  step: VNodeChild;
  value: string;
  unit?: string;
  keyName: string;
  ratio: number;
  final?: boolean;
}, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  return () => {
    return <div class={cn("settings-funnel-stage", componentProps.final && "is-final")}>
      <div class="settings-funnel-step">{componentProps.step}</div>
      <div class="settings-funnel-value">
        {componentProps.value}
        {componentProps.unit ? <span class="settings-funnel-unit">{componentProps.unit}</span> : null}
      </div>
      <div class="settings-funnel-track">
        <div class="settings-funnel-bar" style={{
          width: `${Math.round(Math.min(1, Math.max(0.08, componentProps.ratio)) * 100)}%`
        }} />
      </div>
      <code class="settings-funnel-key">{componentProps.keyName}</code>
    </div>;
  };
}, {
  name: "FunnelStage",
  inheritAttrs: false,
  props: ["step", "value", "unit", "keyName", "ratio", "final"]
});
const FunnelArrow = defineComponent((componentProps: any, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  return () => {
    return <div class="settings-funnel-arrow">
      <ChevronRight class="hidden h-4 w-4 md:block" />
      <ChevronDown class="h-4 w-4 md:hidden" />
    </div>;
  };
}, {
  name: "FunnelArrow",
  inheritAttrs: false,
  props: []
});
const FeaturePill = defineComponent((componentProps: {
  label: string;
  keyName: string;
  on: boolean;
}, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  return () => {
    return <span class={cn("settings-feature", !componentProps.on && "is-off")}>
      {componentProps.on ? <Check class="h-3.5 w-3.5 text-emerald-500" /> : <Minus class="h-3.5 w-3.5" />}
      {componentProps.label}
      <code class="settings-feature-key">{componentProps.keyName}</code>
    </span>;
  };
}, {
  name: "FeaturePill",
  inheritAttrs: false,
  props: ["label", "keyName", "on"]
});
const TierChain = defineComponent((componentProps: {
  candidates: string[];
  timeoutMs?: number | null;
}, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  return () => {
    return <>
      <div class="settings-tier-chain">
        {componentProps.candidates.map((id, index) => <span key={id} class="contents">
            {index > 0 ? <ChevronRight class="h-3 w-3 text-slate-300" /> : null}
            <span class={cn("settings-chip", index === 0 && "is-primary")}>{id}</span>
          </span>)}
      </div>
      <span class="settings-tier-timeout">
        {componentProps.timeoutMs != null ? `超时 ${formatDurationMs(componentProps.timeoutMs)} / 候选` : "不限时"}
      </span>
    </>;
  };
}, {
  name: "TierChain",
  inheritAttrs: false,
  props: ["candidates", "timeoutMs"]
}); // embedding/rerank/vlm 共用的候选表，按需展示维度与优先级列
const ModelCandidatesCard = defineComponent((componentProps: {
  title: string;
  group: ModelGroup;
  showDimension?: boolean;
  showPriority?: boolean;
}, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  return () => {
    return <div class="settings-card">
      <div class="settings-card-title">
        {componentProps.title}
        {componentProps.group.defaultModel ? <span class="settings-card-title-hint">
            默认 <code class="font-mono text-slate-500">{componentProps.group.defaultModel}</code>
          </span> : null}
      </div>
      <Table v-slots={{
        default: () => [<TableHeader v-slots={{
          default: () => [<TableRow v-slots={{
            default: () => [<TableHead v-slots={{
              default: () => ["ID"]
            }} />, <TableHead v-slots={{
              default: () => ["Provider"]
            }} />, <TableHead v-slots={{
              default: () => ["Model"]
            }} />, componentProps.showDimension ? <TableHead className="w-[80px] whitespace-nowrap" v-slots={{
              default: () => ["\u7EF4\u5EA6"]
            }} /> : null, componentProps.showPriority ? <TableHead className="w-[80px] whitespace-nowrap" v-slots={{
              default: () => ["\u4F18\u5148\u7EA7"]
            }} /> : null]
          }} />]
        }} />, <TableBody v-slots={{
          default: () => [(componentProps.group.candidates ?? []).map(item => <TableRow key={item.id} v-slots={{
            default: () => [<TableCell className="whitespace-nowrap font-mono text-xs font-medium" v-slots={{
              default: () => [<span class="inline-flex items-center gap-1.5">
                  {item.id}
                  {item.id === componentProps.group.defaultModel ? <StateTag on tone="indigo" onText="默认" /> : null}
                </span>]
            }} />, <TableCell className="text-xs" v-slots={{
              default: () => [item.provider]
            }} />, <TableCell className="font-mono text-xs text-slate-600" v-slots={{
              default: () => [item.model]
            }} />, componentProps.showDimension ? <TableCell className="text-xs tabular-nums" v-slots={{
              default: () => [item.dimension ?? "—"]
            }} /> : null, componentProps.showPriority ? <TableCell className="text-xs tabular-nums" v-slots={{
              default: () => [item.priority ?? "—"]
            }} /> : null]
          }} />)]
        }} />]
      }} />
    </div>;
  };
}, {
  name: "ModelCandidatesCard",
  inheritAttrs: false,
  props: ["title", "group", "showDimension", "showPriority"]
});
const LoadingSkeleton = defineComponent((componentProps: any, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  return () => {
    return <div class="admin-page">
      <div class="admin-page-header">
        <div>
          <h1 class="admin-page-title">系统配置</h1>
          <p class="admin-page-subtitle">当前进程配置的只读视图</p>
        </div>
      </div>
      <div class="settings-arch-grid">
        {Array.from({
          length: 5
        }).map((_, index) => <div key={index} class="h-[88px] animate-pulse rounded-xl border border-slate-200 bg-slate-100/70" />)}
      </div>
      <div class="h-72 animate-pulse rounded-xl border border-slate-200 bg-slate-100/70" />
      <div class="h-56 animate-pulse rounded-xl border border-slate-200 bg-slate-100/70" />
    </div>;
  };
}, {
  name: "LoadingSkeleton",
  inheritAttrs: false,
  props: []
});
export const SystemSettingsPage = defineComponent((componentProps: any, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  const settings = shallowRef<SystemSettings | null>(null),
    setSettings = refSetter(settings);
  const loading = shallowRef(true),
    setLoading = refSetter(loading);
  const refreshing = shallowRef(false),
    setRefreshing = refSetter(refreshing);
  const loadSettings = async (silent = false) => {
    const setBusy = silent ? setRefreshing : setLoading;
    try {
      setBusy(true);
      const data = await getSystemSettings();
      setSettings(data);
    } catch (error) {
      toast.error(getErrorMessage(error, "加载系统配置失败"));
      console.error(error);
    } finally {
      setBusy(false);
    }
  };
  mountEffect(() => {
    loadSettings();
  });
  return () => {
    if (loading.value) {
      return <LoadingSkeleton />;
    }
    const details = settings.value;
    if (!details) {
      return <div class="admin-page">
        <div class="settings-card flex flex-col items-center gap-3 py-12 text-center">
          <AlertCircle class="h-8 w-8 text-slate-300" />
          <p class="text-sm text-slate-500">配置加载失败，请检查后端服务是否可用</p>
          <Button variant="outline" size="sm" onClick={() => loadSettings()} v-slots={{
            default: () => ["\u91CD\u65B0\u52A0\u8F7D"]
          }} />
        </div>
      </div>;
    }
    const isAgent = computed(() => details.engine.type === "agent");
    const rag = details.rag;
    const search = rag.search;
    const keywordMissing = computed(() => details.backends.keyword.type === "none");
    const graphMissing = computed(() => details.backends.graph.type === "none");
    const enabledChannelCount = computed(() => [search.channels.vector.enabled, search.channels.keyword.enabled, search.channels.graph.enabled, search.channels.webSearch.enabled].filter(Boolean).length);

    // 漏斗条宽按「相对融合池总量」计算：池 = 启用通道数 × 每通道召回
    const fusionPool = computed(() => Math.max(1, enabledChannelCount.value) * rag.search.recallBudget);
    const rerankLimit = computed(() => search.fusion.rerankCandidateLimit);
    const providers = computed(() => Object.entries(details.ai.providers ?? {}));
    const tiers = computed(() => Object.entries(details.ai.chat.tiers ?? {}));
    const vlm = computed(() => details.ai.vlm && details.ai.vlm.candidates?.length ? details.ai.vlm : null);
    return <div class="admin-page">
      <div class="admin-page-header">
        <div>
          <h1 class="admin-page-title">系统配置</h1>
          <p class="admin-page-subtitle">当前进程配置的只读视图，包含配置文件与启动参数；修改后需重启服务</p>
        </div>
        <div class="admin-page-actions">
          <Button variant="outline" size="sm" onClick={() => loadSettings(true)} disabled={refreshing.value} v-slots={{
            default: () => [<RefreshCw class={cn("mr-1.5 h-3.5 w-3.5", refreshing.value && "animate-spin")} />, "\u5237\u65B0"]
          }} />
        </div>
      </div>

      <Section title="架构选型" hint="引擎与四类后端组件，切换需修改 yaml 并重启" v-slots={{
        default: () => [<div class="settings-arch-grid">
          <ArchCard icon={Cpu} tone="cyan" label="执行引擎" value={details.engine.type} caption={ENGINE_CAPTIONS[details.engine.type] ?? "自定义档位"} />
          <ArchCard icon={Database} tone="indigo" label="向量库" value={details.backends.vector.type} caption={VECTOR_CAPTIONS[details.backends.vector.type] ?? details.backends.vector.type} />
          <ArchCard icon={KeyRound} tone="amber" label="关键词引擎" value={details.backends.keyword.type} caption={KEYWORD_CAPTIONS[details.backends.keyword.type] ?? details.backends.keyword.type} off={keywordMissing.value} />
          <ArchCard icon={Share2} tone="emerald" label="知识图谱" value={details.backends.graph.type} caption={GRAPH_CAPTIONS[details.backends.graph.type] ?? details.backends.graph.type} off={graphMissing.value} />
          <ArchCard icon={HardDrive} tone="sky" label="对象存储" value={details.backends.storage.type} caption={STORAGE_CAPTIONS[details.backends.storage.type] ?? details.backends.storage.type} />
        </div>]
      }} />

      {isAgent.value ? details.agent ? <AgentRuntimeSection settings={details.agent} /> : <div class="settings-card text-amber-700">主 Agent 配置未返回，请检查后端版本</div> : null}

      <Section title="检索管线" hint={`${enabledChannelCount.value} / 4 通道启用 · 单通道超时 ${formatDurationMs(search.channels.timeoutMs)}`} v-slots={{
        default: () => [<div class="settings-card">
          <div class="settings-pipeline">
            <div>
              <div class="settings-subhead">
                检索通道
                <span class="settings-subhead-hint">rag.search.channels</span>
              </div>
              <div class="settings-channel-list">
                <ChannelRow icon={Database} tone="indigo" name="向量检索" meta={VECTOR_SHORT_CAPTIONS[details.backends.vector.type] ?? details.backends.vector.type} channel={search.channels.vector} />
                <ChannelRow icon={KeyRound} tone="amber" name="关键词检索" meta={keywordMissing.value ? "后端未接入" : `Elasticsearch · ${details.backends.keyword.index}`} channel={search.channels.keyword} backendMissing={keywordMissing.value} />
                <ChannelRow icon={Share2} tone="emerald" name="图谱检索" meta={graphMissing.value ? "后端未接入" : `LightRAG · ${details.backends.graph.queryMode}`} channel={search.channels.graph} backendMissing={graphMissing.value} />
                <ChannelRow icon={Globe} tone="sky" name="联网检索" meta={search.channels.webSearch.apiKeyConfigured ? `You.com · 每次 ${search.channels.webSearch.count} 条` : "API Key 未配置"} channel={search.channels.webSearch} />
              </div>
            </div>
            <div>
              <div class="settings-subhead">
                收窄漏斗（召回 → 融合 → 精排 → 上下文）
                <span class="settings-subhead-hint">单调收窄，启动时校验</span>
              </div>
              <div class="settings-funnel">
                <FunnelStage step="多路召回" value={String(rag.search.recallBudget)} unit="条 / 通道" keyName="recall-budget" ratio={1} />
                <FunnelArrow />
                <FunnelStage step={<span class="inline-flex items-center gap-1.5">
                      {search.fusion.strategy.toUpperCase()} 融合
                    </span>} value={`k=${search.fusion.rrfK}`} keyName="fusion.rrf-k" ratio={1} />
                <FunnelArrow />
                <FunnelStage step={<span class="inline-flex items-center gap-1.5">
                      Rerank 精排
                      {!rag.features.rerank ? <StateTag on={false} /> : null}
                    </span>} value={rerankLimit.value > 0 ? `≤ ${rerankLimit.value}` : "全量"} unit={rerankLimit.value > 0 ? "条候选" : undefined} keyName="rerank-candidate-limit" ratio={rerankLimit.value > 0 ? rerankLimit.value / fusionPool.value : 1} />
                <FunnelArrow />
                <FunnelStage step="进入上下文" value={String(rag.search.defaultTopK)} unit="条" keyName="default-top-k" ratio={rag.search.defaultTopK / fusionPool.value} final />
              </div>
              <div class="settings-scope">
                <KV label="意图分下限" value={search.scope.minIntentScore.toFixed(2)} mono />
                <KV label="收窄置信阈值" value={search.scope.confidenceThreshold.toFixed(2)} mono />
                <KV label="补充路配额" value={formatPercent(search.scope.supplementRatio)} mono />
                <p class="settings-scope-note">
                  检索作用域（rag.search.scope）：知识库意图最高分达到阈值时收窄到命中库，并按配额给未命中库留保底名额；低于阈值退化为全库检索
                </p>
              </div>
            </div>
          </div>
          <div class="settings-feature-row">
            <FeaturePill label="查询改写" keyName="query-rewrite" on={rag.features.queryRewrite} />
            <FeaturePill label="Rerank 精排" keyName="rerank" on={rag.features.rerank} />
            {!isAgent.value ? <FeaturePill label="行内引用" keyName="citation" on={rag.features.citation} /> : null}
            <FeaturePill label="上下文富化" keyName="context-enrich" on={rag.features.contextEnrich} />
            {!isAgent.value ? <FeaturePill label="RAG 链路追踪" keyName="trace" on={rag.features.trace} /> : null}
          </div>
        </div>]
      }} />

      <Section title="模型服务" hint={`${providers.value.length} 个 Provider · ${details.ai.chat.candidates?.length ?? 0} 个 Chat 候选`} v-slots={{
        default: () => [<div class="settings-card">
          <div class="settings-card-title">
            {isAgent.value ? "检索与内部任务 Chat 路由" : "Workflow 与内部任务 Chat 路由"}
            <span class="settings-card-title-hint">
              默认 <code class="font-mono text-slate-500">{details.ai.chat.defaultTier ?? "—"}</code>
              <span class="mx-1.5 text-slate-200">|</span>
              深度思考 <code class="font-mono text-slate-500">{details.ai.chat.deepThinkingTier ?? "—"}</code>
            </span>
          </div>
          <p class="settings-scope-note mb-4">ai.chat 供检索应答及内部模型任务使用{isAgent.value ? "；主 Agent 使用上方独立配置的单模型" : "，同时供 Workflow 对话使用"}</p>
          <div class="space-y-2">
            {tiers.value.map(([name, tier]) => <div key={name} class="settings-tier">
                <span class="settings-tier-name">
                  {name}
                  {name === details.ai.chat.defaultTier ? <StateTag on tone="indigo" onText="默认" /> : null}
                  {name === details.ai.chat.deepThinkingTier ? <StateTag on tone="violet" onText="深度思考" /> : null}
                </span>
                <TierChain candidates={tier.candidates ?? []} timeoutMs={tier.timeoutMs} />
              </div>)}
          </div>
          <div class="mt-5">
            <div class="settings-subhead">
              候选注册表
              <span class="settings-subhead-hint">档位内从左到右依次故障转移</span>
            </div>
            <Table v-slots={{
              default: () => [<TableHeader v-slots={{
                default: () => [<TableRow v-slots={{
                  default: () => [<TableHead v-slots={{
                    default: () => ["ID"]
                  }} />, <TableHead v-slots={{
                    default: () => ["Provider"]
                  }} />, <TableHead v-slots={{
                    default: () => ["Model"]
                  }} />, <TableHead className="w-[100px] whitespace-nowrap" v-slots={{
                    default: () => ["\u6DF1\u5EA6\u601D\u8003"]
                  }} />]
                }} />]
              }} />, <TableBody v-slots={{
                default: () => [(details.ai.chat.candidates ?? []).map(item => <TableRow key={item.id} v-slots={{
                  default: () => [<TableCell className="whitespace-nowrap font-mono text-xs font-medium" v-slots={{
                    default: () => [item.id]
                  }} />, <TableCell className="text-xs" v-slots={{
                    default: () => [item.provider]
                  }} />, <TableCell className="font-mono text-xs text-slate-600" v-slots={{
                    default: () => [item.model]
                  }} />, <TableCell v-slots={{
                    default: () => [item.supportsThinking ? <StateTag on tone="violet" onText="支持" /> : <span class="text-xs text-slate-300">—</span>]
                  }} />]
                }} />)]
              }} />]
            }} />
          </div>
        </div>, <div class="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
          <ModelCandidatesCard title="Embedding 模型" group={details.ai.embedding} showDimension showPriority />
          <div class="space-y-4">
            <ModelCandidatesCard title="Rerank 模型" group={details.ai.rerank} showPriority />
            {vlm.value ? <ModelCandidatesCard title="视觉模型（VLM）" group={vlm.value} /> : null}
          </div>
        </div>, <div class="grid grid-cols-1 gap-4 xl:grid-cols-3">
          <div class="settings-card xl:col-span-2">
            <div class="settings-card-title">模型服务提供方</div>
            <Table v-slots={{
              default: () => [<TableHeader v-slots={{
                default: () => [<TableRow v-slots={{
                  default: () => [<TableHead v-slots={{
                    default: () => ["Provider"]
                  }} />, <TableHead v-slots={{
                    default: () => ["URL"]
                  }} />, <TableHead v-slots={{
                    default: () => ["API Key"]
                  }} />, <TableHead v-slots={{
                    default: () => ["Endpoints"]
                  }} />]
                }} />]
              }} />, <TableBody v-slots={{
                default: () => [providers.value.map(([name, provider]) => <TableRow key={name} v-slots={{
                  default: () => [<TableCell className="text-xs font-medium" v-slots={{
                    default: () => [name]
                  }} />, <TableCell className="font-mono text-xs text-slate-600" v-slots={{
                    default: () => [provider.url]
                  }} />, <TableCell className="font-mono text-xs text-slate-500" v-slots={{
                    default: () => [provider.apiKey ?? "—"]
                  }} />, <TableCell v-slots={{
                    default: () => [<div class="flex flex-wrap gap-1">
                        {Object.keys(provider.endpoints ?? {}).map(key => <span key={key} class="settings-chip">
                            {key}
                          </span>)}
                      </div>]
                  }} />]
                }} />)]
              }} />]
            }} />
          </div>
          <div class="settings-card">
            <div class="settings-card-title">调度与流式</div>
            <div class="space-y-3">
              <KV label="熔断失败阈值" value={`${details.ai.selection.failureThreshold} 次`} />
              <KV label="熔断恢复时长" value={formatDurationMs(details.ai.selection.openDurationMs)} />
              <KV label="流式分片大小" value={`${details.ai.stream.messageChunkSize} 字符`} />
            </div>
          </div>
        </div>]
      }} />

      <Section title="基础设施与资源限额" hint={isAgent.value ? "向量空间、存储与上传" : "向量空间、Workflow 会话与资源限制"} v-slots={{
        default: () => [<div class="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          <div class="settings-card">
            <div class="settings-card-title">向量空间</div>
            <div class="settings-kv-grid">
              <KV label="Collection" value={details.rag.default.collectionName} mono />
              <KV label="向量维度" value={details.rag.default.dimension} mono />
              <KV label="相似度度量" value={details.rag.default.metricType} mono />
            </div>
          </div>
          {!isAgent.value ? <div class="settings-card">
              <div class="settings-card-title">
                Workflow 会话记忆
                <span class="settings-card-title-hint">
                  <StateTag on={details.rag.memory.summaryEnabled} onText="摘要压缩启用" offText="摘要压缩关闭" />
                </span>
              </div>
              <div class="settings-kv-grid">
                <KV label="SSE 超时" value={formatDurationMs(details.rag.default.sseTimeoutMs)} />
                <KV label="历史保留轮数" value={`${details.rag.memory.historyKeepTurns} 轮`} />
                <KV label="摘要起始轮数" value={`第 ${details.rag.memory.summaryStartTurns} 轮`} />
                <KV label="摘要长度上限" value={`${details.rag.memory.summaryMaxChars} 字`} />
                <KV label="会话标题上限" value={`${details.rag.memory.titleMaxLength} 字`} />
              </div>
            </div> : null}
          {!isAgent.value ? <div class="settings-card">
              <div class="settings-card-title">
                Workflow 全局限流
                <span class="settings-card-title-hint">
                  <StateTag on={details.rag.rateLimit.global.enabled} />
                </span>
              </div>
              <div class="settings-kv-grid">
                <KV label="最大并发" value={details.rag.rateLimit.global.maxConcurrent} mono />
                <KV label="最长等待" value={`${details.rag.rateLimit.global.maxWaitSeconds} s`} />
                <KV label="租约时长" value={`${details.rag.rateLimit.global.leaseSeconds} s`} />
                <KV label="轮询间隔" value={formatDurationMs(details.rag.rateLimit.global.pollIntervalMs)} />
              </div>
            </div> : null}
          <div class="settings-card">
            <div class="settings-card-title">对象存储</div>
            <div class="settings-kv-grid">
              <div class="sm:col-span-2">
                <KV label="Endpoint" value={details.backends.storage.endpoint ?? "—"} mono />
              </div>
              <div class="sm:col-span-2">
                <KV label="公网基址" value={details.backends.storage.publicUrl ?? "—"} mono />
              </div>
              <KV label="知识库桶（私有）" value={details.backends.storage.kbBucket} mono />
              <KV label="资产桶（公共读）" value={details.backends.storage.assetBucket} mono />
            </div>
          </div>
          {!keywordMissing.value ? <div class="settings-card">
              <div class="settings-card-title">Elasticsearch</div>
              <div class="settings-kv-grid">
                <KV label="地址" value={details.backends.keyword.uris ?? "—"} mono />
                <KV label="共享索引" value={details.backends.keyword.index ?? "—"} mono />
                <KV label="写入分词器" value={details.backends.keyword.analyzer ?? "—"} mono />
                <KV label="查询分词器" value={details.backends.keyword.searchAnalyzer ?? "—"} mono />
              </div>
            </div> : null}
          {!graphMissing.value ? <div class="settings-card">
              <div class="settings-card-title">LightRAG</div>
              <div class="settings-kv-grid">
                <KV label="服务地址" value={details.backends.graph.baseUrl ?? "—"} mono />
                <KV label="查询模式" value={details.backends.graph.queryMode ?? "—"} mono />
                <KV label="Embedding 模型" value={details.backends.graph.embeddingModel || "—"} mono />
              </div>
            </div> : null}
          <div class="settings-card">
            <div class="settings-card-title">上传限额</div>
            <div class="settings-kv-grid">
              <KV label="单文件上限" value={formatBytes(details.upload.maxFileSize)} />
              <KV label="单请求上限" value={formatBytes(details.upload.maxRequestSize)} />
            </div>
          </div>
        </div>]
      }} />
    </div>;
  };
}, {
  name: "SystemSettingsPage",
  inheritAttrs: false,
  props: []
});
