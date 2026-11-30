import type { VNodeChild } from "vue";
import { refSetter, mountEffect, watchEffectWithCleanup } from "@/composables/component";
import { defineComponent, computed, shallowRef } from "vue";
import { useLocation, useNavigate, useParams } from "@/router/navigation";
import { Check, ChevronDown, ChevronRight, FileUp, FileImage, Info, PlayCircle, RefreshCw, Trash2, Pencil, FileBarChart, X, Eye, MoreHorizontal, FileText, FileSpreadsheet, Link as LinkIcon, Download } from "lucide-vue-next";
import { toast } from "vue-sonner";
import { zodResolver } from "@/composables/useForm";
import { useForm } from "@/composables/useForm";
import * as z from "zod";
import { cn } from "@/lib/utils";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { RelativeTime } from "@/components/RelativeTime";
import { formatFullDateTime } from "@/utils/time";
import type { BudgetFieldSchema, KnowledgeBase, KnowledgeDocument, KnowledgeDocumentUploadPayload, KnowledgeDocumentChunkLog, PageResult, IngestionSpecSchema } from "@/services/knowledgeService";
import { deleteDocument, enableDocument, getKnowledgeBase, getDocumentsPage, getDocument, updateDocument, startDocumentChunk, uploadDocument, getIngestionSpecSchema, getChunkLogsPage, fetchDocumentFile } from "@/services/knowledgeService";
import { getIngestionPipelines, type IngestionPipeline } from "@/services/ingestionService";
import { getSystemSettings } from "@/services/settingsService";
import { DocumentPreview, isDocxType, isImageType, isPreviewableType, isSpreadsheetType } from "@/components/document/DocumentPreview";
import { getErrorMessage } from "@/utils/error";
const PAGE_SIZE = 10;
const STATUS_OPTIONS = [{
  value: "pending",
  label: "pending"
}, {
  value: "running",
  label: "running"
}, {
  value: "failed",
  label: "failed"
}, {
  value: "success",
  label: "success"
}];
const SOURCE_OPTIONS = [{
  value: "file",
  label: "Local File"
}, {
  value: "url",
  label: "Remote URL"
}];
const PROCESS_MODE_OPTIONS = [{
  value: "chunk",
  label: "直接分块"
}, {
  value: "pipeline",
  label: "数据通道"
}];

/**
 * schema 到达前的整篇不分块哨兵
 *
 * 与 FALLBACK_BUDGET 同理：真值由后端随 schema 下发（wholeDocumentSentinel），
 * 这里只负责 schema 未到达那一瞬间不算错，**不是**第二份真相源
 */
const NO_CHUNK_VALUE = -1;
const noChunkValueOf = (schema: IngestionSpecSchema | null) => schema?.wholeDocumentSentinel ?? NO_CHUNK_VALUE;

/**
 * 预算字段的网格列数：字段数能被 3 整除就三列，否则两列
 *
 * 非表格文档是三个字段、恰好铺满一行；表格多一个「每块行数」，四个排三列就剩一个孤零零挂在第二行
 */
const budgetGridCols = (count: number) => count % 3 === 0 ? "md:grid-cols-3" : "md:grid-cols-2";

/**
 * 预算字段的标签行：字段名 + 悬浮详解 + 建议区间
 *
 * 四个字段并排，长说明各占三行就是一堵墙，"调大调小会怎样"因此收进悬浮层；区间不另写一句话，
 * 直接排在标签右侧。展示的是建议值而非合法值——1 或 8192 合法但没人该这么填，摆出来只会误导，
 * 真正越界仍由后端 ChunkBudget 构造期拦下。标签本体由调用方传入：上传弹窗要 FormLabel
 * 关联输入框与错误态，详情弹窗只需一段静态文字
 */
const BudgetLabelRow = defineComponent((componentProps: {
  field: BudgetFieldSchema;
  children?: VNodeChild;
}, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  return () => {
    return <div class="flex items-center gap-1">
    {componentSlots.default?.()}
    {componentProps.field.detail ? <TooltipProvider delayDuration={200} v-slots={{
        default: () => [<Tooltip v-slots={{
          default: () => [<TooltipTrigger asChild v-slots={{
            default: () => [<button type="button" tabindex={-1} aria-label={`${componentProps.field.label}说明`} class="text-muted-foreground/50 transition-colors hover:text-foreground">
              <Info class="h-3.5 w-3.5" />
            </button>]
          }} />, <TooltipContent side="top" className="max-w-64" v-slots={{
            default: () => [<p class="leading-relaxed">{componentProps.field.detail}</p>]
          }} />]
        }} />]
      }} /> : null}
    <span class="ml-auto whitespace-nowrap text-xs tabular-nums text-muted-foreground/60">
      建议 {componentProps.field.recommendedMin} ~ {componentProps.field.recommendedMax}
    </span>
  </div>;
  };
}, {
  name: "BudgetLabelRow",
  inheritAttrs: false,
  props: ["field"]
});

/**
 * 「高级设置」折叠头：块预算三个数字对绝大多数上传者是噪音，默认收起来
 */
const AdvancedToggle = defineComponent((componentProps: {
  open: boolean;
  onToggle: () => void;
}, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  return () => {
    return <button type="button" onClick={componentProps.onToggle} class="flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground">
    {componentProps.open ? <ChevronDown class="h-4 w-4" /> : <ChevronRight class="h-4 w-4" />}
    高级设置
    <span class="ml-1 text-xs">默认值适用于绝大多数文档</span>
  </button>;
  };
}, {
  name: "AdvancedToggle",
  inheritAttrs: false,
  props: ["open", "onToggle"]
});

/**
 * schema 到达前的占位预算
 *
 * 真实默认值由后端 ingestion-spec-schema 下发并覆盖，提交时也只按 schema 字段取值，
 * 所以这里的数字不进任何一次落库。它只负责两件事：弹窗刚打开那一瞬间输入框不空着，
 * 以及 schema 拉取失败时表单校验不空转。值与后端 ChunkBudget.defaults() 保持一致，
 * 但**不是**第二份真相源
 */
const FALLBACK_BUDGET = {
  maxChars: "1024",
  overlapChars: "128",
  rowsPerChunk: "50",
  toleranceFactor: "3"
} as const;

/**
 * 组装摄取配置 JSON：按后端下发的 schema 字段逐个取值，缺失取 schema 默认
 * <p>
 * 用户能配的只有档位与预算本身
 */
const buildIngestionSpec = (parseProfile: string, values: Record<string, string>, schema: IngestionSpecSchema | null, wholeDocument = false): string => {
  const spec: Record<string, number | string> = {
    parseProfile
  };
  for (const field of schema?.budgetFields ?? []) {
    const raw = values[field.key];
    const parsed = raw === undefined || raw.trim() === "" ? NaN : Number(raw);
    spec[field.key] = Number.isFinite(parsed) ? parsed : field.defaultValue;
  }
  // 「整篇不分块」是一个开关，哨兵只是它在线路上的编码——把这个值塞进表单状态，
  // 用户就会在输入框里看见一个 -1
  if (wholeDocument) {
    spec.maxChars = noChunkValueOf(schema);
  }
  return JSON.stringify(spec);
};
const parseIngestionSpec = (raw?: string | null): Record<string, unknown> => {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object") {
      return parsed as Record<string, unknown>;
    }
    return {};
  } catch {
    return {};
  }
};
const statusDotClass = (status?: string | null) => {
  if (!status) return "bg-muted-foreground/40";
  const normalized = status.toLowerCase();
  if (normalized === "success") return "bg-emerald-500";
  if (normalized === "failed") return "bg-red-500";
  if (normalized === "running") return "bg-amber-500";
  if (normalized === "pending") return "bg-slate-400";
  return "bg-muted-foreground/40";
};
const formatSize = (size?: number | null) => {
  if (!size && size !== 0) return "-";
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${parseFloat((size / 1024).toFixed(1))} KB`;
  if (size < 1024 * 1024 * 1024) return `${parseFloat((size / 1024 / 1024).toFixed(1))} MB`;
  return `${parseFloat((size / 1024 / 1024 / 1024).toFixed(1))} GB`;
};
const formatSourceLabel = (sourceType?: string | null) => {
  const normalized = sourceType?.toLowerCase();
  if (normalized === "url") return "Remote URL";
  if (normalized === "file") return "Local File";
  return "-";
};
const ProcessModeCell = defineComponent((componentProps: {
  doc: KnowledgeDocument;
  pipelineMap: Map<string, string>;
  specSchema: IngestionSpecSchema | null;
}, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  const mode = computed(() => componentProps.doc.processMode?.toLowerCase());
  return () => {
    if (mode.value === "chunk") {
      // 档位对该格式没区别时不提这一句：控件都藏了，这里再显示"复杂表格"只是同一个谎言换个出口
      // 历史数据里可能还留着当年选下的假值，按同一份门控挡掉
      const detail = hasParseProfileChoice(componentProps.specSchema, docExtOf(componentProps.doc)) ? parseProfileLabelOf(componentProps.specSchema, readSpecValue(componentProps.doc.ingestionSpec, "parseProfile")) : null;
      const trigger = <span class="cursor-default text-sm">Chunk</span>;
      if (!detail) return trigger;
      return <TooltipProvider delayDuration={300} v-slots={{
        default: () => [<Tooltip v-slots={{
          default: () => [<TooltipTrigger asChild v-slots={{
            default: () => [trigger]
          }} />, <TooltipContent v-slots={{
            default: () => [<p>{componentProps.specSchema?.parseProfileLabel}：{detail}</p>]
          }} />]
        }} />]
      }} />;
    }
    if (mode.value === "pipeline") {
      const pid = componentProps.doc.pipelineId ? String(componentProps.doc.pipelineId) : null;
      const name = pid ? componentProps.pipelineMap.get(pid) : null;
      return <TooltipProvider delayDuration={300} v-slots={{
        default: () => [<Tooltip v-slots={{
          default: () => [<TooltipTrigger asChild v-slots={{
            default: () => [<span class="cursor-default text-sm">Data Pipeline</span>]
          }} />, name ? <TooltipContent v-slots={{
            default: () => [<p>{name}</p>]
          }} /> : null]
        }} />]
      }} />;
    }
    return <span class="text-muted-foreground/35 text-sm">-</span>;
  };
}, {
  name: "ProcessModeCell",
  inheritAttrs: false,
  props: ["doc", "pipelineMap", "specSchema"]
});

/**
 * 档位展示名：label 由后端随 schema 下发，前端不留第二份
 * <p>
 * 前端再硬编码一份就与后端 schema 里的 label 成了同一句话的两个副本，
 * 改文案必漏一处
 */
const parseProfileLabelOf = (schema: IngestionSpecSchema | null, profile?: string | null) => {
  const normalized = profile?.toLowerCase();
  if (!normalized) return null;
  return schema?.parseProfiles.find(option => option.value === normalized)?.label ?? null;
};

/**
 * 把摄取配置里的预算字段拍平成表单值：兼容后端 {budget:{...}} 与扁平两种形状
 */
const flattenBudget = (raw?: string | null): Record<string, unknown> => {
  const spec = parseIngestionSpec(raw);
  const nested = spec["budget"];
  return nested && typeof nested === "object" ? {
    ...spec,
    ...(nested as Record<string, unknown>)
  } : spec;
};

/**
 * 从摄取配置 JSON 里读一个键：配置是后端归一化后的规整 JSON，读取不需要探测多个键名
 */
const readSpecValue = (raw: string | null | undefined, key: string): string | null => {
  const spec = parseIngestionSpec(raw);
  const nested = spec["budget"];
  const value = spec[key] ?? (nested && typeof nested === "object" ? (nested as Record<string, unknown>)[key] : undefined);
  return value === undefined || value === null ? null : String(value);
};

// 表格类文件：按行切分 + key-val 嵌入，预算面板额外暴露"每块行数"
const TABLE_FILE_EXTS = ["xlsx", "xls", "csv"];
const extOf = (name?: string | null) => name?.split(".").pop()?.toLowerCase() ?? "";
const isTableExt = (ext?: string | null) => !!ext && TABLE_FILE_EXTS.includes(ext.toLowerCase());

/**
 * 从链接取后缀：先剥掉 query 与 hash，再取末段路径的扩展名
 * 拿不到后缀（如 /download?id=1）就是空串，界面按"未知格式"处理
 */
const extOfUrl = (url?: string | null) => {
  const path = (url ?? "").trim().split(/[?#]/)[0];
  const lastSegment = path.split("/").pop() ?? "";
  return lastSegment.includes(".") ? extOf(lastSegment) : "";
};

/**
 * 已入库文档的格式后缀：落库的 fileType 优先，URL 文档首次拉取前还没有它，退回链接后缀
 */
const docExtOf = (doc?: KnowledgeDocument | null) => doc?.fileType?.toLowerCase() || extOfUrl(doc?.sourceLocation);

/**
 * 该格式是否值得让用户选解析档位：清单由后端 schema 下发
 * 不在清单里的格式两档命中同一个解析器，摆出选项就是骗用户
 */
const hasParseProfileChoice = (schema: IngestionSpecSchema | null, ext?: string | null) => !!ext && (schema?.parseProfileExtensions ?? []).includes(ext.toLowerCase());
const FILE_TYPE_MAP: Record<string, {
  icon: typeof FileText;
  color: string;
}> = {
  pdf: {
    icon: FileText,
    color: "text-red-500"
  },
  markdown: {
    icon: FileText,
    color: "text-blue-500"
  },
  md: {
    icon: FileText,
    color: "text-blue-500"
  },
  doc: {
    icon: FileText,
    color: "text-blue-600"
  },
  docx: {
    icon: FileText,
    color: "text-blue-600"
  },
  txt: {
    icon: FileText,
    color: "text-slate-500"
  },
  xlsx: {
    icon: FileSpreadsheet,
    color: "text-green-600"
  },
  xls: {
    icon: FileSpreadsheet,
    color: "text-green-600"
  },
  csv: {
    icon: FileSpreadsheet,
    color: "text-emerald-500"
  },
  image: {
    icon: FileImage,
    color: "text-emerald-500"
  },
  png: {
    icon: FileImage,
    color: "text-emerald-500"
  },
  jpg: {
    icon: FileImage,
    color: "text-emerald-500"
  },
  jpeg: {
    icon: FileImage,
    color: "text-emerald-500"
  },
  gif: {
    icon: FileImage,
    color: "text-emerald-500"
  },
  webp: {
    icon: FileImage,
    color: "text-emerald-500"
  },
  svg: {
    icon: FileImage,
    color: "text-emerald-500"
  }
};
const renderFileTypeIcon = (fileType?: string | null, sourceType?: string | null) => {
  const type = fileType?.toLowerCase();
  if (type && FILE_TYPE_MAP[type]) {
    const {
      icon: Icon,
      color
    } = FILE_TYPE_MAP[type];
    return <Icon class={`h-4 w-4 shrink-0 ${color}`} />;
  }
  if (sourceType?.toLowerCase() === "url") {
    return <LinkIcon class="h-4 w-4 shrink-0 text-purple-500" />;
  }
  return <FileText class="h-4 w-4 shrink-0 text-slate-400" />;
};
export const KnowledgeDocumentsPage = defineComponent((componentProps: any, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  const _params = useParams();
  const navigate = useNavigate();
  const kb = shallowRef<KnowledgeBase | null>(null),
    setKb = refSetter(kb);
  const pageData = shallowRef<PageResult<KnowledgeDocument> | null>(null),
    setPageData = refSetter(pageData);
  // 页码塞进 history state（不进 URL，保持 RESTful 路径），离开分块页 navigate(-1) 返回时自动恢复
  const location = useLocation();
  const current = computed(() => Math.max(1, Number((location.state as {
    page?: number;
  } | null)?.page) || 1));
  const setCurrent = (next: number | ((prev: number) => number)) => {
    const value = typeof next === "function" ? next(current.value) : next;
    navigate(location.pathname, {
      replace: true,
      state: {
        ...(location.state as object | null),
        page: value
      }
    });
  };
  const loading = shallowRef(false),
    setLoading = refSetter(loading);
  const statusFilter = shallowRef<string | undefined>(undefined),
    setStatusFilter = refSetter(statusFilter);
  const keyword = shallowRef(""),
    setKeyword = refSetter(keyword);
  const searchInput = shallowRef(""),
    setSearchInput = refSetter(searchInput);
  const uploadOpen = shallowRef(false),
    setUploadOpen = refSetter(uploadOpen);
  const deleteTarget = shallowRef<KnowledgeDocument | null>(null),
    setDeleteTarget = refSetter(deleteTarget);
  const chunkTarget = shallowRef<KnowledgeDocument | null>(null),
    setChunkTarget = refSetter(chunkTarget);
  const detailTarget = shallowRef<KnowledgeDocument | null>(null),
    setDetailTarget = refSetter(detailTarget);
  const detailName = shallowRef(""),
    setDetailName = refSetter(detailName);
  const detailSaving = shallowRef(false),
    setDetailSaving = refSetter(detailSaving);
  const detailProcessMode = shallowRef("chunk"),
    setDetailProcessMode = refSetter(detailProcessMode);
  const detailParseProfile = shallowRef("fast"),
    setDetailParseProfile = refSetter(detailParseProfile);
  const detailPipelineId = shallowRef(""),
    setDetailPipelineId = refSetter(detailPipelineId);
  const specSchema = shallowRef<IngestionSpecSchema | null>(null),
    setSpecSchema = refSetter(specSchema);
  const detailPipelines = shallowRef<IngestionPipeline[]>([]),
    setDetailPipelines = refSetter(detailPipelines);
  const detailConfigValues = shallowRef<Record<string, string>>({}),
    setDetailConfigValues = refSetter(detailConfigValues);
  const detailNoChunk = shallowRef(false),
    setDetailNoChunk = refSetter(detailNoChunk);
  const detailShowAdvanced = shallowRef(false),
    setDetailShowAdvanced = refSetter(detailShowAdvanced);
  const detailSourceLocation = shallowRef(""),
    setDetailSourceLocation = refSetter(detailSourceLocation);
  const detailScheduleEnabled = shallowRef(false),
    setDetailScheduleEnabled = refSetter(detailScheduleEnabled);
  const detailScheduleCron = shallowRef(""),
    setDetailScheduleCron = refSetter(detailScheduleCron);
  const logTarget = shallowRef<KnowledgeDocument | null>(null),
    setLogTarget = refSetter(logTarget);
  const logData = shallowRef<PageResult<KnowledgeDocumentChunkLog> | null>(null),
    setLogData = refSetter(logData);
  const logLoading = shallowRef(false),
    setLogLoading = refSetter(logLoading);
  const previewTarget = shallowRef<KnowledgeDocument | null>(null),
    setPreviewTarget = refSetter(previewTarget);
  const documents = computed(() => pageData.value?.records || []);
  const pipelineMap = shallowRef<Map<string, string>>(new Map()),
    setPipelineMap = refSetter(pipelineMap);
  const selectedIds = shallowRef<Set<string>>(new Set()),
    setSelectedIds = refSetter(selectedIds);
  const batchOperating = shallowRef(false),
    setBatchOperating = refSetter(batchOperating);
  const batchDeleteOpen = shallowRef(false),
    setBatchDeleteOpen = refSetter(batchDeleteOpen);
  const toggleSelect = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);else next.add(id);
      return next;
    });
  };
  const toggleSelectAll = () => {
    if (documents.value.length === 0) return;
    if (selectedIds.value.size === documents.value.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(documents.value.map(d => String(d.id))));
    }
  };
  const handleBatchChunk = async () => {
    if (selectedIds.value.size === 0) return;
    setBatchOperating(true);
    let done = 0;
    try {
      for (const id of selectedIds.value) {
        await startDocumentChunk(id);
        done++;
      }
      toast.success(`已触发 ${done} 个文档分块`);
      setSelectedIds(new Set());
      await loadDocuments(current.value, statusFilter.value, keyword.value);
    } catch (error) {
      toast.error(getErrorMessage(error, `已处理 ${done}/${selectedIds.value.size}，操作中断`));
    } finally {
      setBatchOperating(false);
    }
  };
  const handleBatchDelete = async () => {
    if (selectedIds.value.size === 0) return;
    setBatchOperating(true);
    let done = 0;
    try {
      for (const id of selectedIds.value) {
        await deleteDocument(id);
        done++;
      }
      toast.success(`已删除 ${done} 个文档`);
      setSelectedIds(new Set());
      setCurrent(1);
      await loadDocuments(1, statusFilter.value, keyword.value);
    } catch (error) {
      toast.error(getErrorMessage(error, `已处理 ${done}/${selectedIds.value.size}，操作中断`));
    } finally {
      setBatchOperating(false);
    }
  };
  const loadKnowledgeBase = async () => {
    if (!_params.kbId) return;
    try {
      const data = await getKnowledgeBase(_params.kbId);
      setKb(data);
    } catch (error) {
      toast.error(getErrorMessage(error, "加载知识库失败"));
      console.error(error);
    }
  };
  const loadDocuments = async (page = current.value, status = statusFilter.value, keywordValue = keyword.value) => {
    if (!_params.kbId) return;
    setLoading(true);
    try {
      const data = await getDocumentsPage(_params.kbId, {
        current: page,
        size: PAGE_SIZE,
        status,
        keyword: keywordValue || undefined
      });
      setPageData(data);
    } catch (error) {
      toast.error(getErrorMessage(error, "加载文档失败"));
      console.error(error);
    } finally {
      setLoading(false);
    }
  };
  const handleSearch = () => {
    setCurrent(1);
    setKeyword(searchInput.value.trim());
  };
  const handleRefresh = () => {
    loadDocuments(current.value, statusFilter.value, keyword.value);
  };
  const handleDelete = async () => {
    if (!deleteTarget.value) return;
    try {
      await deleteDocument(String(deleteTarget.value.id));
      toast.success("删除成功");
      setDeleteTarget(null);
      setCurrent(1);
      await loadDocuments(1, statusFilter.value, keyword.value);
    } catch (error) {
      toast.error(getErrorMessage(error, "删除失败"));
      console.error(error);
    }
  };
  const handleChunk = async () => {
    if (!chunkTarget.value) return;
    try {
      await startDocumentChunk(String(chunkTarget.value.id));
      toast.success("已开始分块");
      setChunkTarget(null);
      await loadDocuments(current.value, statusFilter.value, keyword.value);
    } catch (error) {
      toast.error(getErrorMessage(error, "分块失败"));
      console.error(error);
    }
  };
  const handleToggleEnabled = async (doc: KnowledgeDocument) => {
    const enabled = Boolean(doc.enabled);
    try {
      await enableDocument(String(doc.id), !enabled);
      toast.success(!enabled ? "已启用" : "已禁用");
      await loadDocuments(current.value, statusFilter.value, keyword.value);
    } catch (error) {
      toast.error(getErrorMessage(error, "操作失败"));
      console.error(error);
    }
  };
  const handleDetailSave = async () => {
    if (!detailTarget.value) return;
    const nextName = detailName.value.trim();
    if (!nextName) {
      toast.error("文档名称不能为空");
      return;
    }
    if (detailProcessMode.value === "chunk" && !detailNoChunk.value) {
      for (const field of specSchema.value?.budgetFields ?? []) {
        const value = Number(detailConfigValues.value[field.key] ?? field.defaultValue);
        if (!Number.isFinite(value) || value < field.min || value > field.max) {
          toast.error(`${field.label}需落在 ${field.min} ~ ${field.max}`);
          return;
        }
      }
      const budgetMaxChars = Number(detailConfigValues.value["maxChars"]);
      const budgetOverlap = Number(detailConfigValues.value["overlapChars"]);
      if (Number.isFinite(budgetMaxChars) && Number.isFinite(budgetOverlap) && budgetMaxChars > 0 && budgetOverlap >= budgetMaxChars) {
        toast.error("块重叠必须小于块大小");
        return;
      }
    }
    setDetailSaving(true);
    try {
      const data: Parameters<typeof updateDocument>[1] = {
        docName: nextName,
        processMode: detailProcessMode.value
      };
      if (detailProcessMode.value === "chunk") {
        // 档位对该格式没区别时一律提交 fast：不把"声明过复杂表格"这件从未发生的事写进库，
        // 顺带把历史遗留的假值洗掉
        const profile = hasParseProfileChoice(specSchema.value, docExtOf(detailTarget.value)) ? detailParseProfile.value : "fast";
        data.ingestionSpec = buildIngestionSpec(profile, detailConfigValues.value, specSchema.value, detailNoChunk.value);
      } else {
        data.pipelineId = detailPipelineId.value;
      }
      // 添加定时调度相关字段（仅 URL 类型）
      if (detailTarget.value.sourceType?.toLowerCase() === "url") {
        if (detailSourceLocation.value.trim()) {
          data.sourceLocation = detailSourceLocation.value.trim();
        }
        data.scheduleEnabled = detailScheduleEnabled.value ? 1 : 0;
        if (detailScheduleCron.value.trim()) {
          data.scheduleCron = detailScheduleCron.value.trim();
        }
      }
      await updateDocument(String(detailTarget.value.id), data);
      toast.success("更新成功");
      await loadDocuments(current.value, statusFilter.value, keyword.value);
      setDetailTarget(null);
    } catch (error) {
      toast.error(getErrorMessage(error, "更新失败"));
      console.error(error);
    } finally {
      setDetailSaving(false);
    }
  };
  const loadChunkLogs = async (docId: string) => {
    setLogLoading(true);
    try {
      const data = await getChunkLogsPage(docId, 1, 1);
      setLogData(data);
    } catch (error) {
      toast.error(getErrorMessage(error, "加载分块日志失败"));
      console.error(error);
    } finally {
      setLogLoading(false);
    }
  };
  const handleOpenChunkLogs = (doc: KnowledgeDocument) => {
    setLogTarget(doc);
    loadChunkLogs(String(doc.id));
  };
  const handlePreview = (doc: KnowledgeDocument) => {
    setPreviewTarget(doc);
  };
  const handleDownload = async (doc: KnowledgeDocument) => {
    try {
      const buffer = await fetchDocumentFile(String(doc.id));
      const blob = new Blob([buffer]);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      // docName 通常已含扩展名，仅在完全没有后缀时才按 fileType 补全
      const name = doc.docName || `document-${doc.id}`;
      const hasExt = /\.[^./\\]+$/.test(name);
      anchor.download = !hasExt && doc.fileType ? `${name}.${doc.fileType.toLowerCase()}` : name;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch (error) {
      toast.error(getErrorMessage(error, "下载失败"));
    }
  };
  const formatDuration = (ms?: number | null) => {
    if (!ms && ms !== 0) return "-";
    if (ms < 1000) return `${ms}ms`;
    return `${(ms / 1000).toFixed(2)}s`;
  };
  const formatLogStatus = (status?: string) => {
    if (status === "success") return "成功";
    if (status === "failed") return "失败";
    if (status === "running") return "进行中";
    return status || "-";
  };
  const detailSourceType = computed(() => detailTarget.value?.sourceType?.toLowerCase());
  const detailIsUrlSource = computed(() => detailSourceType.value === "url");
  const detailNameLabel = computed(() => detailIsUrlSource.value ? "文档名称" : "本地文件");
  // 格式判定与上传弹窗同一套依据，免得出现"上传时能选、回来编辑却没这一项"
  const detailFileType = computed(() => docExtOf(detailTarget.value));
  // 表格类：预算面板额外显示"每块行数"
  const isDetailTable = computed(() => isTableExt(detailFileType.value));

  // 预算字段：表格类才需要"每块行数"
  const detailBudgetFields = computed(() => (specSchema.value?.budgetFields ?? []).filter(field => field.key !== "rowsPerChunk" || isDetailTable.value));

  // 档位选项：只对两档确实命中不同解析器的格式展示
  const showDetailParseProfile = computed(() => hasParseProfileChoice(specSchema.value, detailFileType.value));

  // 开关只切自己：预算值原地留着，开启期间那几个输入框是禁用的，
  // 不需要"存一份原值再还原"那套腾挪
  const handleDetailNoChunkToggle = () => setDetailNoChunk(prev => !prev);
  const handleDetailBudgetChange = (key: string, value: string) => {
    setDetailConfigValues(v => ({
      ...v,
      [key]: value
    }));
  };
  mountEffect(() => {
    getIngestionPipelines(1, 200).then(r => {
      const map = new Map<string, string>();
      (r.records || []).forEach(p => map.set(String(p.id), p.name));
      setPipelineMap(map);
    }).catch(() => {});
    // schema 是静态的，且列表与编辑弹窗都要用它判定档位是否适用，挂载拉一次即可
    getIngestionSpecSchema().then(setSpecSchema).catch(() => {});
  });
  watchEffectWithCleanup(() => {
    loadKnowledgeBase();
  }, () => [loadKnowledgeBase]);
  watchEffectWithCleanup(() => {
    loadDocuments();
  }, () => [loadDocuments]);
  watchEffectWithCleanup(() => {
    if (detailTarget.value) {
      setDetailName(detailTarget.value.docName || "");
      const mode = (detailTarget.value.processMode || "chunk").toLowerCase();
      setDetailProcessMode(mode);
      setDetailParseProfile((readSpecValue(detailTarget.value.ingestionSpec, "parseProfile") || "fast").toLowerCase());
      setDetailPipelineId(detailTarget.value.pipelineId ? String(detailTarget.value.pipelineId) : "");
      setDetailSourceLocation(detailTarget.value.sourceLocation || "");
      setDetailScheduleEnabled(Boolean(detailTarget.value.scheduleEnabled));
      setDetailScheduleCron(detailTarget.value.scheduleCron || "");

      // 从文档的摄取配置 JSON 解析预算值
      const config = flattenBudget(detailTarget.value.ingestionSpec);
      const values: Record<string, string> = {};
      for (const [k, v] of Object.entries(config)) {
        values[k] = String(v);
      }

      // 整篇不分块只是个开关：哨兵留在线路上，输入框回落默认值，
      // 不把 -1 摆到用户眼前，取消开关时也就有个能用的起点
      const isWholeDocument = values["maxChars"] === String(noChunkValueOf(specSchema.value));
      setDetailNoChunk(isWholeDocument);
      if (isWholeDocument) {
        for (const field of specSchema.value?.budgetFields ?? []) {
          values[field.key] = String(field.defaultValue);
        }
      }
      setDetailConfigValues(values);

      // 这篇动过预算就自动展开：折叠是为了少打扰，不是为了藏住已经生效的设置
      setDetailShowAdvanced((specSchema.value?.budgetFields ?? []).some(field => values[field.key] !== undefined && values[field.key] !== String(field.defaultValue)));

      // 加载管道列表（配置 schema 已在挂载时拉过）
      getIngestionPipelines(1, 100).then(r => setDetailPipelines(r.records || [])).catch(() => {});
    } else {
      setDetailName("");
      setDetailProcessMode("chunk");
      setDetailParseProfile("fast");
      setDetailPipelineId("");
      setDetailConfigValues({});
      setDetailPipelines([]);
      setDetailSourceLocation("");
      setDetailScheduleEnabled(false);
      setDetailScheduleCron("");
      setDetailNoChunk(false);
      setDetailShowAdvanced(false);
    }
  }, () => [detailTarget.value, specSchema.value]);
  return () => {
    return <div class="admin-page">
      <div class="admin-page-header">
        <div>
          <h1 class="admin-page-title">文档管理</h1>
          <p class="admin-page-subtitle">
            {kb.value ? `${kb.value.name}（${kb.value.collectionName}）` : _params.kbId}
          </p>
        </div>
        <div class="admin-page-actions">
          <Button variant="outline" onClick={() => navigate("/admin/knowledge")} v-slots={{
            default: () => ["\u8FD4\u56DE\u77E5\u8BC6\u5E93"]
          }} />
          <Button className="admin-primary-gradient" onClick={() => setUploadOpen(true)} v-slots={{
            default: () => [<FileUp class="mr-2 h-4 w-4" />, "\u4E0A\u4F20\u6587\u6863"]
          }} />
        </div>
      </div>

      <Card v-slots={{
        default: () => [<CardHeader v-slots={{
          default: () => [<div class="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <CardTitle v-slots={{
                default: () => ["\u6587\u6863\u5217\u8868"]
              }} />
              <CardDescription v-slots={{
                default: () => ["\u652F\u6301\u7B5B\u9009\u4E0E\u5206\u5757\u7BA1\u7406"]
              }} />
            </div>
            <div class="flex flex-1 flex-wrap items-center justify-end gap-2">
              <Input value={searchInput.value} onInput={event => setSearchInput((event.target as HTMLInputElement).value)} placeholder="搜索文档名称" className="max-w-xs" />
              <Button variant="outline" onClick={handleSearch} v-slots={{
                default: () => ["\u641C\u7D22"]
              }} />
              <Select modelValue={statusFilter.value || "all"} onUpdate:modelValue={value => {
                setCurrent(1);
                setStatusFilter(value === "all" ? undefined : value);
              }} v-slots={{
                default: () => [<SelectTrigger className="w-[160px]" v-slots={{
                  default: () => [<SelectValue placeholder="状态" />]
                }} />, <SelectContent v-slots={{
                  default: () => [<SelectItem value="all" v-slots={{
                    default: () => ["\u5168\u90E8\u72B6\u6001"]
                  }} />, STATUS_OPTIONS.map(option => <SelectItem key={option.value} value={option.value} v-slots={{
                    default: () => [option.label]
                  }} />)]
                }} />]
              }} />
              <Button variant="outline" onClick={handleRefresh} v-slots={{
                default: () => [<RefreshCw class="mr-2 h-4 w-4" />, "\u5237\u65B0"]
              }} />
            </div>
          </div>]
        }} />, <CardContent v-slots={{
          default: () => [loading.value ? <div class="py-8 text-center text-muted-foreground">加载中...</div> : documents.value.length === 0 ? <div class="py-8 text-center text-muted-foreground">暂无文档</div> : <Table className="min-w-[910px]" v-slots={{
            default: () => [<TableHeader v-slots={{
              default: () => [<TableRow v-slots={{
                default: () => [<TableHead className="w-[40px]" v-slots={{
                  default: () => [<Checkbox modelValue={documents.value.length > 0 && selectedIds.value.size === documents.value.length} onUpdate:modelValue={toggleSelectAll} />]
                }} />, <TableHead className="w-[280px]" v-slots={{
                  default: () => ["\u6587\u6863"]
                }} />, <TableHead className="w-[110px]" v-slots={{
                  default: () => ["\u72B6\u6001"]
                }} />, <TableHead className="w-[70px]" v-slots={{
                  default: () => ["\u542F\u7528"]
                }} />, <TableHead className="w-[80px]" v-slots={{
                  default: () => ["\u5206\u5757\u6570"]
                }} />, <TableHead className="w-[120px]" v-slots={{
                  default: () => ["\u5904\u7406\u6A21\u5F0F"]
                }} />, <TableHead className="w-[170px]" v-slots={{
                  default: () => ["\u66F4\u65B0\u65F6\u95F4"]
                }} />, <TableHead className="w-[170px] text-left" v-slots={{
                  default: () => ["\u64CD\u4F5C"]
                }} />]
              }} />]
            }} />, <TableBody v-slots={{
              default: () => [documents.value.map(doc => <TableRow key={doc.id} v-slots={{
                default: () => [<TableCell v-slots={{
                  default: () => [<Checkbox modelValue={selectedIds.value.has(String(doc.id))} onUpdate:modelValue={() => toggleSelect(String(doc.id))} />]
                }} />, <TableCell v-slots={{
                  default: () => [<div class="flex items-center gap-2.5 min-w-0 max-w-[320px]">
                        {renderFileTypeIcon(doc.fileType, doc.sourceType)}
                        <div class="min-w-0 flex-1">
                          <div class="flex items-center gap-1.5 min-w-0">
                            <button type="button" class="block truncate min-w-0 text-left font-medium text-slate-900 transition-colors hover:text-indigo-600 hover:underline underline-offset-4" title={doc.docName || ""} onClick={() => navigate(`/admin/knowledge/${_params.kbId}/docs/${doc.id}`)}>
                              {doc.docName || "-"}
                            </button>
                            {doc.chunksEdited ? <span class="shrink-0 rounded-full bg-amber-50 px-1.5 py-px text-[10px] font-medium text-amber-700 ring-1 ring-amber-200" title="该文档存在被手工编辑过的分块，重新分块会丢失">
                                已编辑
                              </span> : null}
                          </div>
                          <div class="mt-0.5 truncate text-xs text-muted-foreground">
                            {[doc.fileType, doc.fileSize ? formatSize(doc.fileSize) : null, doc.sourceType ? formatSourceLabel(doc.sourceType) : null].filter(Boolean).join(" · ")}
                          </div>
                        </div>
                      </div>]
                }} />, <TableCell v-slots={{
                  default: () => [<div class="inline-flex items-center gap-2 text-xs text-muted-foreground">
                        <span class={cn("h-2 w-2 rounded-full", statusDotClass(doc.status))} />
                        <span>{doc.status || "-"}</span>
                      </div>]
                }} />, <TableCell v-slots={{
                  default: () => [(() => {
                    const enabled = Boolean(doc.enabled);
                    return <button type="button" role="switch" aria-checked={enabled} aria-label={enabled ? "已启用，点击禁用" : "已禁用，点击启用"} onClick={() => handleToggleEnabled(doc)} class={cn("relative inline-flex h-5 w-9 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-background", enabled ? "bg-blue-600" : "bg-slate-200")}>
                            <span class={cn("inline-block h-4 w-4 transform rounded-full bg-background shadow transition-transform", enabled ? "translate-x-4" : "translate-x-1")} />
                          </button>;
                  })()]
                }} />, <TableCell v-slots={{
                  default: () => [doc.chunkCount != null && doc.chunkCount > 0 ? <span class="tabular-nums">{doc.chunkCount}</span> : <span class="text-muted-foreground/50">-</span>]
                }} />, <TableCell v-slots={{
                  default: () => [<ProcessModeCell doc={doc} pipelineMap={pipelineMap.value} specSchema={specSchema.value} />]
                }} />, <TableCell v-slots={{
                  default: () => [<RelativeTime value={doc.updateTime} updatedBy={doc.updatedBy} />]
                }} />, <TableCell v-slots={{
                  default: () => [<div class="flex items-center gap-2">
                        {isPreviewableType(doc.fileType) ? <Button size="sm" variant="outline" onClick={() => handlePreview(doc)} v-slots={{
                      default: () => [<Eye class="h-4 w-4 mr-1" />, "\u9884\u89C8"]
                    }} /> : null}
                        <Button size="sm" variant="outline" onClick={async () => {
                      try {
                        const detail = await getDocument(String(doc.id));
                        setDetailTarget(detail);
                      } catch (error) {
                        toast.error(getErrorMessage(error, "加载文档详情失败"));
                      }
                    }} v-slots={{
                      default: () => [<Pencil class="h-4 w-4 mr-1" />, "\u7F16\u8F91"]
                    }} />
                        <Button size="sm" variant="outline" onClick={() => setChunkTarget(doc)} v-slots={{
                      default: () => [<PlayCircle class="h-4 w-4 mr-1" />, "\u5206\u5757"]
                    }} />
                        <DropdownMenu v-slots={{
                      default: () => [<DropdownMenuTrigger asChild v-slots={{
                        default: () => [<Button size="icon" variant="ghost" className="h-8 w-8" title="更多" v-slots={{
                          default: () => [<MoreHorizontal class="h-3.5 w-3.5" />]
                        }} />]
                      }} />, <DropdownMenuContent align="end" v-slots={{
                        default: () => [<DropdownMenuItem onClick={() => handleDownload(doc)} v-slots={{
                          default: () => [<Download class="mr-2 h-4 w-4" />, "\u4E0B\u8F7D\u6587\u4EF6"]
                        }} />, <DropdownMenuItem onClick={() => handleOpenChunkLogs(doc)} v-slots={{
                          default: () => [<FileBarChart class="mr-2 h-4 w-4" />, "\u5206\u5757\u8BE6\u60C5"]
                        }} />, <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={() => setDeleteTarget(doc)} v-slots={{
                          default: () => [<Trash2 class="mr-2 h-4 w-4" />, "\u5220\u9664"]
                        }} />]
                      }} />]
                    }} />
                      </div>]
                }} />]
              }} />)]
            }} />]
          }} />, pageData.value ? <div class="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm text-slate-500">
              <span>共 {pageData.value.total} 条</span>
              <div class="flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={() => setCurrent(prev => Math.max(1, prev - 1))} disabled={pageData.value.current <= 1} v-slots={{
                default: () => ["\u4E0A\u4E00\u9875"]
              }} />
                <span>
                  {pageData.value.current} / {pageData.value.pages}
                </span>
                <Button variant="outline" size="sm" onClick={() => setCurrent(prev => Math.min(pageData.value?.pages || 1, prev + 1))} disabled={pageData.value.current >= pageData.value.pages} v-slots={{
                default: () => ["\u4E0B\u4E00\u9875"]
              }} />
              </div>
            </div> : null]
        }} />]
      }} />

      <UploadDialog open={uploadOpen.value} onOpenChange={setUploadOpen} onSubmit={async payload => {
        if (!_params.kbId) return;
        await uploadDocument(_params.kbId, payload);
        toast.success("上传成功");
        setUploadOpen(false);
        setCurrent(1);
        await loadDocuments(1, statusFilter.value, keyword.value);
      }} />

      <AlertDialog open={Boolean(deleteTarget.value)} onUpdate:open={open => !open ? setDeleteTarget(null) : null} v-slots={{
        default: () => [<AlertDialogContent v-slots={{
          default: () => [<AlertDialogHeader v-slots={{
            default: () => [<AlertDialogTitle v-slots={{
              default: () => ["\u786E\u8BA4\u5220\u9664\u6587\u6863\uFF1F"]
            }} />, <AlertDialogDescription v-slots={{
              default: () => ["\u6587\u6863 [", deleteTarget.value?.docName, "] \u5C06\u88AB\u5220\u9664\uFF0C\u4E14\u5411\u91CF\u6570\u636E\u4F1A\u6E05\u7406\u3002"]
            }} />]
          }} />, <AlertDialogFooter v-slots={{
            default: () => [<AlertDialogCancel v-slots={{
              default: () => ["\u53D6\u6D88"]
            }} />, <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground" v-slots={{
              default: () => ["\u5220\u9664"]
            }} />]
          }} />]
        }} />]
      }} />

      <AlertDialog open={batchDeleteOpen.value} onUpdate:open={open => !open ? setBatchDeleteOpen(false) : null} v-slots={{
        default: () => [<AlertDialogContent v-slots={{
          default: () => [<AlertDialogHeader v-slots={{
            default: () => [<AlertDialogTitle v-slots={{
              default: () => ["\u786E\u8BA4\u6279\u91CF\u5220\u9664\uFF1F"]
            }} />, <AlertDialogDescription v-slots={{
              default: () => ["\u5C06\u5220\u9664\u9009\u4E2D\u7684", selectedIds.value.size, "\u4E2A\u6587\u6863\uFF0C\u4E14\u5411\u91CF\u6570\u636E\u4F1A\u6E05\u7406\u3002"]
            }} />]
          }} />, <AlertDialogFooter v-slots={{
            default: () => [<AlertDialogCancel v-slots={{
              default: () => ["\u53D6\u6D88"]
            }} />, <AlertDialogAction onClick={async () => {
              setBatchDeleteOpen(false);
              await handleBatchDelete();
            }} className="bg-destructive text-destructive-foreground" v-slots={{
              default: () => ["\u5220\u9664", selectedIds.value.size, "\u4E2A\u6587\u6863"]
            }} />]
          }} />]
        }} />]
      }} />

      <AlertDialog open={Boolean(chunkTarget.value)} onUpdate:open={open => !open ? setChunkTarget(null) : null} v-slots={{
        default: () => [<AlertDialogContent v-slots={{
          default: () => [<AlertDialogHeader v-slots={{
            default: () => [<AlertDialogTitle v-slots={{
              default: () => [chunkTarget.value?.chunkCount ? "重新分块？" : "开始分块？"]
            }} />, <AlertDialogDescription asChild v-slots={{
              default: () => [<div class="space-y-2">
                {chunkTarget.value?.chunkCount ? <>
                    <div>文档 [{chunkTarget.value?.docName}] 已有 {chunkTarget.value.chunkCount} 个分块记录。</div>
                    <div class="font-medium text-amber-600">重新分块会清空原有 Chunk 记录及向量数据。</div>
                    {chunkTarget.value?.chunksEdited ? <div class="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                        <span class="font-semibold">注意：</span>
                        该文档存在被手工编辑过的分块，重新分块会从源文件重新生成，
                        <span class="font-semibold">所有手动修改将丢失且无法恢复</span>。
                      </div> : null}
                  </> : <div>文档 [{chunkTarget.value?.docName}] 将开始分块并写入向量库。</div>}
              </div>]
            }} />]
          }} />, <AlertDialogFooter v-slots={{
            default: () => [<AlertDialogCancel v-slots={{
              default: () => ["\u53D6\u6D88"]
            }} />, <AlertDialogAction onClick={handleChunk} className={chunkTarget.value?.chunksEdited ? "bg-destructive text-destructive-foreground hover:bg-destructive/90" : undefined} v-slots={{
              default: () => [chunkTarget.value?.chunkCount ? "确认" : "开始"]
            }} />]
          }} />]
        }} />]
      }} />

      <Dialog open={Boolean(detailTarget.value)} onUpdate:open={open => !open ? setDetailTarget(null) : null} v-slots={{
        default: () => [<DialogContent className="max-h-[90vh] overflow-y-auto sidebar-scroll sm:max-w-[620px]" onOpenAutoFocus={e => e.preventDefault()} onCloseAutoFocus={e => {
          e.preventDefault();
          requestAnimationFrame(() => (document.activeElement as HTMLElement)?.blur());
        }} v-slots={{
          default: () => [<DialogHeader v-slots={{
            default: () => [<DialogTitle v-slots={{
              default: () => ["\u7F16\u8F91\u6587\u6863"]
            }} />, <DialogDescription v-slots={{
              default: () => ["\u4FEE\u6539\u6587\u6863\u914D\u7F6E\uFF0C\u4FDD\u5B58\u540E\u9700\u91CD\u65B0\u5206\u5757\u624D\u4F1A\u751F\u6548"]
            }} />]
          }} />, detailTarget.value ? <div class="space-y-4">
              <div>
                <div class="text-sm font-medium mb-2">来源类型</div>
                <div class="flex h-9 items-center rounded-md border border-input bg-muted px-3 text-sm text-muted-foreground">
                  {formatSourceLabel(detailTarget.value.sourceType)}
                </div>
              </div>

              <div>
                <div class="text-sm font-medium mb-2">{detailNameLabel.value}</div>
                <Input value={detailName.value} onInput={event => setDetailName((event.target as HTMLInputElement).value)} />
              </div>

              {detailIsUrlSource.value ? <>
                  <div>
                    <div class="text-sm font-medium mb-2">来源地址</div>
                    <Input value={detailSourceLocation.value} onInput={e => setDetailSourceLocation((e.target as HTMLInputElement).value)} placeholder="https://example.com/document.pdf" />
                  </div>
                  <div class="space-y-3 rounded-lg border p-3">
                    <div class="flex items-center justify-between">
                      <div>
                        <div class="text-sm font-medium">开启定时拉取</div>
                        <div class="text-sm text-muted-foreground">开启后按频率自动更新文档</div>
                      </div>
                      <Checkbox modelValue={detailScheduleEnabled.value} onUpdate:modelValue={checked => setDetailScheduleEnabled(Boolean(checked))} />
                    </div>
                    {detailScheduleEnabled.value ? <div>
                        <div class="text-sm font-medium mb-2">拉取频率（Cron表达式）</div>
                        <Input value={detailScheduleCron.value} onInput={e => setDetailScheduleCron((e.target as HTMLInputElement).value)} placeholder="0 0 * * * (每小时)" />
                        <div class="text-sm text-muted-foreground mt-1">
                          例如：0 0 * * * (每小时)，0 0 0 * * * (每天)
                        </div>
                      </div> : null}
                  </div>
                </> : null}

              <div>
                <div class="text-sm font-medium mb-2">处理模式</div>
                <Select modelValue={detailProcessMode.value} onUpdate:modelValue={setDetailProcessMode} v-slots={{
                default: () => [<SelectTrigger v-slots={{
                  default: () => [<SelectValue />]
                }} />, <SelectContent v-slots={{
                  default: () => [<SelectItem value="chunk" v-slots={{
                    default: () => ["\u5206\u5757\u7B56\u7565"]
                  }} />, <SelectItem value="pipeline" v-slots={{
                    default: () => ["\u6570\u636E\u901A\u9053"]
                  }} />]
                }} />]
              }} />
                <div class="text-sm text-muted-foreground mt-1">
                  分块策略：直接分块；数据通道：使用Pipeline清洗
                </div>
              </div>

              {detailProcessMode.value === "pipeline" ? <div>
                  <div class="text-sm font-medium mb-2">数据通道</div>
                  <Select modelValue={detailPipelineId.value} onUpdate:modelValue={setDetailPipelineId} v-slots={{
                default: () => [<SelectTrigger v-slots={{
                  default: () => [<SelectValue placeholder="选择数据通道" />]
                }} />, <SelectContent v-slots={{
                  default: () => [detailPipelines.value.map(p => <SelectItem key={p.id} value={String(p.id)} v-slots={{
                    default: () => [p.name]
                  }} />)]
                }} />]
              }} />
                </div> : null}

              {detailProcessMode.value === "chunk" ? <div class="space-y-3 rounded-lg border p-3">
                  <p class="text-sm text-muted-foreground leading-relaxed">
                    切法由文档结构决定：标题、表格、代码、列表各按自身边界切分，每块自动带上所属章节
                  </p>
                  {showDetailParseProfile.value ? <div>
                      <div class="text-sm font-medium mb-2">{specSchema.value?.parseProfileLabel}</div>
                      <Select modelValue={detailParseProfile.value} onUpdate:modelValue={setDetailParseProfile} v-slots={{
                  default: () => [<SelectTrigger v-slots={{
                    default: () => [<SelectValue />]
                  }} />, <SelectContent v-slots={{
                    default: () => [(specSchema.value?.parseProfiles ?? []).map(option => <SelectItem key={option.value} value={option.value} v-slots={{
                      default: () => [option.label]
                    }} />)]
                  }} />]
                }} />
                      <div class="text-sm text-muted-foreground mt-1">
                        {specSchema.value?.parseProfiles.find(o => o.value === detailParseProfile.value)?.hint ?? ""}
                      </div>
                    </div> : null}
                  <div class="flex items-center gap-3">
                    <button type="button" role="switch" aria-checked={detailNoChunk.value} onClick={handleDetailNoChunkToggle} class={cn("relative inline-flex h-5 w-9 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-background", detailNoChunk.value ? "bg-blue-600" : "bg-slate-200")}>
                      <span class={cn("inline-block h-4 w-4 transform rounded-full bg-background shadow transition-transform", detailNoChunk.value ? "translate-x-4" : "translate-x-1")} />
                    </button>
                    <div>
                      <div class="text-sm font-medium">整篇不分块</div>
                      <div class="text-sm text-muted-foreground">开启后整个文档作为一个块入库</div>
                    </div>
                  </div>
                  <div>
                    <AdvancedToggle open={detailShowAdvanced.value} onToggle={() => setDetailShowAdvanced(v => !v)} />
                    {detailShowAdvanced.value ? <div class={cn("mt-3 grid gap-4", budgetGridCols(detailBudgetFields.value.length))}>
                        {detailBudgetFields.value.map(field => <div key={field.key} class="space-y-2">
                            <BudgetLabelRow field={field} v-slots={{
                      default: () => [<span class="text-xs font-medium">{field.label}</span>]
                    }} />
                            <Input type="number" min={field.min} max={field.max} value={detailConfigValues.value[field.key] ?? String(field.defaultValue)} disabled={detailNoChunk.value} onInput={e => handleDetailBudgetChange(field.key, (e.target as HTMLInputElement).value)} />
                            <div class="text-xs text-muted-foreground">{field.hint}</div>
                          </div>)}
                      </div> : null}
                  </div>
                </div> : null}
            </div> : null, <DialogFooter v-slots={{
            default: () => [<Button variant="outline" onClick={() => setDetailTarget(null)} disabled={detailSaving.value} v-slots={{
              default: () => ["\u5173\u95ED"]
            }} />, <Button onClick={handleDetailSave} disabled={detailSaving.value || !detailName.value.trim()} v-slots={{
              default: () => [detailSaving.value ? "保存中..." : "保存"]
            }} />]
          }} />]
        }} />]
      }} />

      <Dialog open={Boolean(previewTarget.value)} onUpdate:open={open => !open ? setPreviewTarget(null) : null} v-slots={{
        default: () => [<DialogContent hideClose className={
        // 正文区用纯白：pdf 画布、docx 页面本身就是白的，弹窗底色带灰会在正文四周描出一圈内嵌外框
        previewTarget.value?.fileType === "pdf" || isDocxType(previewTarget.value?.fileType) || isSpreadsheetType(previewTarget.value?.fileType) || isImageType(previewTarget.value?.fileType) ? "flex h-[92vh] flex-col overflow-hidden bg-white sm:max-w-[1100px] p-0" : "flex max-h-[90vh] flex-col overflow-hidden bg-white sm:max-w-[900px] p-0"} onOpenAutoFocus={e => e.preventDefault()} onCloseAutoFocus={e => {
          e.preventDefault();
          requestAnimationFrame(() => (document.activeElement as HTMLElement)?.blur());
        }} v-slots={{
          default: () => [<div class="sticky top-0 z-10 flex items-center justify-between border-b bg-card px-6 py-3">
            <span class="text-sm font-medium text-muted-foreground truncate">{previewTarget.value?.docName || "预览"}</span>
            <DialogClose class="rounded-md p-1.5 opacity-50 transition-all hover:opacity-100 hover:bg-muted focus-visible:outline-none" v-slots={{
              default: () => [<X class="h-3.5 w-3.5" />]
            }} />
          </div>, previewTarget.value ? <DocumentPreview docId={String(previewTarget.value.id)} fileType={previewTarget.value.fileType} docName={previewTarget.value.docName} /> : null]
        }} />]
      }} />

      <Dialog open={Boolean(logTarget.value)} onUpdate:open={open => !open ? setLogTarget(null) : null} v-slots={{
        default: () => [<DialogContent className="max-h-[90vh] overflow-y-auto sidebar-scroll sm:max-w-[800px]" onOpenAutoFocus={e => e.preventDefault()} onCloseAutoFocus={e => {
          e.preventDefault();
          requestAnimationFrame(() => (document.activeElement as HTMLElement)?.blur());
        }} v-slots={{
          default: () => [<DialogHeader v-slots={{
            default: () => [<DialogTitle v-slots={{
              default: () => ["\u5206\u5757\u8BE6\u60C5"]
            }} />, <DialogDescription v-slots={{
              default: () => ["\u6587\u6863 [", logTarget.value?.docName, "] \u7684\u5206\u5757\u6267\u884C\u65E5\u5FD7"]
            }} />]
          }} />, logLoading.value ? <div class="py-8 text-center text-muted-foreground">加载中...</div> : logData.value && logData.value.records.length > 0 ? <div class="space-y-4">
              {logData.value.records.slice(0, 1).map(log => {
              const isPipelineLog = log.processMode?.toLowerCase() === "pipeline";
              const chunkLabel = isPipelineLog ? "数据通道耗时" : "分块耗时";
              return <div key={log.id} class="space-y-4">
                  {/* 状态 + 基本信息 */}
                  <div class="flex items-center justify-between">
                    <div class="flex items-center gap-3">
                      <span class={cn("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium", log.status === "success" ? "bg-emerald-50 text-emerald-700" : log.status === "failed" ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-700")}>
                        {formatLogStatus(log.status)}
                      </span>
                      <span class="text-sm text-muted-foreground">
                        {log.processMode === "pipeline" ? "数据通道" : "直接分块"}
                        {log.processMode === "chunk" && parseProfileLabelOf(specSchema.value, log.parseProfile) ? ` · ${parseProfileLabelOf(specSchema.value, log.parseProfile)}` : ""}
                        {log.processMode === "pipeline" && (log.pipelineName || log.pipelineId) ? ` · ${log.pipelineName || log.pipelineId}` : ""}
                      </span>
                    </div>
                    <span class="text-2xl font-semibold tabular-nums">{log.chunkCount ?? 0} <span class="text-sm font-normal text-muted-foreground">块</span></span>
                  </div>

                  {/* 耗时指标卡片 */}
                  <div class={cn("grid gap-3", isPipelineLog ? "grid-cols-2 md:grid-cols-3" : "grid-cols-2 md:grid-cols-3 lg:grid-cols-4")}>
                    {!isPipelineLog && <div class="rounded-lg border bg-slate-50/50 p-3">
                        <div class="text-xs text-muted-foreground mb-1">文本提取</div>
                        <div class="text-lg font-semibold tabular-nums">{formatDuration(log.extractDuration)}</div>
                      </div>}
                    <div class="rounded-lg border bg-slate-50/50 p-3">
                      <div class="text-xs text-muted-foreground mb-1">{chunkLabel}</div>
                      <div class="text-lg font-semibold tabular-nums">{formatDuration(log.chunkDuration)}</div>
                    </div>
                    {!isPipelineLog && <div class="rounded-lg border bg-slate-50/50 p-3">
                        <div class="text-xs text-muted-foreground mb-1">向量化</div>
                        <div class="text-lg font-semibold tabular-nums">{formatDuration(log.embedDuration)}</div>
                      </div>}
                    <div class="rounded-lg border bg-slate-50/50 p-3">
                      <div class="text-xs text-muted-foreground mb-1">持久化</div>
                      <div class="text-lg font-semibold tabular-nums">{formatDuration(log.persistDuration)}</div>
                    </div>
                    <div class="rounded-lg border bg-slate-50/50 p-3">
                      <div class="text-xs text-muted-foreground mb-1">其他</div>
                      <div class="text-lg font-semibold tabular-nums">{formatDuration(log.otherDuration)}</div>
                    </div>
                    <div class="rounded-lg border bg-blue-50 p-3">
                      <div class="text-xs text-blue-600 mb-1">总耗时</div>
                      <div class="text-lg font-bold tabular-nums text-blue-600">{formatDuration(log.totalDuration)}</div>
                    </div>
                  </div>

                  {/* 执行时间 */}
                  <div class="flex items-center gap-2 text-sm text-slate-500">
                    <span>执行时间</span>
                    <span class="tabular-nums text-slate-700">{formatFullDateTime(log.startTime)}</span>
                    <span>~</span>
                    <span class="tabular-nums text-slate-700">{log.endTime ? formatFullDateTime(log.endTime) : "进行中"}</span>
                  </div>

                  {/* 错误信息 */}
                  {log.errorMessage && <div class="rounded-lg bg-red-50 p-3 text-sm text-red-600">
                      <div class="font-medium mb-1">错误信息</div>
                      <div class="text-xs">{log.errorMessage}</div>
                    </div>}
                </div>;
            })}

            </div> : <div class="py-8 text-center text-muted-foreground">暂无分块日志</div>, <DialogFooter v-slots={{
            default: () => [<Button variant="outline" onClick={() => setLogTarget(null)} v-slots={{
              default: () => ["\u5173\u95ED"]
            }} />]
          }} />]
        }} />]
      }} />
      {selectedIds.value.size > 0 && <div class="fixed inset-x-0 bottom-6 z-50 flex justify-center">
          <div class="animate-fade-up rounded-2xl bg-slate-900 px-5 py-3 text-sm text-white shadow-[0_10px_40px_rgba(0,0,0,0.15)]">
            <div class="flex items-center gap-3">
              <Check class="h-4 w-4 text-emerald-400" />
              <span class="tabular-nums font-medium">
                已选 {selectedIds.value.size} 项
              </span>
              <div class="mx-1 h-5 w-px bg-white/20" />
              <button type="button" onClick={handleBatchChunk} disabled={batchOperating.value} class="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-white/80 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-50">
                <PlayCircle class="h-4 w-4" />
                批量分块
              </button>
              <button type="button" onClick={() => setBatchDeleteOpen(true)} disabled={batchOperating.value} class="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-red-400 transition-colors hover:bg-white/10 hover:text-red-300 disabled:opacity-50">
                <Trash2 class="h-4 w-4" />
                删除
              </button>
              <div class="mx-1 h-5 w-px bg-white/20" />
              <button type="button" onClick={() => setSelectedIds(new Set())} class="rounded-lg p-1.5 text-white/50 transition-colors hover:bg-white/10 hover:text-white/80">
                <X class="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>}
    </div>;
  };
}, {
  name: "KnowledgeDocumentsPage",
  inheritAttrs: false,
  props: []
});
interface UploadDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (payload: KnowledgeDocumentUploadPayload) => Promise<void>;
}
const uploadSchema = z.object({
  sourceType: z.enum(["file", "url"]),
  sourceLocation: z.string().optional(),
  scheduleEnabled: z.boolean(),
  scheduleCron: z.string().optional(),
  processMode: z.enum(["chunk", "pipeline"]),
  parseProfile: z.string().optional(),
  pipelineId: z.string().optional(),
  // 用户可控的全部自由度：块预算，字段与后端 schema 的 budgetFields 一一对应
  maxChars: z.string().optional(),
  overlapChars: z.string().optional(),
  rowsPerChunk: z.string().optional(),
  toleranceFactor: z.string().optional()
}).superRefine((values, ctx) => {
  const isBlank = (value?: string) => !value || value.trim() === "";
  const requireNumber = (value: string | undefined, field: keyof typeof values, label: string) => {
    if (isBlank(value)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [field],
        message: `请输入${label}`
      });
      return;
    }
    if (Number.isNaN(Number(value))) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [field],
        message: `${label}必须是数字`
      });
    }
  };
  if (values.sourceType === "url" && isBlank(values.sourceLocation)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["sourceLocation"],
      message: "请输入来源地址"
    });
  }
  if (values.scheduleEnabled && isBlank(values.scheduleCron)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["scheduleCron"],
      message: "请输入定时频率"
    });
  }
  if (values.processMode === "chunk") {
    requireNumber(values.maxChars, "maxChars", "块大小");
    requireNumber(values.overlapChars, "overlapChars", "块重叠");
    requireNumber(values.toleranceFactor, "toleranceFactor", "结构容忍倍数");
    // 重叠必须小于块大小，否则切分无法推进；非正数不是预算（整篇不分块走开关，不进表单），不参与该校验
    const maxChars = Number(values.maxChars);
    const overlap = Number(values.overlapChars);
    if (Number.isFinite(maxChars) && Number.isFinite(overlap) && maxChars > 0 && overlap >= maxChars) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["overlapChars"],
        message: "块重叠必须小于块大小"
      });
    }
  } else if (values.processMode === "pipeline") {
    if (isBlank(values.pipelineId)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["pipelineId"],
        message: "请选择数据通道"
      });
    }
  }
});
type UploadFormValues = z.infer<typeof uploadSchema>;

/**
 * 预算字段名：与后端 schema 的 key 一一对应
 */
type BudgetFieldName = "maxChars" | "overlapChars" | "rowsPerChunk" | "toleranceFactor";
const UploadDialog = defineComponent((componentProps: UploadDialogProps, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  const file = shallowRef<File | null>(null),
    setFile = refSetter(file);
  const isDragging = shallowRef(false),
    setIsDragging = refSetter(isDragging);
  const fileInputRef = shallowRef<HTMLInputElement | null>(null);
  const saving = shallowRef(false),
    setSaving = refSetter(saving);
  const specSchema = shallowRef<IngestionSpecSchema | null>(null),
    setSpecSchema = refSetter(specSchema);
  const noChunk = shallowRef(false),
    setNoChunk = refSetter(noChunk);
  const showAdvanced = shallowRef(false),
    setShowAdvanced = refSetter(showAdvanced);
  const pipelines = shallowRef<IngestionPipeline[]>([]),
    setPipelines = refSetter(pipelines);
  const loadingPipelines = shallowRef(false),
    setLoadingPipelines = refSetter(loadingPipelines);
  const maxFileSize = shallowRef<number>(50 * 1024 * 1024),
    setMaxFileSize = refSetter(maxFileSize);
  const form = useForm<UploadFormValues>({
    resolver: zodResolver(uploadSchema),
    defaultValues: {
      sourceType: "file",
      sourceLocation: "",
      scheduleEnabled: false,
      scheduleCron: "",
      processMode: "chunk",
      parseProfile: "fast",
      pipelineId: "",
      ...FALLBACK_BUDGET
    }
  });
  const sourceType = computed(() => form.watch("sourceType"));
  const processMode = computed(() => form.watch("processMode"));
  const parseProfile = computed(() => form.watch("parseProfile"));
  const scheduleEnabled = computed(() => form.watch("scheduleEnabled"));
  const sourceLocation = computed(() => form.watch("sourceLocation"));
  const isUrlSource = computed(() => sourceType.value === "url");
  const isChunkMode = computed(() => processMode.value === "chunk");
  const isPipelineMode = computed(() => processMode.value === "pipeline");

  // 格式判定的唯一依据：本地文件取文件名后缀，远程来源取链接路径后缀
  const fileExt = computed(() => isUrlSource.value ? extOfUrl(sourceLocation.value) : extOf(file.value?.name));
  // 表格类：配置面板切到表格专属项
  const isTableType = computed(() => isTableExt(fileExt.value));
  // 档位选项：只对两档确实命中不同解析器的格式展示
  const showParseProfile = computed(() => hasParseProfileChoice(specSchema.value, fileExt.value));

  // 预算字段：表格类才需要"每块行数"
  const budgetFields = computed(() => (specSchema.value?.budgetFields ?? []).filter(field => field.key !== "rowsPerChunk" || isTableType.value));
  const loadPipelines = async () => {
    setLoadingPipelines(true);
    try {
      const result = await getIngestionPipelines(1, 100);
      setPipelines(result.records || []);
    } catch (error) {
      console.error("加载Pipeline失败", error);
      toast.error("加载Pipeline失败");
    } finally {
      setLoadingPipelines(false);
    }
  };
  // 开关只切自己：哨兵不进表单状态，开启期间预算输入框是禁用的，
  // 于是也不需要"存一份原值再还原"那套腾挪
  const handleNoChunkToggle = () => setNoChunk(prev => !prev);
  const handleSubmit = async (values: UploadFormValues) => {
    if (values.sourceType === "file" && !file.value) {
      toast.error("请选择文件");
      return;
    }
    if (values.sourceType === "file" && file.value && file.value.size > maxFileSize.value) {
      const sizeMB = Math.floor(maxFileSize.value / 1024 / 1024);
      toast.error(`上传文件大小超过限制，最大允许 ${sizeMB}MB`);
      return;
    }
    const budgetValues: Record<string, string> = {};
    for (const field of specSchema.value?.budgetFields ?? []) {
      budgetValues[field.key] = values[field.key as BudgetFieldName] ?? "";
    }
    const ingestionSpec = values.processMode === "chunk" ? buildIngestionSpec(showParseProfile.value ? values.parseProfile || "fast" : "fast", budgetValues, specSchema.value, noChunk.value) : undefined;
    setSaving(true);
    try {
      const payload: KnowledgeDocumentUploadPayload = {
        sourceType: values.sourceType,
        file: values.sourceType === "file" ? file.value : null,
        sourceLocation: values.sourceType === "url" ? values.sourceLocation?.trim() ?? null : null,
        scheduleEnabled: values.sourceType === "url" ? values.scheduleEnabled : false,
        scheduleCron: values.sourceType === "url" && values.scheduleEnabled ? values.scheduleCron?.trim() ?? null : null,
        processMode: values.processMode,
        ingestionSpec: ingestionSpec ?? null,
        pipelineId: values.processMode === "pipeline" ? values.pipelineId : null
      };
      await componentProps.onSubmit(payload);
    } catch (error) {
      toast.error(getErrorMessage(error, "上传失败"));
      console.error(error);
    } finally {
      setSaving(false);
    }
  };
  watchEffectWithCleanup(() => {
    if (componentProps.open) {
      setFile(null);
      form.reset({
        sourceType: "file",
        sourceLocation: "",
        scheduleEnabled: false,
        scheduleCron: "",
        processMode: "chunk",
        parseProfile: "fast",
        pipelineId: "",
        ...FALLBACK_BUDGET
      });
      setNoChunk(false);
      setShowAdvanced(false);
      loadPipelines();
      getIngestionSpecSchema().then(setSpecSchema).catch(() => {});
      getSystemSettings().then(settings => setMaxFileSize(settings.upload.maxFileSize)).catch(() => {});
    }
  }, () => [componentProps.open, form]);
  watchEffectWithCleanup(() => {
    if (isUrlSource.value) {
      setFile(null);
    }
  }, () => [isUrlSource.value]);

  // schema 到达后用后端下发的默认值填充表单，默认值只有后端那一份
  watchEffectWithCleanup(() => {
    if (!specSchema.value) return;
    for (const field of specSchema.value.budgetFields) {
      form.setValue(field.key as BudgetFieldName, String(field.defaultValue));
    }
  }, () => [specSchema.value, form]);
  return () => {
    return <Dialog open={componentProps.open} onUpdate:open={componentProps.onOpenChange} v-slots={{
      default: () => [<DialogContent className="max-h-[90vh] overflow-y-auto sidebar-scroll sm:max-w-[620px]" onOpenAutoFocus={e => e.preventDefault()} onCloseAutoFocus={e => {
        e.preventDefault();
        requestAnimationFrame(() => (document.activeElement as HTMLElement)?.blur());
      }} v-slots={{
        default: () => [<DialogHeader v-slots={{
          default: () => [<DialogTitle v-slots={{
            default: () => ["\u4E0A\u4F20\u6587\u6863"]
          }} />, <DialogDescription v-slots={{
            default: () => ["\u652F\u6301\u672C\u5730\u6587\u4EF6\u6216\u8FDC\u7A0BURL\uFF0C\u5E76\u914D\u7F6E\u5206\u5757\u7B56\u7565"]
          }} />]
        }} />, <Form {...form} v-slots={{
          default: () => [<form class="space-y-4" novalidate onSubmit={form.handleSubmit(handleSubmit)}>
            <FormField control={form.control} name="sourceType" render={({
              field
            }) => <FormItem v-slots={{
              default: () => [<FormLabel v-slots={{
                default: () => ["\u6765\u6E90\u7C7B\u578B"]
              }} />, <Select modelValue={field.value} onUpdate:modelValue={field.onChange} v-slots={{
                default: () => [<FormControl v-slots={{
                  default: () => [<SelectTrigger v-slots={{
                    default: () => [<SelectValue placeholder="选择来源类型" />]
                  }} />]
                }} />, <SelectContent v-slots={{
                  default: () => [SOURCE_OPTIONS.map(option => <SelectItem key={option.value} value={option.value} v-slots={{
                    default: () => [option.label]
                  }} />)]
                }} />]
              }} />, <FormMessage />]
            }} />} />

            {isUrlSource.value ? <FormField control={form.control} name="sourceLocation" render={({
              field
            }) => <FormItem v-slots={{
              default: () => [<FormLabel v-slots={{
                default: () => ["\u6765\u6E90\u5730\u5740"]
              }} />, <FormControl v-slots={{
                default: () => [<Input placeholder="https://raw.githubusercontent.com/bytedance/deer-flow/main/docs/API.md" {...field} />]
              }} />, <FormDescription v-slots={{
                default: () => ["\u586B\u5199\u8FDC\u7A0B\u6587\u6863 URL"]
              }} />, <FormMessage />]
            }} />} /> : <FormItem v-slots={{
              default: () => [<FormLabel v-slots={{
                default: () => ["\u672C\u5730\u6587\u4EF6"]
              }} />, <FormControl v-slots={{
                default: () => [<div class={cn("flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed p-6 cursor-pointer transition-colors select-none", isDragging.value ? "border-primary bg-primary/5" : "border-muted-foreground/25 hover:border-primary/50 hover:bg-muted/50", file.value && !isDragging.value && "border-primary/40 bg-muted/30")} onClick={() => fileInputRef.value?.click()} onDragover={e => {
                  e.preventDefault();
                  setIsDragging(true);
                }} onDragleave={e => {
                  if (!(e.currentTarget as HTMLElement).contains(e.relatedTarget as Node)) setIsDragging(false);
                }} onDrop={e => {
                  e.preventDefault();
                  setIsDragging(false);
                  const dropped = e.dataTransfer?.files[0];
                  if (dropped) setFile(dropped);
                }}>
                    <input ref={fileInputRef} type="file" class="hidden" accept=".pdf,.md,.markdown,.doc,.docx,.txt,.xlsx,.xls,.csv,.png,.jpg,.jpeg,.svg" onChange={e => setFile((e.target as HTMLInputElement).files?.[0] || null)} />
                    {file.value ? <>
                        <FileUp class="h-7 w-7 text-primary" />
                        <div class="text-sm font-medium text-center break-all px-2">{file.value.name}</div>
                        <div class="text-xs text-muted-foreground">{formatSize(file.value.size)}</div>
                        <Button type="button" variant="ghost" size="sm" className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground" onClick={e => {
                      e.stopPropagation();
                      setFile(null);
                      if (fileInputRef.value) fileInputRef.value.value = "";
                    }} v-slots={{
                      default: () => [<X class="h-3 w-3 mr-1" />, "\u91CD\u65B0\u9009\u62E9"]
                    }} />
                      </> : <>
                        <FileUp class="h-7 w-7 text-muted-foreground" />
                        <div class="text-sm font-medium">拖拽文件到此处，或点击选择</div>
                        <div class="text-xs text-muted-foreground">支持 PDF、Markdown、Word、Excel、TXT、图片(PNG/JPG)等格式</div>
                      </>}
                  </div>]
              }} />]
            }} />}

            {isUrlSource.value ? <div class="space-y-3 rounded-lg border p-3">
                <FormField control={form.control} name="scheduleEnabled" render={({
                field
              }) => <FormItem className="flex items-center justify-between" v-slots={{
                default: () => [<div>
                        <FormLabel v-slots={{
                    default: () => ["\u5F00\u542F\u5B9A\u65F6\u62C9\u53D6"]
                  }} />
                        <FormDescription v-slots={{
                    default: () => ["\u5F00\u542F\u540E\u6309\u9891\u7387\u81EA\u52A8\u66F4\u65B0\u6587\u6863"]
                  }} />
                      </div>, <FormControl v-slots={{
                  default: () => [<Checkbox modelValue={field.value} onUpdate:modelValue={value => field.onChange(Boolean(value))} />]
                }} />]
              }} />} />
                {scheduleEnabled.value ? <FormField control={form.control} name="scheduleCron" render={({
                field
              }) => <FormItem v-slots={{
                default: () => [<FormLabel v-slots={{
                  default: () => ["\u62C9\u53D6\u9891\u7387"]
                }} />, <FormControl v-slots={{
                  default: () => [<Input placeholder="例如：0 0 0 * * ?" {...field} />]
                }} />, <FormDescription v-slots={{
                  default: () => ["\u652F\u6301 cron \u8868\u8FBE\u5F0F\uFF0C\u4F8B\u5982\u6BCF\u5929\u51CC\u6668"]
                }} />, <FormMessage />]
              }} />} /> : null}
              </div> : null}

            <div class="space-y-3 rounded-lg border p-3">
              <FormField control={form.control} name="processMode" render={({
                field
              }) => <FormItem v-slots={{
                default: () => [<FormLabel v-slots={{
                  default: () => ["\u5904\u7406\u6A21\u5F0F"]
                }} />, <Select modelValue={field.value} onUpdate:modelValue={field.onChange} v-slots={{
                  default: () => [<FormControl v-slots={{
                    default: () => [<SelectTrigger v-slots={{
                      default: () => [<SelectValue placeholder="选择处理模式" />]
                    }} />]
                  }} />, <SelectContent v-slots={{
                    default: () => [PROCESS_MODE_OPTIONS.map(option => <SelectItem key={option.value} value={option.value} v-slots={{
                      default: () => [option.label]
                    }} />)]
                  }} />]
                }} />, <FormMessage />]
              }} />} />

              {isPipelineMode.value ? <FormField control={form.control} name="pipelineId" render={({
                field
              }) => <FormItem v-slots={{
                default: () => [<FormLabel className="text-xs text-muted-foreground font-normal" v-slots={{
                  default: () => ["\u9009\u62E9\u901A\u9053"]
                }} />, <Select modelValue={field.value} onUpdate:modelValue={field.onChange} disabled={loadingPipelines.value} v-slots={{
                  default: () => [<FormControl v-slots={{
                    default: () => [<SelectTrigger v-slots={{
                      default: () => [<SelectValue placeholder={loadingPipelines.value ? "加载中..." : "请选择"} />]
                    }} />]
                  }} />, <SelectContent v-slots={{
                    default: () => [pipelines.value.length > 0 ? pipelines.value.map(pipeline => <SelectItem key={pipeline.id} value={pipeline.id} v-slots={{
                      default: () => [pipeline.name]
                    }} />) : <div class="py-6 text-center text-sm text-muted-foreground">
                              暂无数据通道
                            </div>]
                  }} />]
                }} />, <FormDescription v-slots={{
                  default: () => ["\u901A\u8FC7ETL\u5904\u7406\u63D0\u5347\u6587\u4EF6\u6570\u636E\u8D28\u91CF\uFF0C\u589E\u5F3A\u5411\u91CF\u641C\u7D22\u6548\u679C"]
                }} />, <FormMessage />]
              }} />} /> : null}

              {isChunkMode.value ? <div class="space-y-3">
                  <p class="text-xs text-muted-foreground leading-relaxed">
                    切法由文档结构决定：标题、表格、代码、列表各按自身边界切分，每块自动带上所属章节
                  </p>
                  {showParseProfile.value ? <FormField control={form.control} name="parseProfile" render={({
                  field
                }) => <FormItem v-slots={{
                  default: () => [<FormLabel className="text-xs text-muted-foreground font-normal" v-slots={{
                    default: () => [specSchema.value?.parseProfileLabel]
                  }} />, <Select modelValue={field.value} onUpdate:modelValue={field.onChange} v-slots={{
                    default: () => [<FormControl v-slots={{
                      default: () => [<SelectTrigger v-slots={{
                        default: () => [<SelectValue />]
                      }} />]
                    }} />, <SelectContent v-slots={{
                      default: () => [(specSchema.value?.parseProfiles ?? []).map(option => <SelectItem key={option.value} value={option.value} v-slots={{
                        default: () => [option.label]
                      }} />)]
                    }} />]
                  }} />, <FormDescription v-slots={{
                    default: () => [specSchema.value?.parseProfiles.find(o => o.value === parseProfile.value)?.hint ?? ""]
                  }} />, <FormMessage />]
                }} />} /> : null}
                  <div class="flex items-center gap-3">
                    <button type="button" role="switch" aria-checked={noChunk.value} onClick={handleNoChunkToggle} class={cn("relative inline-flex h-5 w-9 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-background", noChunk.value ? "bg-blue-600" : "bg-slate-200")}>
                      <span class={cn("inline-block h-4 w-4 transform rounded-full bg-background shadow transition-transform", noChunk.value ? "translate-x-4" : "translate-x-1")} />
                    </button>
                    <div>
                      <div class="text-xs font-medium">整篇不分块</div>
                      <div class="text-xs text-muted-foreground">开启后整个文档作为一个块入库</div>
                    </div>
                  </div>
                  <div>
                    <AdvancedToggle open={showAdvanced.value} onToggle={() => setShowAdvanced(v => !v)} />
                    {showAdvanced.value ? <div class={cn("mt-3 grid gap-4", budgetGridCols(budgetFields.value.length))}>
                        {budgetFields.value.map(budgetField => <FormField key={budgetField.key} control={form.control} name={budgetField.key as BudgetFieldName} render={({
                      field
                    }) => <FormItem v-slots={{
                      default: () => [<BudgetLabelRow field={budgetField} v-slots={{
                        default: () => [<FormLabel className="text-xs text-muted-foreground font-normal" v-slots={{
                          default: () => [budgetField.label]
                        }} />]
                      }} />, <FormControl v-slots={{
                        default: () => [<Input type="number" min={budgetField.min} max={budgetField.max} {...field} disabled={noChunk.value} />]
                      }} />, <FormDescription className="text-xs" v-slots={{
                        default: () => [budgetField.hint]
                      }} />, <FormMessage />]
                    }} />} />)}
                      </div> : null}
                  </div>
                </div> : null}
            </div>

            <DialogFooter v-slots={{
              default: () => [<Button variant="outline" onClick={() => componentProps.onOpenChange(false)} disabled={saving.value} v-slots={{
                default: () => ["\u53D6\u6D88"]
              }} />, <Button type="submit" disabled={saving.value} v-slots={{
                default: () => [saving.value ? "上传中..." : "上传"]
              }} />]
            }} />
          </form>]
        }} />]
      }} />]
    }} />;
  };
}, {
  name: "UploadDialog",
  inheritAttrs: false,
  props: ["open", "onOpenChange", "onSubmit"]
});
