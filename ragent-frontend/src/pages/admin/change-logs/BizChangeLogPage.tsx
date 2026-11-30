import { refSetter, watchEffectWithCleanup } from "@/composables/component";
import { defineComponent, computed, shallowRef } from "vue";
import { Boxes, Check, Copy, Database, Eye, FileText, ListChecks, MessagesSquare, Network, Orbit, ScrollText, Search, ShieldCheck, Sparkles, Tags, User, Workflow, XCircle, type LucideIcon } from "lucide-vue-next";
import { Prism as SyntaxHighlighter } from "@/components/ui/syntax-highlighter";
import { oneLight } from "@/components/ui/syntax-highlighter";
import { toast } from "vue-sonner";
import { RelativeTime } from "@/components/RelativeTime";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { getBizChangeLog, getBizChangeLogsPage, type BizChangeLog, type PageResult } from "@/services/bizChangeLogService";
import { getErrorMessage } from "@/utils/error";
const PAGE_SIZE_OPTIONS = [10, 20, 50];
const ALL_VALUE = "__all__";
const FILTER_SELECT_TRIGGER_CLASS = "h-10 border-slate-200 text-sm focus:ring-0 focus:ring-offset-0 focus-visible:ring-0 focus-visible:ring-offset-0 data-[state=open]:border-slate-200 data-[state=open]:ring-0";
const FILTER_INPUT_CLASS = "h-10 border-slate-200 text-sm focus-visible:border-slate-200 focus-visible:ring-0 focus-visible:ring-offset-0";
const pad2 = (value: number) => String(value).padStart(2, "0");
const toDateInput = (date: Date) => `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;

// 默认查询最近一个月的数据
const defaultDateRange = () => {
  const end = new Date();
  const begin = new Date();
  begin.setMonth(begin.getMonth() - 1);
  return {
    beginTime: toDateInput(begin),
    endTime: toDateInput(end)
  };
};
const createDefaultFilters = () => ({
  bizType: "",
  operationType: "",
  success: "",
  bizId: "",
  operatorName: "",
  ...defaultDateRange()
});
const SUCCESS_OPTIONS = [{
  value: "true",
  label: "成功"
}, {
  value: "false",
  label: "失败"
}];
const BIZ_TYPE_OPTIONS = [{
  value: "AGENT_PROFILE",
  label: "智能体"
}, {
  value: "AGENT_SKILL",
  label: "技能"
}, {
  value: "KNOWLEDGE_BASE",
  label: "知识库"
}, {
  value: "KNOWLEDGE_DOCUMENT",
  label: "文档"
}, {
  value: "KNOWLEDGE_CHUNK",
  label: "文档分块"
}, {
  value: "INGESTION_PIPELINE",
  label: "数据通道"
}, {
  value: "INGESTION_TASK",
  label: "采集任务"
}, {
  value: "INTENT_TREE",
  label: "意图树"
}, {
  value: "QUERY_TERM_MAPPING",
  label: "关键词映射"
}, {
  value: "SAMPLE_QUESTION",
  label: "示例问题"
}, {
  value: "USER",
  label: "用户"
}];
const OPERATION_OPTIONS = [{
  value: "CREATE",
  label: "新增"
}, {
  value: "UPDATE",
  label: "修改"
}, {
  value: "DELETE",
  label: "删除"
}, {
  value: "ENABLE",
  label: "启用"
}, {
  value: "DISABLE",
  label: "禁用"
}, {
  value: "RUN",
  label: "执行"
}];
type DetailTab = "diff" | "before" | "after" | "context";
type DiffItem = {
  field?: string;
  before?: unknown;
  after?: unknown;
};
const labelOf = (options: {
  value: string;
  label: string;
}[], value?: string | null) => {
  return options.find(item => item.value === value)?.label || value || "-";
};
const parseJson = (value?: string | null): unknown => {
  if (!value) return null;
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
};

// 业务类型的图标与配色，让业务列更有辨识度也更大气
const BIZ_TYPE_META: Record<string, {
  icon: LucideIcon;
  className: string;
}> = {
  // 跟 AgentAvatar 的 orbit-indigo 预设对齐，别单独挑图标和配色
  AGENT_PROFILE: {
    icon: Orbit,
    className: "bg-[#eef2ff] text-[#6366F1]"
  },
  // 技能挂在智能体名下，取 AgentAvatar 的 sparkles-violet 预设，与智能体的靛蓝同族又能分开
  AGENT_SKILL: {
    icon: Sparkles,
    className: "bg-[#f5f3ff] text-[#8B5CF6]"
  },
  KNOWLEDGE_BASE: {
    icon: Database,
    className: "bg-[#e6f7ff] text-[#1890FF]"
  },
  KNOWLEDGE_DOCUMENT: {
    icon: FileText,
    className: "bg-[#f0f5ff] text-[#2F54EB]"
  },
  KNOWLEDGE_CHUNK: {
    icon: Boxes,
    className: "bg-[#e6fffb] text-[#13C2C2]"
  },
  INGESTION_PIPELINE: {
    icon: Workflow,
    className: "bg-[#fff7e6] text-[#FA8C16]"
  },
  INGESTION_TASK: {
    icon: ListChecks,
    className: "bg-[#fffbe6] text-[#D48806]"
  },
  INTENT_TREE: {
    icon: Network,
    className: "bg-[#f9f0ff] text-[#722ED1]"
  },
  QUERY_TERM_MAPPING: {
    icon: Tags,
    className: "bg-[#fff0f6] text-[#EB2F96]"
  },
  SAMPLE_QUESTION: {
    icon: MessagesSquare,
    className: "bg-[#f6ffed] text-[#52C41A]"
  },
  USER: {
    icon: User,
    className: "bg-[#fff2e8] text-[#FA541C]"
  }
};

// 操作类型使用语义化配色，与结果列的圆点样式区分开
const operationBadgeClass = (operationType?: string | null) => {
  switch (operationType) {
    case "CREATE":
    case "ENABLE":
      return "border-[#b7eb8f] bg-[#f6ffed] text-[#52C41A]";
    case "UPDATE":
      return "border-[#91d5ff] bg-[#e6f7ff] text-[#1890FF]";
    case "DELETE":
      return "border-[#ffa39e] bg-[#fff1f0] text-[#F5222D]";
    case "DISABLE":
      return "border-[#d9d9d9] bg-[#fafafa] text-[#8c8c8c]";
    case "RUN":
      return "border-[#ffd591] bg-[#fff7e6] text-[#FA8C16]";
    default:
      return "border-slate-200 bg-slate-50 text-slate-600";
  }
};
const BizTypeCell = defineComponent((componentProps: {
  bizType?: string | null;
}, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  const meta = computed(() => componentProps.bizType && BIZ_TYPE_META[componentProps.bizType] || {
    icon: Boxes,
    className: "bg-slate-100 text-slate-500"
  });
  const Icon = computed(() => meta.value.icon);
  return () => {
    return <div class="flex items-center gap-2.5">
      <span class={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-lg", meta.value.className)}>
        <Icon.value class="h-[18px] w-[18px]" />
      </span>
      <span class="font-medium text-slate-700">{labelOf(BIZ_TYPE_OPTIONS, componentProps.bizType)}</span>
    </div>;
  };
}, {
  name: "BizTypeCell",
  inheritAttrs: false,
  props: ["bizType"]
}); // 尝试把「看起来像 JSON 的字符串」解析成对象/数组，只认 {} 与 []，避免把 "123"、"true" 这类误判
const parseEmbeddedJson = (value: string): unknown | undefined => {
  const trimmed = value.trim();
  if (trimmed.length < 2) return undefined;
  const first = trimmed[0];
  const last = trimmed[trimmed.length - 1];
  if (!(first === "{" && last === "}" || first === "[" && last === "]")) {
    return undefined;
  }
  try {
    const parsed = JSON.parse(trimmed);
    return parsed !== null && typeof parsed === "object" ? parsed : undefined;
  } catch {
    return undefined;
  }
};

// 字段值本身是 JSON 字符串时先解出来，统一按结构渲染
const normalizeJsonValue = (value: unknown): unknown => {
  if (typeof value === "string") {
    const embedded = parseEmbeddedJson(value);
    return embedded === undefined ? value : embedded;
  }
  return value;
};

// 是否需要独占一块缩进展开（非空对象/数组）
const isExpandable = (value: unknown): boolean => value !== null && typeof value === "object" && (Array.isArray(value) ? value.length > 0 : Object.keys(value).length > 0);

// 按 JSON 值类型着色的标量渲染
const JsonScalar = defineComponent((componentProps: {
  value: unknown;
}, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  return () => {
    if (componentProps.value === null || componentProps.value === undefined) {
      return <span class="italic text-slate-400">null</span>;
    }
    if (typeof componentProps.value === "string") {
      return <span class="whitespace-pre-wrap break-all text-emerald-700">{componentProps.value === "" ? '""' : componentProps.value}</span>;
    }
    if (typeof componentProps.value === "number") {
      return <span class="text-blue-600">{componentProps.value}</span>;
    }
    if (typeof componentProps.value === "boolean") {
      return <span class="text-purple-600">{String(componentProps.value)}</span>;
    }
    return <span class="text-slate-700">{String(componentProps.value)}</span>;
  };
}, {
  name: "JsonScalar",
  inheritAttrs: false,
  props: ["value"]
}); // 常规 JSON 树渲染，键值分明、嵌套缩进，字段里内嵌的 JSON 字符串也会递归展开
const JsonView = defineComponent((componentProps: {
  data: unknown;
}, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  const value = computed(() => normalizeJsonValue(componentProps.data));
  return () => {
    if (value.value === null || typeof value.value !== "object") {
      return <JsonScalar value={value.value} />;
    }
    if (Array.isArray(value.value)) {
      if (value.value.length === 0) {
        return <span class="text-slate-400">[]</span>;
      }
      return <div class="space-y-1.5 border-l border-slate-200 pl-3">
        {value.value.map((item, index) => <div key={index} class="flex gap-2">
            <span class="shrink-0 text-slate-400">{index}</span>
            <div class="min-w-0 flex-1">
              <JsonView data={item} />
            </div>
          </div>)}
      </div>;
    }
    const entries = computed(() => Object.entries(value.value as Record<string, unknown>));
    if (entries.value.length === 0) {
      return <span class="text-slate-400">{"{}"}</span>;
    }
    return <div class="space-y-1.5">
      {entries.value.map(([key, val]) => {
        const nested = isExpandable(normalizeJsonValue(val));
        return <div key={key} class={nested ? "space-y-1" : "flex gap-2"}>
            <span class="shrink-0 font-medium text-slate-500">{key}</span>
            <div class={nested ? "pl-3" : "min-w-0 flex-1"}>
              <JsonView data={val} />
            </div>
          </div>;
      })}
    </div>;
  };
}, {
  name: "JsonView",
  inheritAttrs: false,
  props: ["data"]
});
const ChangeDiffTable = defineComponent((componentProps: {
  detail: BizChangeLog | null;
}, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  const diffItems = computed(() => {
    const parsed = parseJson(componentProps.detail?.changeDiff) as DiffItem[] | null;
    return Array.isArray(parsed) ? parsed : [];
  });
  return () => {
    if (!componentProps.detail) {
      return <div class="py-8 text-center text-sm text-slate-500">请选择一条日志</div>;
    }
    if (diffItems.value.length === 0) {
      return <div class="py-8 text-center text-sm text-slate-500">没有字段差异</div>;
    }
    return <div class="max-h-[440px] overflow-auto rounded-lg border border-slate-200">
      <Table className="min-w-[760px]" v-slots={{
        default: () => [<TableHeader v-slots={{
          default: () => [<TableRow v-slots={{
            default: () => [<TableHead className="w-[220px]" v-slots={{
              default: () => ["\u5B57\u6BB5"]
            }} />, <TableHead v-slots={{
              default: () => ["\u53D8\u66F4\u524D"]
            }} />, <TableHead v-slots={{
              default: () => ["\u53D8\u66F4\u540E"]
            }} />]
          }} />]
        }} />, <TableBody v-slots={{
          default: () => [diffItems.value.map((item, index) => <TableRow key={`${item.field || "field"}-${index}`} v-slots={{
            default: () => [<TableCell className="font-mono text-xs text-slate-600" v-slots={{
              default: () => [item.field || "/"]
            }} />, <TableCell className="max-w-[260px] break-words font-mono text-xs" v-slots={{
              default: () => [<JsonView data={item.before} />]
            }} />, <TableCell className="max-w-[260px] break-words font-mono text-xs" v-slots={{
              default: () => [<JsonView data={item.after} />]
            }} />]
          }} />)]
        }} />]
      }} />
    </div>;
  };
}, {
  name: "ChangeDiffTable",
  inheritAttrs: false,
  props: ["detail"]
}); // 一键复制按钮，成功后短暂切换为对勾，风格对齐聊天区代码块的复制交互
const CopyButton = defineComponent((componentProps: {
  value: string;
  label?: string;
}, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  const copied = shallowRef(false),
    setCopied = refSetter(copied);
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(componentProps.value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  };
  return () => {
    return <Button variant="ghost" size="sm" onClick={handleCopy} title={componentProps.label === undefined ? "复制" : componentProps.label} aria-label={componentProps.label === undefined ? "复制" : componentProps.label} className="h-7 gap-1.5 px-2 text-xs text-slate-500 hover:text-slate-800" v-slots={{
      default: () => [copied.value ? <Check class="h-3.5 w-3.5 text-emerald-600" /> : <Copy class="h-3.5 w-3.5" />, copied.value ? "已复制" : componentProps.label === undefined ? "复制" : componentProps.label]
    }} />;
  };
}, {
  name: "CopyButton",
  inheritAttrs: false,
  props: ["value", "label"]
}); // 人类可读的字节体积
const formatBytes = (bytes: number) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

// 变更前/后快照渲染成可整段复制的原始 JSON：语法高亮 + 行号，方便复制出去协助排查
const JsonCodeBlock = defineComponent((componentProps: {
  value?: string | null;
}, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  const text = computed(() => {
    const parsed = parseJson(componentProps.value);
    if (parsed === null || parsed === undefined || parsed === "") return "";
    return typeof parsed === "string" ? parsed : JSON.stringify(parsed, null, 2);
  });
  return () => {
    if (!text.value) {
      return <div class="rounded-lg border border-dashed border-slate-200 py-12 text-center text-sm text-slate-400">
        暂无快照数据
      </div>;
    }
    const lineCount = computed(() => text.value.split("\n").length);
    const byteSize = computed(() => new Blob([text.value]).size);
    return <div class="overflow-hidden rounded-lg border border-slate-200 bg-white">
      <div class="flex items-center justify-between border-b border-slate-200 px-3 py-1.5">
        <span class="font-mono text-[11px] font-medium text-slate-400">
          {"{}"} JSON · {lineCount.value} 行 · {formatBytes(byteSize.value)}
        </span>
        <CopyButton value={text.value} />
      </div>
      <div class="max-h-[440px] overflow-auto">
        <SyntaxHighlighter language="json" theme={oneLight} PreTag="div" showLineNumbers customStyle={{
          margin: 0,
          padding: "0.75rem 1rem",
          background: "transparent",
          fontSize: "13px",
          lineHeight: "1.5"
        }} codeTagProps={{
          style: {
            background: "transparent"
          }
        }} lineNumberStyle={{
          minWidth: "2.5em",
          color: "#cbd5e1"
        }} v-slots={{
          default: () => [text.value]
        }} />
      </div>
    </div>;
  };
}, {
  name: "JsonCodeBlock",
  inheritAttrs: false,
  props: ["value"]
});
const ContextPanel = defineComponent((componentProps: {
  detail: BizChangeLog | null;
}, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  return () => {
    const detail = componentProps.detail;
    if (!detail) return null;
    const rows = computed(() => [["业务类型", labelOf(BIZ_TYPE_OPTIONS, detail.bizType)], ["业务 ID", detail.bizId], ["操作类型", labelOf(OPERATION_OPTIONS, detail.operationType)], ["操作人", detail.operatorName || detail.operatorId || "-"], ["角色", detail.operatorRole || "-"], ["IP", detail.ip || "-"], ["类名", detail.className || "-"], ["方法", detail.methodName || "-"], ["User-Agent", detail.userAgent || "-"]]);
    return <div class="grid gap-2 rounded-lg border border-slate-200 p-4 text-sm">
      {rows.value.map(([label, value]) => <div key={label} class="grid grid-cols-[96px_1fr] gap-3">
          <span class="text-slate-500">{label}</span>
          <span class="min-w-0 break-words font-medium text-slate-800">{value}</span>
        </div>)}
    </div>;
  };
}, {
  name: "ContextPanel",
  inheritAttrs: false,
  props: ["detail"]
});
export const BizChangeLogPage = defineComponent((componentProps: any, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  const pageNo = shallowRef(1),
    setPageNo = refSetter(pageNo);
  const pageSize = shallowRef(PAGE_SIZE_OPTIONS[0]),
    setPageSize = refSetter(pageSize);
  const pageData = shallowRef<PageResult<BizChangeLog> | null>(null),
    setPageData = refSetter(pageData);
  const loading = shallowRef(true),
    setLoading = refSetter(loading);
  const detailLoading = shallowRef(false),
    setDetailLoading = refSetter(detailLoading);
  const detailOpen = shallowRef(false),
    setDetailOpen = refSetter(detailOpen);
  const detail = shallowRef<BizChangeLog | null>(null),
    setDetail = refSetter(detail);
  const detailTab = shallowRef<DetailTab>("diff"),
    setDetailTab = refSetter(detailTab);
  const filters = shallowRef(createDefaultFilters()),
    setFilters = refSetter(filters);
  const query = shallowRef(filters.value),
    setQuery = refSetter(query);
  const records = computed(() => pageData.value?.records || []);
  const total = computed(() => pageData.value?.total || 0);
  const pages = computed(() => pageData.value?.pages || 1);
  const current = computed(() => pageData.value?.current || pageNo.value);
  const rangeStart = computed(() => total.value === 0 ? 0 : (current.value - 1) * pageSize.value + 1);
  const rangeEnd = computed(() => total.value === 0 ? 0 : Math.min((current.value - 1) * pageSize.value + records.value.length, total.value));
  const loadData = async (currentPage = pageNo.value, nextQuery = query.value, size = pageSize.value) => {
    try {
      setLoading(true);
      const result = await getBizChangeLogsPage({
        current: currentPage,
        size,
        bizType: nextQuery.bizType || undefined,
        operationType: nextQuery.operationType || undefined,
        success: nextQuery.success === "" ? undefined : nextQuery.success === "true",
        bizId: nextQuery.bizId.trim() || undefined,
        operatorName: nextQuery.operatorName.trim() || undefined,
        beginTime: nextQuery.beginTime ? `${nextQuery.beginTime} 00:00:00` : undefined,
        endTime: nextQuery.endTime ? `${nextQuery.endTime} 23:59:59` : undefined
      });
      setPageData(result);
    } catch (error) {
      toast.error(getErrorMessage(error, "加载变更审计日志失败"));
      console.error(error);
    } finally {
      setLoading(false);
    }
  };
  const handleSearch = () => {
    setPageNo(1);
    setQuery({
      ...filters.value
    });
  };
  const handleReset = () => {
    const next = createDefaultFilters();
    setFilters(next);
    setPageNo(1);
    setQuery(next);
  };
  const handleOpenDetail = async (id: string, initialTab: DetailTab = "diff") => {
    setDetailOpen(true);
    setDetailTab(initialTab);
    setDetail(null);
    try {
      setDetailLoading(true);
      setDetail(await getBizChangeLog(id));
    } catch (error) {
      toast.error(getErrorMessage(error, "加载审计详情失败"));
      console.error(error);
    } finally {
      setDetailLoading(false);
    }
  };
  watchEffectWithCleanup(() => {
    loadData(pageNo.value, query.value, pageSize.value);
  }, () => [loadData, pageNo.value, query.value, pageSize.value]);
  return () => {
    return <div class="admin-page">
      <div class="admin-page-header">
        <div>
          <h1 class="admin-page-title">变更审计</h1>
          <p class="admin-page-subtitle">查看业务数据的新增、修改、删除、启用与禁用记录</p>
        </div>
      </div>

      <div class="rounded-xl border border-slate-200 bg-white p-3">
        <div class="flex flex-col gap-2 lg:flex-row lg:flex-wrap lg:items-center">
          <Select modelValue={filters.value.bizType || ALL_VALUE} onUpdate:modelValue={value => setFilters(prev => ({
            ...prev,
            bizType: value === ALL_VALUE ? "" : value
          }))} v-slots={{
            default: () => [<SelectTrigger aria-label="业务类型筛选" className={cn("w-[136px]", FILTER_SELECT_TRIGGER_CLASS)} v-slots={{
              default: () => [<SelectValue placeholder="全部业务" />]
            }} />, <SelectContent v-slots={{
              default: () => [<SelectItem value={ALL_VALUE} v-slots={{
                default: () => ["\u5168\u90E8\u4E1A\u52A1"]
              }} />, BIZ_TYPE_OPTIONS.map(item => <SelectItem key={item.value} value={item.value} v-slots={{
                default: () => [item.label]
              }} />)]
            }} />]
          }} />
          <Select modelValue={filters.value.operationType || ALL_VALUE} onUpdate:modelValue={value => setFilters(prev => ({
            ...prev,
            operationType: value === ALL_VALUE ? "" : value
          }))} v-slots={{
            default: () => [<SelectTrigger aria-label="操作类型筛选" className={cn("w-[120px]", FILTER_SELECT_TRIGGER_CLASS)} v-slots={{
              default: () => [<SelectValue placeholder="全部操作" />]
            }} />, <SelectContent v-slots={{
              default: () => [<SelectItem value={ALL_VALUE} v-slots={{
                default: () => ["\u5168\u90E8\u64CD\u4F5C"]
              }} />, OPERATION_OPTIONS.map(item => <SelectItem key={item.value} value={item.value} v-slots={{
                default: () => [item.label]
              }} />)]
            }} />]
          }} />
          <Select modelValue={filters.value.success || ALL_VALUE} onUpdate:modelValue={value => setFilters(prev => ({
            ...prev,
            success: value === ALL_VALUE ? "" : value
          }))} v-slots={{
            default: () => [<SelectTrigger aria-label="结果筛选" className={cn("w-[112px]", FILTER_SELECT_TRIGGER_CLASS)} v-slots={{
              default: () => [<SelectValue placeholder="全部结果" />]
            }} />, <SelectContent v-slots={{
              default: () => [<SelectItem value={ALL_VALUE} v-slots={{
                default: () => ["\u5168\u90E8\u7ED3\u679C"]
              }} />, SUCCESS_OPTIONS.map(item => <SelectItem key={item.value} value={item.value} v-slots={{
                default: () => [item.label]
              }} />)]
            }} />]
          }} />
          <Input className={cn("w-[188px]", FILTER_INPUT_CLASS)} value={filters.value.bizId} onInput={event => setFilters(prev => ({
            ...prev,
            bizId: (event.target as HTMLInputElement).value
          }))} onKeydown={event => event.key === "Enter" && handleSearch()} placeholder="业务 ID" />
          <Input className={cn("w-[144px]", FILTER_INPUT_CLASS)} value={filters.value.operatorName} onInput={event => setFilters(prev => ({
            ...prev,
            operatorName: (event.target as HTMLInputElement).value
          }))} onKeydown={event => event.key === "Enter" && handleSearch()} placeholder="操作人" />
          <div class="flex h-10 items-center rounded-md border border-slate-200 bg-white px-2 transition-colors focus-within:border-slate-300">
            <input type="date" value={filters.value.beginTime} max={filters.value.endTime || undefined} onInput={event => setFilters(prev => ({
              ...prev,
              beginTime: (event.target as HTMLInputElement).value
            }))} class="w-[116px] bg-transparent px-1 text-sm text-slate-600 focus:outline-none" />
            <span class="px-0.5 text-slate-300">~</span>
            <input type="date" value={filters.value.endTime} min={filters.value.beginTime || undefined} onInput={event => setFilters(prev => ({
              ...prev,
              endTime: (event.target as HTMLInputElement).value
            }))} class="w-[116px] bg-transparent px-1 text-sm text-slate-600 focus:outline-none" />
          </div>
          <div class="flex items-center gap-2">
            <Button className="admin-primary-gradient h-10 px-4" onClick={handleSearch} v-slots={{
              default: () => [<Search class="mr-1.5 h-4 w-4" />, "\u67E5\u8BE2"]
            }} />
            <Button variant="outline" className="h-10 border-slate-200 px-4" onClick={handleReset} v-slots={{
              default: () => ["\u91CD\u7F6E"]
            }} />
          </div>
        </div>
      </div>

      <Card className="overflow-hidden" v-slots={{
        default: () => [<CardContent className="pt-4" v-slots={{
          default: () => [loading.value ? <div class="py-10 text-center text-sm text-muted-foreground">加载中...</div> : records.value.length === 0 ? <div class="py-10 text-center text-sm text-muted-foreground">暂无变更审计日志</div> : <Table className="min-w-[1300px] [&_th]:h-10 [&_th]:py-2 [&_td]:py-2" v-slots={{
            default: () => [<TableHeader v-slots={{
              default: () => [<TableRow v-slots={{
                default: () => [<TableHead className="w-[140px]" v-slots={{
                  default: () => ["\u4E1A\u52A1"]
                }} />, <TableHead className="w-[180px]" v-slots={{
                  default: () => ["\u4E1A\u52A1 ID"]
                }} />, <TableHead className="w-[100px]" v-slots={{
                  default: () => ["\u64CD\u4F5C"]
                }} />, <TableHead className="w-[320px]" v-slots={{
                  default: () => ["\u63CF\u8FF0"]
                }} />, <TableHead className="w-[140px]" v-slots={{
                  default: () => ["\u64CD\u4F5C\u4EBA"]
                }} />, <TableHead className="w-[90px]" v-slots={{
                  default: () => ["\u7ED3\u679C"]
                }} />, <TableHead className="w-[150px]" v-slots={{
                  default: () => ["\u65F6\u95F4"]
                }} />, <TableHead className="sticky right-0 z-20 w-[168px] bg-[#F9FAFB] text-left shadow-[-1px_0_0_rgba(226,232,240,1)]" v-slots={{
                  default: () => ["\u8BE6\u60C5"]
                }} />]
              }} />]
            }} />, <TableBody v-slots={{
              default: () => [records.value.map(item => <TableRow key={item.id} className="group text-[13px] hover:!bg-slate-50" v-slots={{
                default: () => [<TableCell v-slots={{
                  default: () => [<BizTypeCell bizType={item.bizType} />]
                }} />, <TableCell className="font-mono text-xs text-slate-600" v-slots={{
                  default: () => [item.bizId]
                }} />, <TableCell v-slots={{
                  default: () => [<Badge variant="outline" className={cn("font-medium", operationBadgeClass(item.operationType))} v-slots={{
                    default: () => [labelOf(OPERATION_OPTIONS, item.operationType)]
                  }} />]
                }} />, <TableCell className="max-w-[320px] truncate text-slate-700" title={item.actionDesc || ""} v-slots={{
                  default: () => [item.actionDesc || "-"]
                }} />, <TableCell v-slots={{
                  default: () => [<span class="block truncate text-slate-700" title={item.operatorName || item.operatorId || ""}>
                        {item.operatorName || item.operatorId || "-"}
                      </span>]
                }} />, <TableCell v-slots={{
                  default: () => [<span class="inline-flex items-center gap-1.5">
                        <span class={cn("h-1.5 w-1.5 rounded-full", item.success ? "bg-[#52C41A]" : "bg-[#F5222D]")} />
                        <span class="text-slate-700">{item.success ? "成功" : "失败"}</span>
                      </span>]
                }} />, <TableCell v-slots={{
                  default: () => [<RelativeTime value={item.createTime} />]
                }} />, <TableCell className="sticky right-0 z-10 bg-white shadow-[-1px_0_0_rgba(226,232,240,1)] group-hover:bg-slate-50" v-slots={{
                  default: () => [<div class="flex items-center gap-2">
                        <Button size="sm" variant="outline" className="h-8 px-2.5 text-xs" title="查看变更差异" onClick={() => handleOpenDetail(item.id, "diff")} v-slots={{
                      default: () => [<Eye class="h-4 w-4" />, "\u8BE6\u60C5"]
                    }} />
                        <Button size="sm" variant="ghost" className="h-8 px-2.5 text-xs" title="查看操作上下文" onClick={() => handleOpenDetail(item.id, "context")} v-slots={{
                      default: () => [<ScrollText class="h-4 w-4" />, "\u4E0A\u4E0B\u6587"]
                    }} />
                      </div>]
                }} />]
              }} />)]
            }} />]
          }} />]
        }} />]
      }} />

      {pageData.value && total.value > 0 ? <div class="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm text-slate-500">
          <span>
            共 {total.value} 条，显示 {rangeStart.value}-{rangeEnd.value}
          </span>
          <div class="flex flex-wrap items-center gap-2">
            <span>每页</span>
            <Select modelValue={String(pageSize.value)} onUpdate:modelValue={value => {
            setPageSize(Number(value));
            setPageNo(1);
          }} v-slots={{
            default: () => [<SelectTrigger className="h-8 w-[92px]" v-slots={{
              default: () => [<SelectValue />]
            }} />, <SelectContent v-slots={{
              default: () => [PAGE_SIZE_OPTIONS.map(size => <SelectItem key={size} value={String(size)} v-slots={{
                default: () => [size, "\u6761"]
              }} />)]
            }} />]
          }} />
            <Button variant="outline" size="sm" onClick={() => setPageNo(1)} disabled={current.value <= 1} v-slots={{
            default: () => ["\u9996\u9875"]
          }} />
            <Button variant="outline" size="sm" onClick={() => setPageNo(prev => Math.max(1, prev - 1))} disabled={current.value <= 1} v-slots={{
            default: () => ["\u4E0A\u4E00\u9875"]
          }} />
            <span>
              {current.value} / {pages.value}
            </span>
            <Button variant="outline" size="sm" onClick={() => setPageNo(prev => Math.min(pages.value || 1, prev + 1))} disabled={current.value >= pages.value} v-slots={{
            default: () => ["\u4E0B\u4E00\u9875"]
          }} />
            <Button variant="outline" size="sm" onClick={() => setPageNo(pages.value || 1)} disabled={current.value >= pages.value} v-slots={{
            default: () => ["\u672B\u9875"]
          }} />
          </div>
        </div> : null}

      <Dialog open={detailOpen.value} onUpdate:open={setDetailOpen} v-slots={{
        default: () => [<DialogContent className="max-w-[980px] max-h-[85vh] overflow-y-auto" v-slots={{
          default: () => [<DialogHeader v-slots={{
            default: () => [<DialogTitle className="flex items-center gap-2" v-slots={{
              default: () => [<ShieldCheck class="h-5 w-5 text-indigo-500" />, "\u5BA1\u8BA1\u8BE6\u60C5"]
            }} />, <DialogDescription v-slots={{
              default: () => [detail.value ? `${labelOf(BIZ_TYPE_OPTIONS, detail.value.bizType)} · ${detail.value.bizId}` : "加载变更快照"]
            }} />]
          }} />, detailLoading.value ? <div class="py-10 text-center text-sm text-slate-500">加载中...</div> : <div class="space-y-4">
              {detail.value && detail.value.success === false ? <div class="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                  <XCircle class="mt-0.5 h-4 w-4 shrink-0" />
                  <span class="min-w-0 break-words">{detail.value.errorMessage || "操作失败"}</span>
                </div> : null}
              <div class="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                {[{
                key: "diff",
                label: "差异"
              }, {
                key: "before",
                label: "变更前"
              }, {
                key: "after",
                label: "变更后"
              }, {
                key: "context",
                label: "上下文"
              }].map(tab => <button key={tab.key} type="button" onClick={() => setDetailTab(tab.key as DetailTab)} class={detailTab.value === tab.key ? "rounded-md bg-white px-3 py-1.5 text-sm font-medium text-slate-900 shadow-sm" : "rounded-md px-3 py-1.5 text-sm font-medium text-slate-500 transition-colors hover:text-slate-800"}>
                    {tab.label}
                  </button>)}
              </div>
              {detailTab.value === "diff" ? <ChangeDiffTable detail={detail.value} /> : null}
              {detailTab.value === "before" ? <JsonCodeBlock value={detail.value?.beforeSnapshot} /> : null}
              {detailTab.value === "after" ? <JsonCodeBlock value={detail.value?.afterSnapshot} /> : null}
              {detailTab.value === "context" ? <ContextPanel detail={detail.value} /> : null}
            </div>]
        }} />]
      }} />
    </div>;
  };
}, {
  name: "BizChangeLogPage",
  inheritAttrs: false,
  props: []
});
