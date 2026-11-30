import { refSetter, mountEffect, watchEffectWithCleanup } from "@/composables/component";
import { defineComponent, computed, shallowRef } from "vue";
import { useSearchParams } from "@/router/navigation";
import { ClipboardList, FileUp, FolderKanban, Pencil, Plus, RefreshCw, Trash2 } from "lucide-vue-next";
import { toast } from "vue-sonner";
import { zodResolver } from "@/composables/useForm";
import { useForm } from "@/composables/useForm";
import * as z from "zod";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import type { IngestionPipeline, IngestionPipelineNode, IngestionPipelinePayload, IngestionTask, IngestionTaskCreatePayload, IngestionTaskNode, PageResult } from "@/services/ingestionService";
import { createIngestionPipeline, createIngestionTask, deleteIngestionPipeline, getIngestionPipeline, getIngestionPipelines, getIngestionTask, getIngestionTaskNodes, getIngestionTasks, updateIngestionPipeline, uploadIngestionTask } from "@/services/ingestionService";
import { getSystemSettings } from "@/services/settingsService";
import { getErrorMessage } from "@/utils/error";
import { RelativeTime } from "@/components/RelativeTime";
const PIPELINE_PAGE_SIZE = 10;
const TASK_PAGE_SIZE = 10;
const STATUS_OPTIONS = [{
  value: "pending",
  label: "pending"
}, {
  value: "running",
  label: "running"
}, {
  value: "completed",
  label: "completed"
}, {
  value: "failed",
  label: "failed"
}];
const SOURCE_OPTIONS = [{
  value: "file",
  label: "Local File"
}, {
  value: "url",
  label: "Remote URL"
}, {
  value: "feishu",
  label: "Feishu"
}];
const NODE_TYPE_OPTIONS = [{
  value: "fetcher",
  label: "fetcher"
}, {
  value: "parser",
  label: "parser"
}, {
  value: "enhancer",
  label: "enhancer"
}, {
  value: "chunker",
  label: "chunker"
}, {
  value: "enricher",
  label: "enricher"
}, {
  value: "indexer",
  label: "indexer"
}];
const CHUNK_STRATEGY_OPTIONS = [{
  value: "fixed_size",
  label: "fixed_size"
}, {
  value: "structure_aware",
  label: "structure_aware"
}];
const ENHANCER_TASK_OPTIONS = [{
  value: "context_enhance",
  label: "context_enhance"
}, {
  value: "keywords",
  label: "keywords"
}, {
  value: "questions",
  label: "questions"
}, {
  value: "metadata",
  label: "metadata"
}];
const ENRICHER_TASK_OPTIONS = [{
  value: "keywords",
  label: "keywords"
}, {
  value: "summary",
  label: "summary"
}, {
  value: "metadata",
  label: "metadata"
}];
const formatDate = (value?: string | null) => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("zh-CN");
};
const stringifyJson = (value: unknown) => {
  if (!value) return "-";
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
};
const truncateJson = (value: unknown, max = 120) => {
  const raw = stringifyJson(value);
  if (raw.length <= max) return raw;
  return `${raw.slice(0, max)}...`;
};
const statusBadgeVariant = (status?: string | null) => {
  if (!status) return "outline";
  const normalized = status.toLowerCase();
  if (normalized === "completed") return "default";
  if (normalized === "failed") return "destructive";
  if (normalized === "running") return "secondary";
  return "outline";
};
const nodeStatusVariant = (status?: string | null) => {
  if (!status) return "outline";
  const normalized = status.toLowerCase();
  if (normalized === "success") return "default";
  if (normalized === "failed") return "destructive";
  return "secondary";
};
const pipelineSchema = z.object({
  name: z.string().min(1, "请输入流水线名称").max(60, "名称不能超过60个字符"),
  description: z.string().optional(),
  nodesJson: z.string().optional()
});
type PipelineFormValues = z.infer<typeof pipelineSchema>;
type PipelineNodeType = "fetcher" | "parser" | "enhancer" | "chunker" | "enricher" | "indexer";
interface EnhancerTaskForm {
  id: string;
  type: string;
  systemPrompt: string;
  userPromptTemplate: string;
}
interface PipelineNodeForm {
  id: string;
  nodeId: string;
  nodeType: PipelineNodeType;
  nextNodeId: string;
  condition: string;
  chunker: {
    strategy: string;
    chunkSize: string;
    overlapSize: string;
    separator: string;
  };
  enhancer: {
    modelId: string;
    tasks: EnhancerTaskForm[];
  };
  enricher: {
    modelId: string;
    attachDocumentMetadata: boolean;
    tasks: EnhancerTaskForm[];
  };
  parser: {
    rulesJson: string;
  };
  indexer: {
    embeddingModel: string;
    metadataFields: string;
  };
}
const taskSchema = z.object({
  pipelineId: z.string().min(1, "请选择流水线"),
  sourceType: z.string().min(1, "请选择来源类型"),
  location: z.string().optional(),
  fileName: z.string().optional(),
  credentialsJson: z.string().optional(),
  metadataJson: z.string().optional()
}).superRefine((values, ctx) => {
  if (values.sourceType !== "file" && !values.location?.trim()) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["location"],
      message: "请输入来源地址"
    });
  }
});
type TaskFormValues = z.infer<typeof taskSchema>;
export const IngestionPage = defineComponent((componentProps: any, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = computed(() => searchParams.get("tab"));
  const activeTab = shallowRef<"pipelines" | "tasks">((() => tabParam.value === "tasks" ? "tasks" : "pipelines")()),
    setActiveTab = refSetter(activeTab);
  const pipelinePage = shallowRef<PageResult<IngestionPipeline> | null>(null),
    setPipelinePage = refSetter(pipelinePage);
  const pipelineKeyword = shallowRef(""),
    setPipelineKeyword = refSetter(pipelineKeyword);
  const pipelineSearch = shallowRef(""),
    setPipelineSearch = refSetter(pipelineSearch);
  const pipelinePageNo = shallowRef(1),
    setPipelinePageNo = refSetter(pipelinePageNo);
  const pipelineLoading = shallowRef(false),
    setPipelineLoading = refSetter(pipelineLoading);
  const pipelineDialog = shallowRef<{
      open: boolean;
      mode: "create" | "edit";
      pipeline: IngestionPipeline | null;
    }>({
      open: false,
      mode: "create",
      pipeline: null
    }),
    setPipelineDialog = refSetter(pipelineDialog);
  const pipelineNodesDialog = shallowRef<{
      open: boolean;
      pipeline: IngestionPipeline | null;
    }>({
      open: false,
      pipeline: null
    }),
    setPipelineNodesDialog = refSetter(pipelineNodesDialog);
  const pipelineDeleteTarget = shallowRef<IngestionPipeline | null>(null),
    setPipelineDeleteTarget = refSetter(pipelineDeleteTarget);
  const pipelineOptions = shallowRef<IngestionPipeline[]>([]),
    setPipelineOptions = refSetter(pipelineOptions);
  const taskPage = shallowRef<PageResult<IngestionTask> | null>(null),
    setTaskPage = refSetter(taskPage);
  const taskStatus = shallowRef<string | undefined>(undefined),
    setTaskStatus = refSetter(taskStatus);
  const taskPageNo = shallowRef(1),
    setTaskPageNo = refSetter(taskPageNo);
  const taskLoading = shallowRef(false),
    setTaskLoading = refSetter(taskLoading);
  const taskDialogOpen = shallowRef(false),
    setTaskDialogOpen = refSetter(taskDialogOpen);
  const uploadDialogOpen = shallowRef(false),
    setUploadDialogOpen = refSetter(uploadDialogOpen);
  const taskDetail = shallowRef<{
      open: boolean;
      taskId: string | null;
    }>({
      open: false,
      taskId: null
    }),
    setTaskDetail = refSetter(taskDetail);
  const pipelines = computed(() => pipelinePage.value?.records || []);
  const tasks = computed(() => taskPage.value?.records || []);
  const loadPipelines = async (pageNo = pipelinePageNo.value, keyword = pipelineKeyword.value) => {
    setPipelineLoading(true);
    try {
      const data = await getIngestionPipelines(pageNo, PIPELINE_PAGE_SIZE, keyword || undefined);
      setPipelinePage(data);
    } catch (error) {
      toast.error(getErrorMessage(error, "加载流水线失败"));
      console.error(error);
    } finally {
      setPipelineLoading(false);
    }
  };
  const loadPipelineOptions = async () => {
    try {
      const data = await getIngestionPipelines(1, 200);
      setPipelineOptions(data.records || []);
    } catch (error) {
      console.error(error);
    }
  };
  const loadTasks = async (pageNo = taskPageNo.value, status = taskStatus.value) => {
    setTaskLoading(true);
    try {
      const data = await getIngestionTasks(pageNo, TASK_PAGE_SIZE, status);
      setTaskPage(data);
    } catch (error) {
      toast.error(getErrorMessage(error, "加载任务失败"));
      console.error(error);
    } finally {
      setTaskLoading(false);
    }
  };
  const handleTabChange = (next: "pipelines" | "tasks") => {
    setActiveTab(next);
    setSearchParams({
      tab: next
    }, {
      replace: true
    });
  };
  const handlePipelineSearch = () => {
    setPipelinePageNo(1);
    setPipelineKeyword(pipelineSearch.value.trim());
  };
  const handlePipelineRefresh = () => {
    setPipelinePageNo(1);
    loadPipelines(1, pipelineKeyword.value);
    loadPipelineOptions();
  };
  const handleTaskRefresh = () => {
    setTaskPageNo(1);
    loadTasks(1, taskStatus.value);
    loadPipelineOptions();
  };
  const handlePipelineDelete = async () => {
    if (!pipelineDeleteTarget.value) return;
    try {
      await deleteIngestionPipeline(pipelineDeleteTarget.value.id);
      toast.success("删除成功");
      setPipelineDeleteTarget(null);
      await loadPipelines(1, pipelineKeyword.value);
      await loadPipelineOptions();
    } catch (error) {
      toast.error(getErrorMessage(error, "删除失败"));
      console.error(error);
    }
  };
  const openPipelineNodes = async (pipeline: IngestionPipeline) => {
    try {
      const detail = await getIngestionPipeline(pipeline.id);
      setPipelineNodesDialog({
        open: true,
        pipeline: detail
      });
    } catch (error) {
      toast.error(getErrorMessage(error, "获取流水线详情失败"));
      console.error(error);
    }
  };
  const taskStatusLabel = (status?: string | null) => status ? status.toLowerCase() : "unknown";
  watchEffectWithCleanup(() => {
    loadPipelines();
  }, () => [loadPipelines]);
  watchEffectWithCleanup(() => {
    loadTasks();
  }, () => [loadTasks]);
  mountEffect(() => {
    loadPipelineOptions();
  });
  watchEffectWithCleanup(() => {
    if (tabParam.value === "tasks" || tabParam.value === "pipelines") {
      setActiveTab(tabParam.value);
      return;
    }
    setSearchParams({
      tab: "pipelines"
    }, {
      replace: true
    });
  }, () => [tabParam.value, setSearchParams]);
  return () => {
    return <div class="admin-page">
      <div class="admin-page-header">
        <div>
          <h1 class="admin-page-title">数据通道</h1>
          <p class="admin-page-subtitle">管理通道流水线与任务执行情况</p>
        </div>
        <div class="admin-page-actions">
          <Button variant={activeTab.value === "pipelines" ? "default" : "outline"} size="sm" onClick={() => handleTabChange("pipelines")} v-slots={{
            default: () => [<FolderKanban class="mr-2 h-4 w-4" />, "\u6D41\u6C34\u7EBF"]
          }} />
          <Button variant={activeTab.value === "tasks" ? "default" : "outline"} size="sm" onClick={() => handleTabChange("tasks")} v-slots={{
            default: () => [<ClipboardList class="mr-2 h-4 w-4" />, "\u4EFB\u52A1"]
          }} />
        </div>
      </div>

      {activeTab.value === "pipelines" ? <Card v-slots={{
        default: () => [<CardHeader v-slots={{
          default: () => [<div class="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <CardTitle v-slots={{
                default: () => ["\u901A\u9053\u6D41\u6C34\u7EBF"]
              }} />
                <CardDescription v-slots={{
                default: () => ["\u914D\u7F6E\u8282\u70B9\u987A\u5E8F\u4E0E\u5904\u7406\u903B\u8F91"]
              }} />
              </div>
              <div class="flex flex-1 items-center justify-end gap-2">
                <Input value={pipelineSearch.value} onInput={event => setPipelineSearch((event.target as HTMLInputElement).value)} placeholder="搜索流水线名称" className="max-w-xs" />
                <Button variant="outline" onClick={handlePipelineSearch} v-slots={{
                default: () => ["\u641C\u7D22"]
              }} />
                <Button variant="outline" onClick={handlePipelineRefresh} v-slots={{
                default: () => [<RefreshCw class="mr-2 h-4 w-4" />, "\u5237\u65B0"]
              }} />
                <Button className="admin-primary-gradient" onClick={() => setPipelineDialog({
                open: true,
                mode: "create",
                pipeline: null
              })} v-slots={{
                default: () => [<Plus class="mr-2 h-4 w-4" />, "\u65B0\u5EFA\u6D41\u6C34\u7EBF"]
              }} />
              </div>
            </div>]
        }} />, <CardContent v-slots={{
          default: () => [pipelineLoading.value ? <div class="py-10 text-center text-muted-foreground">加载中...</div> : pipelines.value.length === 0 ? <div class="py-10 text-center text-muted-foreground">暂无流水线</div> : <Table className="min-w-[920px]" v-slots={{
            default: () => [<TableHeader v-slots={{
              default: () => [<TableRow v-slots={{
                default: () => [<TableHead className="w-[260px]" v-slots={{
                  default: () => ["\u540D\u79F0"]
                }} />, <TableHead v-slots={{
                  default: () => ["\u63CF\u8FF0"]
                }} />, <TableHead className="w-[90px]" v-slots={{
                  default: () => ["\u8282\u70B9\u6570"]
                }} />, <TableHead className="w-[120px]" v-slots={{
                  default: () => ["\u8D1F\u8D23\u4EBA"]
                }} />, <TableHead className="w-[170px]" v-slots={{
                  default: () => ["\u66F4\u65B0\u65F6\u95F4"]
                }} />, <TableHead className="w-[180px] text-left" v-slots={{
                  default: () => ["\u64CD\u4F5C"]
                }} />]
              }} />]
            }} />, <TableBody v-slots={{
              default: () => [pipelines.value.map(pipeline => <TableRow key={pipeline.id} v-slots={{
                default: () => [<TableCell className="font-medium" v-slots={{
                  default: () => [pipeline.name]
                }} />, <TableCell className="text-muted-foreground" v-slots={{
                  default: () => [pipeline.description || "-"]
                }} />, <TableCell v-slots={{
                  default: () => [pipeline.nodes?.length ?? 0]
                }} />, <TableCell v-slots={{
                  default: () => [pipeline.createdBy || "-"]
                }} />, <TableCell v-slots={{
                  default: () => [<RelativeTime value={pipeline.updateTime} />]
                }} />, <TableCell className="text-right" v-slots={{
                  default: () => [<div class="flex justify-end gap-2">
                          <Button size="sm" variant="outline" onClick={() => openPipelineNodes(pipeline)} v-slots={{
                      default: () => ["\u67E5\u770B\u8282\u70B9"]
                    }} />
                          <Button size="sm" variant="outline" onClick={() => setPipelineDialog({
                      open: true,
                      mode: "edit",
                      pipeline
                    })} v-slots={{
                      default: () => [<Pencil class="mr-0.1 h-4 w-4" />, "\u7F16\u8F91"]
                    }} />
                          <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive" onClick={() => setPipelineDeleteTarget(pipeline)} v-slots={{
                      default: () => [<Trash2 class="mr-0.1 h-4 w-4" />, "\u5220\u9664"]
                    }} />
                        </div>]
                }} />]
              }} />)]
            }} />]
          }} />, <Pagination current={pipelinePage.value?.current || 1} pages={pipelinePage.value?.pages || 1} total={pipelinePage.value?.total || 0} onPrev={() => setPipelinePageNo(prev => Math.max(1, prev - 1))} onNext={() => setPipelinePageNo(prev => Math.min(pipelinePage.value?.pages || 1, prev + 1))} />]
        }} />]
      }} /> : <Card v-slots={{
        default: () => [<CardHeader v-slots={{
          default: () => [<div class="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <CardTitle v-slots={{
                default: () => ["\u901A\u9053\u4EFB\u52A1"]
              }} />
                <CardDescription v-slots={{
                default: () => ["\u76D1\u63A7\u6267\u884C\u72B6\u6001\u4E0E\u8282\u70B9\u65E5\u5FD7"]
              }} />
              </div>
              <div class="flex flex-1 flex-wrap items-center justify-end gap-2">
                <Select modelValue={taskStatus.value || "all"} onUpdate:modelValue={value => {
                setTaskPageNo(1);
                setTaskStatus(value === "all" ? undefined : value);
              }} v-slots={{
                default: () => [<SelectTrigger className="w-[180px]" v-slots={{
                  default: () => [<SelectValue placeholder="任务状态" />]
                }} />, <SelectContent v-slots={{
                  default: () => [<SelectItem value="all" v-slots={{
                    default: () => ["\u5168\u90E8\u72B6\u6001"]
                  }} />, STATUS_OPTIONS.map(option => <SelectItem key={option.value} value={option.value} v-slots={{
                    default: () => [option.label]
                  }} />)]
                }} />]
              }} />
                <Button variant="outline" onClick={handleTaskRefresh} v-slots={{
                default: () => [<RefreshCw class="mr-2 h-4 w-4" />, "\u5237\u65B0"]
              }} />
                <Button variant="outline" onClick={() => setUploadDialogOpen(true)} v-slots={{
                default: () => [<FileUp class="mr-2 h-4 w-4" />, "\u4E0A\u4F20\u6587\u4EF6"]
              }} />
                <Button className="admin-primary-gradient" onClick={() => setTaskDialogOpen(true)} v-slots={{
                default: () => [<Plus class="mr-2 h-4 w-4" />, "\u65B0\u5EFA\u4EFB\u52A1"]
              }} />
              </div>
            </div>]
        }} />, <CardContent v-slots={{
          default: () => [taskLoading.value ? <div class="py-10 text-center text-muted-foreground">加载中...</div> : tasks.value.length === 0 ? <div class="py-10 text-center text-muted-foreground">暂无任务</div> : <Table className="min-w-[980px]" v-slots={{
            default: () => [<TableHeader v-slots={{
              default: () => [<TableRow v-slots={{
                default: () => [<TableHead className="w-[220px]" v-slots={{
                  default: () => ["\u4EFB\u52A1ID"]
                }} />, <TableHead v-slots={{
                  default: () => ["\u6765\u6E90"]
                }} />, <TableHead className="w-[120px]" v-slots={{
                  default: () => ["\u72B6\u6001"]
                }} />, <TableHead className="w-[120px]" v-slots={{
                  default: () => ["\u8D1F\u8D23\u4EBA"]
                }} />, <TableHead className="w-[90px]" v-slots={{
                  default: () => ["\u5206\u7247\u6570"]
                }} />, <TableHead className="w-[170px]" v-slots={{
                  default: () => ["\u521B\u5EFA\u65F6\u95F4"]
                }} />, <TableHead className="w-[140px] text-left" v-slots={{
                  default: () => ["\u64CD\u4F5C"]
                }} />]
              }} />]
            }} />, <TableBody v-slots={{
              default: () => [tasks.value.map(task => <TableRow key={task.id} v-slots={{
                default: () => [<TableCell className="font-mono text-xs" v-slots={{
                  default: () => [task.id]
                }} />, <TableCell v-slots={{
                  default: () => [<div class="text-sm">
                          <span class="font-medium">{task.sourceType || "-"}</span>
                          <span class="text-muted-foreground">
                            {" "}
                            {task.sourceFileName || task.sourceLocation || ""}
                          </span>
                        </div>]
                }} />, <TableCell v-slots={{
                  default: () => [<Badge variant={statusBadgeVariant(task.status)} v-slots={{
                    default: () => [taskStatusLabel(task.status)]
                  }} />]
                }} />, <TableCell v-slots={{
                  default: () => [task.createdBy || "-"]
                }} />, <TableCell v-slots={{
                  default: () => [task.chunkCount ?? "-"]
                }} />, <TableCell v-slots={{
                  default: () => [<RelativeTime value={task.createTime} />]
                }} />, <TableCell className="text-right" v-slots={{
                  default: () => [<Button size="sm" variant="outline" onClick={() => setTaskDetail({
                    open: true,
                    taskId: task.id
                  })} v-slots={{
                    default: () => ["\u67E5\u770B\u8BE6\u60C5"]
                  }} />]
                }} />]
              }} />)]
            }} />]
          }} />, <Pagination current={taskPage.value?.current || 1} pages={taskPage.value?.pages || 1} total={taskPage.value?.total || 0} onPrev={() => setTaskPageNo(prev => Math.max(1, prev - 1))} onNext={() => setTaskPageNo(prev => Math.min(taskPage.value?.pages || 1, prev + 1))} />]
        }} />]
      }} />}

      <PipelineDialog open={pipelineDialog.value.open} mode={pipelineDialog.value.mode} pipeline={pipelineDialog.value.pipeline} onOpenChange={open => setPipelineDialog(prev => ({
        ...prev,
        open
      }))} onSubmit={async (payload, mode) => {
        if (mode === "create") {
          await createIngestionPipeline(payload);
          toast.success("创建成功");
        } else if (pipelineDialog.value.pipeline) {
          await updateIngestionPipeline(pipelineDialog.value.pipeline.id, payload);
          toast.success("更新成功");
        }
        setPipelineDialog({
          open: false,
          mode: "create",
          pipeline: null
        });
        await loadPipelines(1, pipelineKeyword.value);
        await loadPipelineOptions();
      }} />

      <PipelineNodesDialog open={pipelineNodesDialog.value.open} pipeline={pipelineNodesDialog.value.pipeline} onOpenChange={open => setPipelineNodesDialog({
        open,
        pipeline: open ? pipelineNodesDialog.value.pipeline : null
      })} />

      <AlertDialog open={Boolean(pipelineDeleteTarget.value)} onUpdate:open={open => !open ? setPipelineDeleteTarget(null) : null} v-slots={{
        default: () => [<AlertDialogContent v-slots={{
          default: () => [<AlertDialogHeader v-slots={{
            default: () => [<AlertDialogTitle v-slots={{
              default: () => ["\u786E\u8BA4\u5220\u9664\u6D41\u6C34\u7EBF\uFF1F"]
            }} />, <AlertDialogDescription v-slots={{
              default: () => ["\u6D41\u6C34\u7EBF [", pipelineDeleteTarget.value?.name, "] \u5C06\u88AB\u6C38\u4E45\u5220\u9664\u3002"]
            }} />]
          }} />, <AlertDialogFooter v-slots={{
            default: () => [<AlertDialogCancel v-slots={{
              default: () => ["\u53D6\u6D88"]
            }} />, <AlertDialogAction onClick={handlePipelineDelete} className="bg-destructive text-destructive-foreground" v-slots={{
              default: () => ["\u5220\u9664"]
            }} />]
          }} />]
        }} />]
      }} />

      <TaskDialog open={taskDialogOpen.value} pipelineOptions={pipelineOptions.value} onOpenChange={setTaskDialogOpen} onSubmit={async payload => {
        const result = await createIngestionTask(payload);
        toast.success(`任务已创建：${result.taskId}`);
        setTaskDialogOpen(false);
        await loadTasks(1, taskStatus.value);
      }} onUpload={async (pipelineId, file) => {
        const result = await uploadIngestionTask(pipelineId, file);
        toast.success(`上传成功：${result.taskId}`);
        setTaskDialogOpen(false);
        await loadTasks(1, taskStatus.value);
      }} />

      <UploadDialog open={uploadDialogOpen.value} pipelineOptions={pipelineOptions.value} onOpenChange={setUploadDialogOpen} onSubmit={async (pipelineId, file) => {
        const result = await uploadIngestionTask(pipelineId, file);
        toast.success(`上传成功：${result.taskId}`);
        setUploadDialogOpen(false);
        await loadTasks(1, taskStatus.value);
      }} />

      <TaskDetailDialog open={taskDetail.value.open} taskId={taskDetail.value.taskId} onOpenChange={open => setTaskDetail({
        open,
        taskId: open ? taskDetail.value.taskId : null
      })} />
    </div>;
  };
}, {
  name: "IngestionPage",
  inheritAttrs: false,
  props: []
});
interface PaginationProps {
  current: number;
  pages: number;
  total: number;
  onPrev: () => void;
  onNext: () => void;
}
const Pagination = defineComponent((componentProps: PaginationProps, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  return () => {
    if (componentProps.total === 0) return null;
    return <div class="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm text-slate-500">
      <span>共 {componentProps.total} 条</span>
      <div class="flex items-center gap-2">
        <Button variant="outline" size="sm" onClick={componentProps.onPrev} disabled={componentProps.current <= 1} v-slots={{
          default: () => ["\u4E0A\u4E00\u9875"]
        }} />
        <span>
          {componentProps.current} / {componentProps.pages}
        </span>
        <Button variant="outline" size="sm" onClick={componentProps.onNext} disabled={componentProps.current >= componentProps.pages} v-slots={{
          default: () => ["\u4E0B\u4E00\u9875"]
        }} />
      </div>
    </div>;
  };
}, {
  name: "Pagination",
  inheritAttrs: false,
  props: ["current", "pages", "total", "onPrev", "onNext"]
});
interface PipelineDialogProps {
  open: boolean;
  mode: "create" | "edit";
  pipeline: IngestionPipeline | null;
  onOpenChange: (open: boolean) => void;
  onSubmit: (payload: IngestionPipelinePayload, mode: "create" | "edit") => Promise<void>;
}
const PipelineDialog = defineComponent((componentProps: PipelineDialogProps, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  const saving = shallowRef(false),
    setSaving = refSetter(saving);
  const nodeMode = shallowRef<"form" | "json">("form"),
    setNodeMode = refSetter(nodeMode);
  const nodes = shallowRef<PipelineNodeForm[]>([]),
    setNodes = refSetter(nodes);
  const defaultNodes = computed(() => componentProps.pipeline?.nodes?.length ? JSON.stringify(componentProps.pipeline.nodes, null, 2) : "");
  const form = computed(() => useForm<PipelineFormValues>({
    resolver: zodResolver(pipelineSchema),
    defaultValues: {
      name: componentProps.pipeline?.name || "",
      description: componentProps.pipeline?.description || "",
      nodesJson: defaultNodes.value
    }
  }));
  const createLocalId = () => `${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;
  const createTask = (type: string) => ({
    id: createLocalId(),
    type,
    systemPrompt: "",
    userPromptTemplate: ""
  });
  const createNode = (nodeType: PipelineNodeType = "fetcher"): PipelineNodeForm => ({
    id: createLocalId(),
    nodeId: "",
    nodeType,
    nextNodeId: "",
    condition: "",
    chunker: {
      strategy: "structure_aware",
      chunkSize: "",
      overlapSize: "",
      separator: ""
    },
    enhancer: {
      modelId: "",
      tasks: []
    },
    enricher: {
      modelId: "",
      attachDocumentMetadata: true,
      tasks: []
    },
    parser: {
      rulesJson: ""
    },
    indexer: {
      embeddingModel: "",
      metadataFields: ""
    }
  });
  const mapSettingsTasks = (tasks: unknown): EnhancerTaskForm[] => {
    if (!Array.isArray(tasks)) return [];
    return tasks.map(task => ({
      id: createLocalId(),
      type: String((task as {
        type?: string;
      }).type || ""),
      systemPrompt: String((task as {
        systemPrompt?: string;
      }).systemPrompt || ""),
      userPromptTemplate: String((task as {
        userPromptTemplate?: string;
      }).userPromptTemplate || "")
    }));
  };
  const buildNodeForm = (node: IngestionPipelineNode): PipelineNodeForm => {
    const settings = node.settings as Record<string, unknown> || {};
    const rawCondition = node.condition as unknown;
    const condition = rawCondition ? typeof rawCondition === "string" ? rawCondition : JSON.stringify(rawCondition, null, 2) : "";
    const tasks = mapSettingsTasks((settings as {
      tasks?: unknown;
    }).tasks);
    const nodeType = node.nodeType as PipelineNodeType || "fetcher";
    return {
      id: createLocalId(),
      nodeId: node.nodeId || "",
      nodeType,
      nextNodeId: node.nextNodeId || "",
      condition,
      chunker: {
        strategy: String((settings as {
          strategy?: string;
        }).strategy || "structure_aware"),
        chunkSize: settings.chunkSize != null ? String(settings.chunkSize) : "",
        overlapSize: settings.overlapSize != null ? String(settings.overlapSize) : "",
        separator: String((settings as {
          separator?: string;
        }).separator || "")
      },
      enhancer: {
        modelId: String((settings as {
          modelId?: string;
        }).modelId || ""),
        tasks: nodeType === "enhancer" ? tasks : []
      },
      enricher: {
        modelId: String((settings as {
          modelId?: string;
        }).modelId || ""),
        attachDocumentMetadata: (settings as {
          attachDocumentMetadata?: boolean;
        }).attachDocumentMetadata ?? true,
        tasks: nodeType === "enricher" ? tasks : []
      },
      parser: {
        rulesJson: Array.isArray((settings as {
          rules?: unknown;
        }).rules) ? JSON.stringify((settings as {
          rules?: unknown;
        }).rules, null, 2) : ""
      },
      indexer: {
        embeddingModel: String((settings as {
          embeddingModel?: string;
        }).embeddingModel || ""),
        metadataFields: Array.isArray((settings as {
          metadataFields?: string[];
        }).metadataFields) ? (settings as {
          metadataFields?: string[];
        }).metadataFields?.join(", ") || "" : ""
      }
    };
  };
  const buildNodesFromPipeline = (source?: IngestionPipelineNode[] | null) => {
    if (!source || source.length === 0) return [];
    return source.map(buildNodeForm);
  };
  const parseCondition = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
      return JSON.parse(trimmed);
    }
    return trimmed;
  };
  const parseParserRules = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    const parsed = JSON.parse(trimmed);
    if (Array.isArray(parsed)) {
      return {
        rules: parsed
      };
    }
    if (parsed && typeof parsed === "object" && Array.isArray((parsed as {
      rules?: unknown;
    }).rules)) {
      return {
        rules: (parsed as {
          rules?: unknown;
        }).rules
      };
    }
    throw new Error("解析规则必须是数组或包含 rules 字段的对象");
  };
  const buildSettings = (node: PipelineNodeForm) => {
    switch (node.nodeType) {
      case "chunker":
        {
          if (!node.chunker.strategy) {
            throw new Error("分块节点需要选择 strategy");
          }
          const chunkSize = node.chunker.chunkSize.trim();
          const overlapSize = node.chunker.overlapSize.trim();
          const chunkSizeValue = chunkSize ? Number(chunkSize) : undefined;
          const overlapSizeValue = overlapSize ? Number(overlapSize) : undefined;
          if (chunkSizeValue !== undefined && Number.isNaN(chunkSizeValue)) {
            throw new Error("chunkSize 必须是数字");
          }
          if (overlapSizeValue !== undefined && Number.isNaN(overlapSizeValue)) {
            throw new Error("overlapSize 必须是数字");
          }
          return {
            strategy: node.chunker.strategy,
            chunkSize: chunkSizeValue,
            overlapSize: overlapSizeValue,
            separator: node.chunker.separator.trim() || undefined
          };
        }
      case "enhancer":
        {
          const tasks = node.enhancer.tasks.filter(task => task.type).map(task => ({
            type: task.type,
            systemPrompt: task.systemPrompt.trim() || undefined,
            userPromptTemplate: task.userPromptTemplate.trim() || undefined
          }));
          const payload: Record<string, unknown> = {};
          if (node.enhancer.modelId.trim()) {
            payload.modelId = node.enhancer.modelId.trim();
          }
          if (tasks.length > 0) {
            payload.tasks = tasks;
          }
          return Object.keys(payload).length ? payload : undefined;
        }
      case "enricher":
        {
          const tasks = node.enricher.tasks.filter(task => task.type).map(task => ({
            type: task.type,
            systemPrompt: task.systemPrompt.trim() || undefined,
            userPromptTemplate: task.userPromptTemplate.trim() || undefined
          }));
          const payload: Record<string, unknown> = {
            attachDocumentMetadata: node.enricher.attachDocumentMetadata
          };
          if (node.enricher.modelId.trim()) {
            payload.modelId = node.enricher.modelId.trim();
          }
          if (tasks.length > 0) {
            payload.tasks = tasks;
          }
          return payload;
        }
      case "parser":
        {
          if (!node.parser.rulesJson.trim()) {
            return undefined;
          }
          return parseParserRules(node.parser.rulesJson);
        }
      case "indexer":
        {
          const fields = node.indexer.metadataFields.split(",").map(item => item.trim()).filter(Boolean);
          const payload: Record<string, unknown> = {};
          if (node.indexer.embeddingModel.trim()) {
            payload.embeddingModel = node.indexer.embeddingModel.trim();
          }
          if (fields.length > 0) {
            payload.metadataFields = fields;
          }
          return Object.keys(payload).length ? payload : undefined;
        }
      case "fetcher":
      default:
        return undefined;
    }
  };
  const buildNodesPayload = (sourceNodes: PipelineNodeForm[]) => {
    const result: IngestionPipelinePayload["nodes"] = [];
    for (const node of sourceNodes) {
      const nodeId = node.nodeId.trim();
      if (!nodeId) {
        return {
          ok: false as const,
          message: "节点ID不能为空"
        };
      }
      if (!node.nodeType) {
        return {
          ok: false as const,
          message: "节点类型不能为空"
        };
      }
      let settings: Record<string, unknown> | undefined;
      let condition: unknown;
      try {
        settings = buildSettings(node) as Record<string, unknown> | undefined;
        condition = parseCondition(node.condition);
      } catch (error) {
        return {
          ok: false as const,
          message: error instanceof Error ? error.message : "节点配置错误"
        };
      }
      result.push({
        nodeId,
        nodeType: node.nodeType,
        settings: settings ?? null,
        condition: condition ?? null,
        nextNodeId: node.nextNodeId.trim() || null
      });
    }
    return {
      ok: true as const,
      nodes: result
    };
  };
  const parseNodesJson = (raw: string | undefined) => {
    if (!raw || !raw.trim()) {
      return {
        ok: true as const,
        nodes: []
      };
    }
    try {
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        return {
          ok: false as const,
          message: "节点配置必须是JSON数组"
        };
      }
      const nodesForm = parsed.map(item => buildNodeForm(item as IngestionPipelineNode));
      return {
        ok: true as const,
        nodes: nodesForm
      };
    } catch (error) {
      return {
        ok: false as const,
        message: "节点配置JSON格式错误"
      };
    }
  };
  const switchMode = (nextMode: "form" | "json") => {
    if (nextMode === nodeMode.value) return;
    if (nextMode === "json") {
      const result = buildNodesPayload(nodes.value);
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      form.value.setValue("nodesJson", JSON.stringify(result.nodes, null, 2));
      setNodeMode("json");
      return;
    }
    const parsed = parseNodesJson(form.value.getValues("nodesJson"));
    if (!parsed.ok) {
      toast.error(parsed.message);
      return;
    }
    setNodes(parsed.nodes);
    setNodeMode("form");
  };
  // eslint-disable-line react-hooks/exhaustive-deps

  const handleSubmit = async (values: PipelineFormValues) => {
    let nodesPayload: IngestionPipelinePayload["nodes"] | undefined;
    if (nodeMode.value === "json") {
      if (values.nodesJson && values.nodesJson.trim()) {
        try {
          const parsed = JSON.parse(values.nodesJson);
          if (!Array.isArray(parsed)) {
            form.value.setError("nodesJson", {
              message: "节点配置必须是JSON数组"
            });
            return;
          }
          nodesPayload = parsed.map(item => ({
            nodeId: String(item.nodeId || "").trim(),
            nodeType: String(item.nodeType || "").trim(),
            settings: item.settings ?? null,
            condition: item.condition ?? null,
            nextNodeId: item.nextNodeId ? String(item.nextNodeId) : null
          }));
          const invalid = nodesPayload.some(node => !node.nodeId || !node.nodeType);
          if (invalid) {
            form.value.setError("nodesJson", {
              message: "每个节点必须包含 nodeId 与 nodeType"
            });
            return;
          }
        } catch (error) {
          form.value.setError("nodesJson", {
            message: "节点配置JSON格式错误"
          });
          return;
        }
      }
    } else {
      const result = buildNodesPayload(nodes.value);
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      nodesPayload = result.nodes;
    }
    setSaving(true);
    try {
      const payload: IngestionPipelinePayload = {
        name: values.name.trim(),
        description: values.description?.trim() || undefined,
        nodes: nodesPayload
      };
      await componentProps.onSubmit(payload, componentProps.mode);
    } catch (error) {
      toast.error(getErrorMessage(error, componentProps.mode === "create" ? "创建失败" : "更新失败"));
      console.error(error);
    } finally {
      setSaving(false);
    }
  };
  watchEffectWithCleanup(() => {
    if (componentProps.open) {
      form.value.reset({
        name: componentProps.pipeline?.name || "",
        description: componentProps.pipeline?.description || "",
        nodesJson: defaultNodes.value
      });
      setNodes(buildNodesFromPipeline(componentProps.pipeline?.nodes));
      setNodeMode("form");
    }
  }, () => [componentProps.open, componentProps.pipeline, defaultNodes.value, form.value]);
  return () => {
    return <Dialog open={componentProps.open} onUpdate:open={componentProps.onOpenChange} v-slots={{
      default: () => [<DialogContent className="max-h-[90vh] overflow-y-auto sidebar-scroll sm:max-w-[880px]" v-slots={{
        default: () => [<DialogHeader v-slots={{
          default: () => [<DialogTitle v-slots={{
            default: () => [componentProps.mode === "create" ? "新建流水线" : "编辑流水线"]
          }} />, <DialogDescription v-slots={{
            default: () => ["\u914D\u7F6E\u8282\u70B9\u987A\u5E8F\u4E0E\u5904\u7406\u903B\u8F91"]
          }} />]
        }} />, <Form {...form.value} v-slots={{
          default: () => [<form class="space-y-4" onSubmit={form.value.handleSubmit(handleSubmit)}>
            <FormField control={form.value.control} name="name" render={({
              field
            }) => <FormItem v-slots={{
              default: () => [<FormLabel v-slots={{
                default: () => ["\u6D41\u6C34\u7EBF\u540D\u79F0"]
              }} />, <FormControl v-slots={{
                default: () => [<Input placeholder="例如：通用文档通道" {...field} />]
              }} />, <FormMessage />]
            }} />} />

            <FormField control={form.value.control} name="description" render={({
              field
            }) => <FormItem v-slots={{
              default: () => [<FormLabel v-slots={{
                default: () => ["\u63CF\u8FF0"]
              }} />, <FormControl v-slots={{
                default: () => [<Textarea placeholder="说明流水线用途或流程" {...field} />]
              }} />, <FormMessage />]
            }} />} />

            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="text-sm font-medium">节点配置</div>
              <div class="flex items-center gap-2">
                <Button type="button" size="sm" variant={nodeMode.value === "form" ? "default" : "outline"} onClick={() => switchMode("form")} v-slots={{
                  default: () => ["\u8868\u5355\u914D\u7F6E"]
                }} />
                <Button type="button" size="sm" variant={nodeMode.value === "json" ? "default" : "outline"} onClick={() => switchMode("json")} v-slots={{
                  default: () => ["JSON\u914D\u7F6E"]
                }} />
              </div>
            </div>

            {nodeMode.value === "json" ? <FormField control={form.value.control} name="nodesJson" render={({
              field
            }) => <FormItem v-slots={{
              default: () => [<FormLabel v-slots={{
                default: () => ["\u8282\u70B9\u914D\u7F6E\uFF08JSON \u6570\u7EC4\uFF09"]
              }} />, <FormControl v-slots={{
                default: () => [<Textarea placeholder='[{"nodeId":"fetch","nodeType":"fetcher","settings":{},"nextNodeId":"parse"}]' rows={10} {...field} />]
              }} />, <FormMessage />]
            }} />} /> : <div class="space-y-4">
                {nodes.value.length === 0 ? <div class="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
                    暂无节点，请添加节点配置
                  </div> : null}

                {nodes.value.map((node, index) => <div key={node.id} class="rounded-lg border p-4 space-y-4">
                    <div class="flex items-center justify-between">
                      <div class="flex items-center gap-2">
                        <Badge variant="outline" v-slots={{
                      default: () => [node.nodeType]
                    }} />
                        <span class="text-sm text-muted-foreground">节点 {index + 1}</span>
                      </div>
                      <Button type="button" size="sm" variant="ghost" className="text-destructive hover:text-destructive" onClick={() => setNodes(prev => prev.filter(item => item.id !== node.id))} v-slots={{
                    default: () => ["\u5220\u9664"]
                  }} />
                    </div>

                    <div class="grid gap-4 md:grid-cols-2">
                      <div class="space-y-2">
                        <label class="text-sm font-medium">节点ID</label>
                        <Input value={node.nodeId} onInput={event => setNodes(prev => prev.map(item => item.id === node.id ? {
                      ...item,
                      nodeId: (event.target as HTMLInputElement).value
                    } : item))} placeholder="例如：fetch" />
                      </div>
                      <div class="space-y-2">
                        <label class="text-sm font-medium">节点类型</label>
                        <Select modelValue={node.nodeType} onUpdate:modelValue={value => setNodes(prev => prev.map(item => item.id === node.id ? {
                      ...item,
                      nodeType: value as PipelineNodeType
                    } : item))} v-slots={{
                      default: () => [<SelectTrigger v-slots={{
                        default: () => [<SelectValue placeholder="选择节点类型" />]
                      }} />, <SelectContent v-slots={{
                        default: () => [NODE_TYPE_OPTIONS.map(option => <SelectItem key={option.value} value={option.value} v-slots={{
                          default: () => [option.label]
                        }} />)]
                      }} />]
                    }} />
                      </div>
                      <div class="space-y-2">
                        <label class="text-sm font-medium">下一节点ID</label>
                        <Input value={node.nextNodeId} onInput={event => setNodes(prev => prev.map(item => item.id === node.id ? {
                      ...item,
                      nextNodeId: (event.target as HTMLInputElement).value
                    } : item))} placeholder="例如：parse" />
                      </div>
                    </div>

                    {node.nodeType === "fetcher" ? <div class="rounded-lg bg-muted/50 p-3 text-sm text-muted-foreground">
                        Fetcher 无额外配置
                      </div> : null}

                    {node.nodeType === "parser" ? <div class="space-y-2">
                        <label class="text-sm font-medium">解析规则（JSON）</label>
                        <Textarea rows={5} value={node.parser.rulesJson} onInput={event => setNodes(prev => prev.map(item => item.id === node.id ? {
                    ...item,
                    parser: {
                      ...item.parser,
                      rulesJson: (event.target as HTMLInputElement).value
                    }
                  } : item))} placeholder='[{"mimeType":"PDF","options":{}}]' />
                      </div> : null}

                    {node.nodeType === "chunker" ? <div class="grid gap-4 md:grid-cols-2">
                        <div class="space-y-2">
                          <label class="text-sm font-medium">分块策略</label>
                          <Select modelValue={node.chunker.strategy} onUpdate:modelValue={value => setNodes(prev => prev.map(item => item.id === node.id ? {
                      ...item,
                      chunker: {
                        ...item.chunker,
                        strategy: value
                      }
                    } : item))} v-slots={{
                      default: () => [<SelectTrigger v-slots={{
                        default: () => [<SelectValue placeholder="选择策略" />]
                      }} />, <SelectContent v-slots={{
                        default: () => [CHUNK_STRATEGY_OPTIONS.map(option => <SelectItem key={option.value} value={option.value} v-slots={{
                          default: () => [option.label]
                        }} />)]
                      }} />]
                    }} />
                        </div>
                        <div class="space-y-2">
                          <label class="text-sm font-medium">Chunk Size</label>
                          <Input type="number" value={node.chunker.chunkSize} onInput={event => setNodes(prev => prev.map(item => item.id === node.id ? {
                      ...item,
                      chunker: {
                        ...item.chunker,
                        chunkSize: (event.target as HTMLInputElement).value
                      }
                    } : item))} placeholder="例如：512" />
                        </div>
                        <div class="space-y-2">
                          <label class="text-sm font-medium">Overlap Size</label>
                          <Input type="number" value={node.chunker.overlapSize} onInput={event => setNodes(prev => prev.map(item => item.id === node.id ? {
                      ...item,
                      chunker: {
                        ...item.chunker,
                        overlapSize: (event.target as HTMLInputElement).value
                      }
                    } : item))} placeholder="例如：128" />
                        </div>
                        <div class="space-y-2">
                          <label class="text-sm font-medium">自定义分隔符</label>
                          <Input value={node.chunker.separator} onInput={event => setNodes(prev => prev.map(item => item.id === node.id ? {
                      ...item,
                      chunker: {
                        ...item.chunker,
                        separator: (event.target as HTMLInputElement).value
                      }
                    } : item))} placeholder="可选" />
                        </div>
                      </div> : null}

                    {node.nodeType === "enhancer" ? <div class="space-y-4">
                        <div class="space-y-2">
                          <label class="text-sm font-medium">模型ID</label>
                          <Input value={node.enhancer.modelId} onInput={event => setNodes(prev => prev.map(item => item.id === node.id ? {
                      ...item,
                      enhancer: {
                        ...item.enhancer,
                        modelId: (event.target as HTMLInputElement).value
                      }
                    } : item))} placeholder="可选" />
                        </div>
                        <div class="flex items-center justify-between">
                          <span class="text-sm font-medium">增强任务</span>
                          <Button type="button" size="sm" variant="outline" onClick={() => setNodes(prev => prev.map(item => item.id === node.id ? {
                      ...item,
                      enhancer: {
                        ...item.enhancer,
                        tasks: [...item.enhancer.tasks, createTask("context_enhance")]
                      }
                    } : item))} v-slots={{
                      default: () => [<Plus class="mr-2 h-4 w-4" />, "\u6DFB\u52A0\u4EFB\u52A1"]
                    }} />
                        </div>
                        {node.enhancer.tasks.length === 0 ? <div class="rounded-md border border-dashed p-3 text-sm text-muted-foreground">
                            暂无任务
                          </div> : <div class="space-y-3">
                            {node.enhancer.tasks.map((task, taskIndex) => <div key={task.id} class="rounded-md border p-3 space-y-3">
                                <div class="flex items-center justify-between">
                                  <span class="text-xs text-muted-foreground">任务 {taskIndex + 1}</span>
                                  <Button type="button" size="sm" variant="ghost" className="text-destructive hover:text-destructive" onClick={() => setNodes(prev => prev.map(item => item.id === node.id ? {
                          ...item,
                          enhancer: {
                            ...item.enhancer,
                            tasks: item.enhancer.tasks.filter(t => t.id !== task.id)
                          }
                        } : item))} v-slots={{
                          default: () => ["\u5220\u9664"]
                        }} />
                                </div>
                                <div class="space-y-2">
                                  <label class="text-sm font-medium">任务类型</label>
                                  <Select modelValue={task.type} onUpdate:modelValue={value => setNodes(prev => prev.map(item => item.id === node.id ? {
                          ...item,
                          enhancer: {
                            ...item.enhancer,
                            tasks: item.enhancer.tasks.map(t => t.id === task.id ? {
                              ...t,
                              type: value
                            } : t)
                          }
                        } : item))} v-slots={{
                          default: () => [<SelectTrigger v-slots={{
                            default: () => [<SelectValue placeholder="选择类型" />]
                          }} />, <SelectContent v-slots={{
                            default: () => [ENHANCER_TASK_OPTIONS.map(option => <SelectItem key={option.value} value={option.value} v-slots={{
                              default: () => [option.label]
                            }} />)]
                          }} />]
                        }} />
                                </div>
                                <div class="space-y-2">
                                  <label class="text-sm font-medium">System Prompt</label>
                                  <Textarea rows={2} value={task.systemPrompt} onInput={event => setNodes(prev => prev.map(item => item.id === node.id ? {
                          ...item,
                          enhancer: {
                            ...item.enhancer,
                            tasks: item.enhancer.tasks.map(t => t.id === task.id ? {
                              ...t,
                              systemPrompt: (event.target as HTMLInputElement).value
                            } : t)
                          }
                        } : item))} placeholder="可选" />
                                </div>
                                <div class="space-y-2">
                                  <label class="text-sm font-medium">User Prompt 模板</label>
                                  <Textarea rows={2} value={task.userPromptTemplate} onInput={event => setNodes(prev => prev.map(item => item.id === node.id ? {
                          ...item,
                          enhancer: {
                            ...item.enhancer,
                            tasks: item.enhancer.tasks.map(t => t.id === task.id ? {
                              ...t,
                              userPromptTemplate: (event.target as HTMLInputElement).value
                            } : t)
                          }
                        } : item))} placeholder="可选" />
                                </div>
                              </div>)}
                          </div>}
                      </div> : null}

                    {node.nodeType === "enricher" ? <div class="space-y-4">
                        <div class="grid gap-4 md:grid-cols-2">
                          <div class="space-y-2">
                            <label class="text-sm font-medium">模型ID</label>
                            <Input value={node.enricher.modelId} onInput={event => setNodes(prev => prev.map(item => item.id === node.id ? {
                        ...item,
                        enricher: {
                          ...item.enricher,
                          modelId: (event.target as HTMLInputElement).value
                        }
                      } : item))} placeholder="可选" />
                          </div>
                          <div class="space-y-2">
                            <label class="text-sm font-medium">附加文档元数据</label>
                            <Select modelValue={node.enricher.attachDocumentMetadata ? "true" : "false"} onUpdate:modelValue={value => setNodes(prev => prev.map(item => item.id === node.id ? {
                        ...item,
                        enricher: {
                          ...item.enricher,
                          attachDocumentMetadata: value === "true"
                        }
                      } : item))} v-slots={{
                        default: () => [<SelectTrigger v-slots={{
                          default: () => [<SelectValue placeholder="选择" />]
                        }} />, <SelectContent v-slots={{
                          default: () => [<SelectItem value="true" v-slots={{
                            default: () => ["\u662F"]
                          }} />, <SelectItem value="false" v-slots={{
                            default: () => ["\u5426"]
                          }} />]
                        }} />]
                      }} />
                          </div>
                        </div>
                        <div class="flex items-center justify-between">
                          <span class="text-sm font-medium">富集任务</span>
                          <Button type="button" size="sm" variant="outline" onClick={() => setNodes(prev => prev.map(item => item.id === node.id ? {
                      ...item,
                      enricher: {
                        ...item.enricher,
                        tasks: [...item.enricher.tasks, createTask("keywords")]
                      }
                    } : item))} v-slots={{
                      default: () => [<Plus class="mr-2 h-4 w-4" />, "\u6DFB\u52A0\u4EFB\u52A1"]
                    }} />
                        </div>
                        {node.enricher.tasks.length === 0 ? <div class="rounded-md border border-dashed p-3 text-sm text-muted-foreground">
                            暂无任务
                          </div> : <div class="space-y-3">
                            {node.enricher.tasks.map((task, taskIndex) => <div key={task.id} class="rounded-md border p-3 space-y-3">
                                <div class="flex items-center justify-between">
                                  <span class="text-xs text-muted-foreground">任务 {taskIndex + 1}</span>
                                  <Button type="button" size="sm" variant="ghost" className="text-destructive hover:text-destructive" onClick={() => setNodes(prev => prev.map(item => item.id === node.id ? {
                          ...item,
                          enricher: {
                            ...item.enricher,
                            tasks: item.enricher.tasks.filter(t => t.id !== task.id)
                          }
                        } : item))} v-slots={{
                          default: () => ["\u5220\u9664"]
                        }} />
                                </div>
                                <div class="space-y-2">
                                  <label class="text-sm font-medium">任务类型</label>
                                  <Select modelValue={task.type} onUpdate:modelValue={value => setNodes(prev => prev.map(item => item.id === node.id ? {
                          ...item,
                          enricher: {
                            ...item.enricher,
                            tasks: item.enricher.tasks.map(t => t.id === task.id ? {
                              ...t,
                              type: value
                            } : t)
                          }
                        } : item))} v-slots={{
                          default: () => [<SelectTrigger v-slots={{
                            default: () => [<SelectValue placeholder="选择类型" />]
                          }} />, <SelectContent v-slots={{
                            default: () => [ENRICHER_TASK_OPTIONS.map(option => <SelectItem key={option.value} value={option.value} v-slots={{
                              default: () => [option.label]
                            }} />)]
                          }} />]
                        }} />
                                </div>
                                <div class="space-y-2">
                                  <label class="text-sm font-medium">System Prompt</label>
                                  <Textarea rows={2} value={task.systemPrompt} onInput={event => setNodes(prev => prev.map(item => item.id === node.id ? {
                          ...item,
                          enricher: {
                            ...item.enricher,
                            tasks: item.enricher.tasks.map(t => t.id === task.id ? {
                              ...t,
                              systemPrompt: (event.target as HTMLInputElement).value
                            } : t)
                          }
                        } : item))} placeholder="可选" />
                                </div>
                                <div class="space-y-2">
                                  <label class="text-sm font-medium">User Prompt 模板</label>
                                  <Textarea rows={2} value={task.userPromptTemplate} onInput={event => setNodes(prev => prev.map(item => item.id === node.id ? {
                          ...item,
                          enricher: {
                            ...item.enricher,
                            tasks: item.enricher.tasks.map(t => t.id === task.id ? {
                              ...t,
                              userPromptTemplate: (event.target as HTMLInputElement).value
                            } : t)
                          }
                        } : item))} placeholder="可选" />
                                </div>
                              </div>)}
                          </div>}
                      </div> : null}

                    {node.nodeType === "indexer" ? <div class="grid gap-4 md:grid-cols-2">
                        <div class="space-y-2">
                          <label class="text-sm font-medium">Embedding 模型</label>
                          <Input value={node.indexer.embeddingModel} onInput={event => setNodes(prev => prev.map(item => item.id === node.id ? {
                      ...item,
                      indexer: {
                        ...item.indexer,
                        embeddingModel: (event.target as HTMLInputElement).value
                      }
                    } : item))} placeholder="可选" />
                        </div>
                        <div class="space-y-2">
                          <label class="text-sm font-medium">元数据字段</label>
                          <Input value={node.indexer.metadataFields} onInput={event => setNodes(prev => prev.map(item => item.id === node.id ? {
                      ...item,
                      indexer: {
                        ...item.indexer,
                        metadataFields: (event.target as HTMLInputElement).value
                      }
                    } : item))} placeholder="用逗号分隔，如 keywords,summary" />
                        </div>
                      </div> : null}

                    <div class="space-y-2">
                      <label class="text-sm font-medium">条件（JSON / SpEL，可选）</label>
                      <Textarea rows={2} value={node.condition} onInput={event => setNodes(prev => prev.map(item => item.id === node.id ? {
                    ...item,
                    condition: (event.target as HTMLInputElement).value
                  } : item))} placeholder='{"field":"source_type","op":"eq","value":"file"} 或 #context.source.type == "file"' />
                    </div>
                  </div>)}

                <Button type="button" variant="outline" onClick={() => setNodes(prev => [...prev, createNode()])} v-slots={{
                default: () => [<Plus class="mr-2 h-4 w-4" />, "\u6DFB\u52A0\u8282\u70B9"]
              }} />
              </div>}

            <DialogFooter v-slots={{
              default: () => [<Button type="button" variant="outline" onClick={() => componentProps.onOpenChange(false)} disabled={saving.value} v-slots={{
                default: () => ["\u53D6\u6D88"]
              }} />, <Button type="submit" disabled={saving.value} v-slots={{
                default: () => [saving.value ? "保存中..." : "保存"]
              }} />]
            }} />
          </form>]
        }} />]
      }} />]
    }} />;
  };
}, {
  name: "PipelineDialog",
  inheritAttrs: false,
  props: ["open", "mode", "pipeline", "onOpenChange", "onSubmit"]
});
interface PipelineNodesDialogProps {
  open: boolean;
  pipeline: IngestionPipeline | null;
  onOpenChange: (open: boolean) => void;
}
const PipelineNodesDialog = defineComponent((componentProps: PipelineNodesDialogProps, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  const nodes = computed(() => componentProps.pipeline?.nodes || []);
  return () => {
    return <Dialog open={componentProps.open} onUpdate:open={componentProps.onOpenChange} v-slots={{
      default: () => [<DialogContent className="max-h-[90vh] overflow-y-auto sidebar-scroll sm:max-w-[720px]" onOpenAutoFocus={event => event.preventDefault()} v-slots={{
        default: () => [<DialogHeader v-slots={{
          default: () => [<DialogTitle v-slots={{
            default: () => ["\u6D41\u6C34\u7EBF\u8282\u70B9"]
          }} />, <DialogDescription v-slots={{
            default: () => [componentProps.pipeline?.name || ""]
          }} />]
        }} />, nodes.value.length === 0 ? <div class="py-6 text-center text-muted-foreground">暂无节点</div> : <Table className="min-w-[640px]" v-slots={{
          default: () => [<TableHeader v-slots={{
            default: () => [<TableRow v-slots={{
              default: () => [<TableHead className="w-[60px]" v-slots={{
                default: () => ["#"]
              }} />, <TableHead className="w-[160px]" v-slots={{
                default: () => ["\u8282\u70B9ID"]
              }} />, <TableHead className="w-[120px]" v-slots={{
                default: () => ["\u7C7B\u578B"]
              }} />, <TableHead className="w-[140px]" v-slots={{
                default: () => ["\u4E0B\u4E00\u8282\u70B9"]
              }} />, <TableHead v-slots={{
                default: () => ["\u914D\u7F6E"]
              }} />]
            }} />]
          }} />, <TableBody v-slots={{
            default: () => [nodes.value.map((node, index) => <TableRow key={node.id || `${node.nodeId}-${index}`} v-slots={{
              default: () => [<TableCell v-slots={{
                default: () => [index + 1]
              }} />, <TableCell className="font-mono text-xs" v-slots={{
                default: () => [node.nodeId]
              }} />, <TableCell v-slots={{
                default: () => [<Badge variant="outline" v-slots={{
                  default: () => [node.nodeType]
                }} />]
              }} />, <TableCell v-slots={{
                default: () => [node.nextNodeId || "-"]
              }} />, <TableCell v-slots={{
                default: () => [<pre class="max-w-[280px] whitespace-pre-wrap text-xs text-muted-foreground">
                      {truncateJson(node.settings || node.condition)}
                    </pre>]
              }} />]
            }} />)]
          }} />]
        }} />]
      }} />]
    }} />;
  };
}, {
  name: "PipelineNodesDialog",
  inheritAttrs: false,
  props: ["open", "pipeline", "onOpenChange"]
});
interface TaskDialogProps {
  open: boolean;
  pipelineOptions: IngestionPipeline[];
  onOpenChange: (open: boolean) => void;
  onSubmit: (payload: IngestionTaskCreatePayload) => Promise<void>;
  onUpload: (pipelineId: string, file: File) => Promise<void>;
}
const TaskDialog = defineComponent((componentProps: TaskDialogProps, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  const saving = shallowRef(false),
    setSaving = refSetter(saving);
  const localFile = shallowRef<File | null>(null),
    setLocalFile = refSetter(localFile);
  const maxFileSize = shallowRef<number>(50 * 1024 * 1024),
    setMaxFileSize = refSetter(maxFileSize);
  const form = computed(() => useForm<TaskFormValues>({
    resolver: zodResolver(taskSchema),
    defaultValues: {
      pipelineId: componentProps.pipelineOptions[0]?.id || "",
      sourceType: "file",
      location: "",
      fileName: "",
      credentialsJson: "",
      metadataJson: ""
    }
  }));
  const sourceType = computed(() => form.value.watch("sourceType"));
  const isLocalFile = computed(() => sourceType.value === "file");
  const sourceMeta = (() => {
    switch (sourceType.value) {
      case "file":
        return {
          locationPlaceholder: "/path/to/file 或 file://path/to/file",
          locationHint: "支持本地文件路径或 file:// 协议",
          credentialsHint: ""
        };
      case "feishu":
        return {
          locationPlaceholder: "https://open.feishu.cn/...",
          locationHint: "填写飞书文档链接",
          credentialsHint: '{"tenantAccessToken":"..."} 或 {"app_id":"...","app_secret":"..."}'
        };
      case "url":
      default:
        return {
          locationPlaceholder: "https://example.com/file.pdf",
          locationHint: "支持 http/https 链接",
          credentialsHint: '{"token":"xxx"} 或 {"Authorization":"Bearer xxx"}'
        };
    }
  })();
  const showCredentials = computed(() => sourceType.value === "url" || sourceType.value === "feishu");
  const parseJsonField = (value?: string) => {
    if (!value || !value.trim()) return undefined;
    try {
      return JSON.parse(value);
    } catch {
      return null;
    }
  };
  const handleSubmit = async (values: TaskFormValues) => {
    if (values.sourceType === "file") {
      if (!localFile.value) {
        toast.error("请选择文件");
        return;
      }
      if (localFile.value.size > maxFileSize.value) {
        const sizeMB = Math.floor(maxFileSize.value / 1024 / 1024);
        toast.error(`上传文件大小超过限制，最大允许 ${sizeMB}MB`);
        return;
      }
      setSaving(true);
      try {
        await componentProps.onUpload(values.pipelineId, localFile.value);
      } catch (error) {
        toast.error(getErrorMessage(error, "上传失败"));
        console.error(error);
      } finally {
        setSaving(false);
      }
      return;
    }
    const credentials = parseJsonField(values.credentialsJson);
    if (credentials === null) {
      form.value.setError("credentialsJson", {
        message: "凭证JSON格式错误"
      });
      return;
    }
    const metadata = parseJsonField(values.metadataJson);
    if (metadata === null) {
      form.value.setError("metadataJson", {
        message: "元数据JSON格式错误"
      });
      return;
    }
    setSaving(true);
    try {
      const location = values.location?.trim() || "";
      if (!location) {
        form.value.setError("location", {
          message: "请输入来源地址"
        });
        return;
      }
      const normalizedType = values.sourceType ? values.sourceType.toUpperCase() : values.sourceType;
      const payload: IngestionTaskCreatePayload = {
        pipelineId: values.pipelineId,
        source: {
          type: normalizedType,
          location,
          fileName: values.fileName?.trim() || undefined,
          credentials: credentials as Record<string, string> | undefined
        },
        metadata: metadata as Record<string, unknown> | undefined
      };
      await componentProps.onSubmit(payload);
    } catch (error) {
      toast.error(getErrorMessage(error, "创建失败"));
      console.error(error);
    } finally {
      setSaving(false);
    }
  };
  watchEffectWithCleanup(() => {
    if (componentProps.open) {
      form.value.reset({
        pipelineId: componentProps.pipelineOptions[0]?.id || "",
        sourceType: "file",
        location: "",
        fileName: "",
        credentialsJson: "",
        metadataJson: ""
      });
      setLocalFile(null);
      getSystemSettings().then(settings => setMaxFileSize(settings.upload.maxFileSize)).catch(() => {});
    }
  }, () => [componentProps.open, componentProps.pipelineOptions, form.value]);
  watchEffectWithCleanup(() => {
    if (!isLocalFile.value) {
      setLocalFile(null);
    }
  }, () => [isLocalFile.value]);
  return () => {
    return <Dialog open={componentProps.open} onUpdate:open={componentProps.onOpenChange} v-slots={{
      default: () => [<DialogContent className="max-h-[90vh] overflow-y-auto sidebar-scroll sm:max-w-[720px]" v-slots={{
        default: () => [<DialogHeader v-slots={{
          default: () => [<DialogTitle v-slots={{
            default: () => ["\u65B0\u5EFA\u901A\u9053\u4EFB\u52A1"]
          }} />, <DialogDescription v-slots={{
            default: () => ["\u652F\u6301 Local File / URL / Feishu \u6765\u6E90\uFF0CLocal File \u4F1A\u76F4\u63A5\u4E0A\u4F20\u6587\u4EF6"]
          }} />]
        }} />, <Form {...form.value} v-slots={{
          default: () => [<form class="space-y-4" onSubmit={form.value.handleSubmit(handleSubmit)}>
            <FormField control={form.value.control} name="pipelineId" render={({
              field
            }) => <FormItem v-slots={{
              default: () => [<FormLabel v-slots={{
                default: () => ["\u6D41\u6C34\u7EBF"]
              }} />, <Select modelValue={field.value} onUpdate:modelValue={field.onChange} v-slots={{
                default: () => [<FormControl v-slots={{
                  default: () => [<SelectTrigger v-slots={{
                    default: () => [<SelectValue placeholder="选择流水线" />]
                  }} />]
                }} />, <SelectContent v-slots={{
                  default: () => [componentProps.pipelineOptions.map(pipeline => <SelectItem key={pipeline.id} value={pipeline.id} v-slots={{
                    default: () => [pipeline.name]
                  }} />)]
                }} />]
              }} />, <FormMessage />]
            }} />} />

            <div class="grid gap-4 md:grid-cols-2">
              <FormField control={form.value.control} name="sourceType" render={({
                field
              }) => <FormItem v-slots={{
                default: () => [<FormLabel v-slots={{
                  default: () => ["\u6765\u6E90\u7C7B\u578B"]
                }} />, <Select modelValue={field.value} onUpdate:modelValue={field.onChange} v-slots={{
                  default: () => [<FormControl v-slots={{
                    default: () => [<SelectTrigger v-slots={{
                      default: () => [<SelectValue placeholder="选择来源" />]
                    }} />]
                  }} />, <SelectContent v-slots={{
                    default: () => [SOURCE_OPTIONS.map(option => <SelectItem key={option.value} value={option.value} v-slots={{
                      default: () => [option.label]
                    }} />)]
                  }} />]
                }} />, <FormMessage />]
              }} />} />

              {isLocalFile.value ? <FormItem v-slots={{
                default: () => [<FormLabel v-slots={{
                  default: () => ["\u672C\u5730\u6587\u4EF6"]
                }} />, <FormControl v-slots={{
                  default: () => [<Input type="file" onChange={event => setLocalFile((event.target as HTMLInputElement).files?.[0] || null)} />]
                }} />]
              }} /> : <FormField control={form.value.control} name="fileName" render={({
                field
              }) => <FormItem v-slots={{
                default: () => [<FormLabel v-slots={{
                  default: () => ["\u6587\u4EF6\u540D\uFF08\u53EF\u9009\uFF09"]
                }} />, <FormControl v-slots={{
                  default: () => [<Input placeholder="例如：doc.md" {...field} />]
                }} />, <FormMessage />]
              }} />} />}
            </div>

            {isLocalFile.value ? null : <FormField control={form.value.control} name="location" render={({
              field
            }) => <FormItem v-slots={{
              default: () => [<FormLabel v-slots={{
                default: () => ["\u6765\u6E90\u5730\u5740"]
              }} />, <FormControl v-slots={{
                default: () => [<Input placeholder={sourceMeta.locationPlaceholder} {...field} />]
              }} />, <FormDescription v-slots={{
                default: () => [sourceMeta.locationHint]
              }} />, <FormMessage />]
            }} />} />}

            {showCredentials.value ? <FormField control={form.value.control} name="credentialsJson" render={({
              field
            }) => <FormItem v-slots={{
              default: () => [<FormLabel v-slots={{
                default: () => ["\u8BBF\u95EE\u51ED\u8BC1\uFF08JSON\uFF0C\u53EF\u9009\uFF09"]
              }} />, <FormControl v-slots={{
                default: () => [<Textarea placeholder={sourceMeta.credentialsHint || '{"token":"xxx"}'} rows={4} {...field} />]
              }} />, sourceMeta.credentialsHint ? <FormDescription v-slots={{
                default: () => ["\u793A\u4F8B\uFF1A", sourceMeta.credentialsHint]
              }} /> : null, <FormMessage />]
            }} />} /> : null}

            <FormField control={form.value.control} name="metadataJson" render={({
              field
            }) => <FormItem v-slots={{
              default: () => [<FormLabel v-slots={{
                default: () => ["\u4EFB\u52A1\u5143\u6570\u636E\uFF08JSON\uFF0C\u53EF\u9009\uFF09"]
              }} />, <FormControl v-slots={{
                default: () => [<Textarea placeholder='{"source":"manual"}' rows={4} {...field} />]
              }} />, <FormMessage />]
            }} />} />

            <DialogFooter v-slots={{
              default: () => [<Button type="button" variant="outline" onClick={() => componentProps.onOpenChange(false)} disabled={saving.value} v-slots={{
                default: () => ["\u53D6\u6D88"]
              }} />, <Button type="submit" disabled={saving.value} v-slots={{
                default: () => [saving.value ? "创建中..." : "创建任务"]
              }} />]
            }} />
          </form>]
        }} />]
      }} />]
    }} />;
  };
}, {
  name: "TaskDialog",
  inheritAttrs: false,
  props: ["open", "pipelineOptions", "onOpenChange", "onSubmit", "onUpload"]
});
interface UploadDialogProps {
  open: boolean;
  pipelineOptions: IngestionPipeline[];
  onOpenChange: (open: boolean) => void;
  onSubmit: (pipelineId: string, file: File) => Promise<void>;
}
const UploadDialog = defineComponent((componentProps: UploadDialogProps, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  const pipelineId = shallowRef(componentProps.pipelineOptions[0]?.id || ""),
    setPipelineId = refSetter(pipelineId);
  const file = shallowRef<File | null>(null),
    setFile = refSetter(file);
  const saving = shallowRef(false),
    setSaving = refSetter(saving);
  const maxFileSize = shallowRef<number>(50 * 1024 * 1024),
    setMaxFileSize = refSetter(maxFileSize);
  const handleSubmit = async () => {
    if (!pipelineId.value) {
      toast.error("请选择流水线");
      return;
    }
    if (!file.value) {
      toast.error("请选择文件");
      return;
    }
    if (file.value.size > maxFileSize.value) {
      const sizeMB = Math.floor(maxFileSize.value / 1024 / 1024);
      toast.error(`上传文件大小超过限制，最大允许 ${sizeMB}MB`);
      return;
    }
    setSaving(true);
    try {
      await componentProps.onSubmit(pipelineId.value, file.value);
    } catch (error) {
      toast.error(getErrorMessage(error, "上传失败"));
      console.error(error);
    } finally {
      setSaving(false);
    }
  };
  watchEffectWithCleanup(() => {
    if (componentProps.open) {
      setPipelineId(componentProps.pipelineOptions[0]?.id || "");
      setFile(null);
      getSystemSettings().then(settings => setMaxFileSize(settings.upload.maxFileSize)).catch(() => {});
    }
  }, () => [componentProps.open, componentProps.pipelineOptions]);
  return () => {
    return <Dialog open={componentProps.open} onUpdate:open={componentProps.onOpenChange} v-slots={{
      default: () => [<DialogContent className="sm:max-w-[520px]" v-slots={{
        default: () => [<DialogHeader v-slots={{
          default: () => [<DialogTitle v-slots={{
            default: () => ["\u4E0A\u4F20\u6587\u4EF6\u5E76\u8FDB\u5165\u901A\u9053"]
          }} />, <DialogDescription v-slots={{
            default: () => ["\u4E0A\u4F20\u6587\u4EF6\u540E\u7ACB\u5373\u89E6\u53D1\u901A\u9053\u4EFB\u52A1"]
          }} />]
        }} />, <div class="space-y-4">
          <div>
            <label class="text-sm font-medium">流水线</label>
            <Select modelValue={pipelineId.value} onUpdate:modelValue={setPipelineId} v-slots={{
              default: () => [<SelectTrigger className="mt-2" v-slots={{
                default: () => [<SelectValue placeholder="选择流水线" />]
              }} />, <SelectContent v-slots={{
                default: () => [componentProps.pipelineOptions.map(pipeline => <SelectItem key={pipeline.id} value={pipeline.id} v-slots={{
                  default: () => [pipeline.name]
                }} />)]
              }} />]
            }} />
          </div>
          <div>
            <label class="text-sm font-medium">文件</label>
            <Input type="file" className="mt-2" onChange={event => setFile((event.target as HTMLInputElement).files?.[0] || null)} />
          </div>
        </div>, <DialogFooter v-slots={{
          default: () => [<Button variant="outline" onClick={() => componentProps.onOpenChange(false)} disabled={saving.value} v-slots={{
            default: () => ["\u53D6\u6D88"]
          }} />, <Button onClick={handleSubmit} disabled={saving.value} v-slots={{
            default: () => [saving.value ? "上传中..." : "上传"]
          }} />]
        }} />]
      }} />]
    }} />;
  };
}, {
  name: "UploadDialog",
  inheritAttrs: false,
  props: ["open", "pipelineOptions", "onOpenChange", "onSubmit"]
});
interface TaskDetailDialogProps {
  open: boolean;
  taskId: string | null;
  onOpenChange: (open: boolean) => void;
}
const TaskDetailDialog = defineComponent((componentProps: TaskDetailDialogProps, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  const task = shallowRef<IngestionTask | null>(null),
    setTask = refSetter(task);
  const nodes = shallowRef<IngestionTaskNode[]>([]),
    setNodes = refSetter(nodes);
  const loading = shallowRef(false),
    setLoading = refSetter(loading);
  watchEffectWithCleanup(() => {
    const taskId = componentProps.taskId;
    if (!componentProps.open || !taskId) return;
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const [detail, nodeLogs] = await Promise.all([getIngestionTask(taskId), getIngestionTaskNodes(taskId)]);
        if (!active) return;
        setTask(detail);
        setNodes(nodeLogs || []);
      } catch (error) {
        toast.error(getErrorMessage(error, "加载任务详情失败"));
        console.error(error);
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, () => [componentProps.open, componentProps.taskId]);
  return () => {
    const taskDetail = task.value;
    return <Dialog open={componentProps.open} onUpdate:open={componentProps.onOpenChange} v-slots={{
      default: () => [<DialogContent className="max-h-[90vh] overflow-y-auto sidebar-scroll sm:max-w-[820px]" v-slots={{
        default: () => [<DialogHeader v-slots={{
          default: () => [<DialogTitle v-slots={{
            default: () => ["\u4EFB\u52A1\u8BE6\u60C5"]
          }} />, <DialogDescription v-slots={{
            default: () => [componentProps.taskId || ""]
          }} />]
        }} />, loading.value || !taskDetail ? <div class="py-6 text-center text-muted-foreground">加载中...</div> : <div class="space-y-6">
            <div class="grid gap-4 md:grid-cols-2">
              <div class="space-y-2">
                <div class="flex items-center gap-2">
                  <Badge variant={statusBadgeVariant(taskDetail.status)} v-slots={{
                  default: () => [taskDetail.status || "-"]
                }} />
                  {taskDetail.errorMessage ? <Badge variant="destructive" v-slots={{
                  default: () => ["error"]
                }} /> : null}
                </div>
                <div class="text-sm text-muted-foreground">Pipeline: {taskDetail.pipelineId}</div>
                <div class="text-sm text-muted-foreground">
                  Source: {taskDetail.sourceType || "-"} {taskDetail.sourceFileName || taskDetail.sourceLocation || ""}
                </div>
                <div class="text-sm text-muted-foreground">Chunks: {taskDetail.chunkCount ?? "-"}</div>
              </div>
              <div class="space-y-2 text-sm text-muted-foreground">
                <div>Created: {formatDate(taskDetail.createTime)}</div>
                <div>Started: {formatDate(taskDetail.startedAt)}</div>
                <div>Completed: {formatDate(taskDetail.completedAt)}</div>
              </div>
            </div>

            {taskDetail.errorMessage ? <div class="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
                {taskDetail.errorMessage}
              </div> : null}

            <div>
              <h3 class="text-sm font-medium">任务元数据</h3>
              <pre class="mt-2 rounded-lg bg-muted p-3 text-xs text-muted-foreground">
                {stringifyJson(taskDetail.metadata)}
              </pre>
            </div>

            <div>
              <h3 class="text-sm font-medium">节点执行日志</h3>
              {nodes.value.length === 0 ? <div class="mt-2 text-sm text-muted-foreground">暂无节点日志</div> : <Table className="min-w-[720px]" v-slots={{
              default: () => [<TableHeader v-slots={{
                default: () => [<TableRow v-slots={{
                  default: () => [<TableHead className="w-[180px]" v-slots={{
                    default: () => ["\u8282\u70B9"]
                  }} />, <TableHead className="w-[120px]" v-slots={{
                    default: () => ["\u7C7B\u578B"]
                  }} />, <TableHead className="w-[100px]" v-slots={{
                    default: () => ["\u72B6\u6001"]
                  }} />, <TableHead className="w-[110px]" v-slots={{
                    default: () => ["\u8017\u65F6"]
                  }} />, <TableHead v-slots={{
                    default: () => ["\u6D88\u606F"]
                  }} />]
                }} />]
              }} />, <TableBody v-slots={{
                default: () => [nodes.value.map(node => <TableRow key={node.id} v-slots={{
                  default: () => [<TableCell className="font-mono text-xs" v-slots={{
                    default: () => [node.nodeId]
                  }} />, <TableCell v-slots={{
                    default: () => [node.nodeType]
                  }} />, <TableCell v-slots={{
                    default: () => [<Badge variant={nodeStatusVariant(node.status)} v-slots={{
                      default: () => [node.status || "-"]
                    }} />]
                  }} />, <TableCell v-slots={{
                    default: () => [node.durationMs ?? "-", " ms"]
                  }} />, <TableCell v-slots={{
                    default: () => [<div class="text-xs text-muted-foreground">
                            {node.message || node.errorMessage || "-"}
                          </div>]
                  }} />]
                }} />)]
              }} />]
            }} />}
            </div>
          </div>]
      }} />]
    }} />;
  };
}, {
  name: "TaskDetailDialog",
  inheritAttrs: false,
  props: ["open", "taskId", "onOpenChange"]
});
