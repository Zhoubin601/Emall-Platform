import { refSetter, watchEffectWithCleanup } from "@/composables/component";
import { defineComponent, computed, shallowRef } from "vue";
import { useNavigate, useParams } from "@/router/navigation";
import { CircleHelp, PenSquare, Plus, RefreshCw, ShieldCheck, ShieldX, Trash2 } from "lucide-vue-next";
import { toast } from "vue-sonner";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { RelativeTime } from "@/components/RelativeTime";
import type { KnowledgeChunk, KnowledgeDocument, PageResult } from "@/services/knowledgeService";
import { batchToggleChunks, createChunk, deleteChunk, toggleChunk, getChunksPage, getDocument, getKnowledgeBase, updateChunk } from "@/services/knowledgeService";
import { getErrorMessage } from "@/utils/error";
const PAGE_SIZE = 10;
const truncateText = (value?: string | null, max = 120) => {
  if (!value) return "-";
  if (value.length <= max) return value;
  return `${value.slice(0, max)}...`;
};
const enabledLabel = (enabled?: number | null) => enabled === 1 ? "启用" : "禁用";
export const KnowledgeChunksPage = defineComponent((componentProps: any, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  const _params = useParams();
  const navigate = useNavigate();
  const doc = shallowRef<KnowledgeDocument | null>(null),
    setDoc = refSetter(doc);
  const kbName = shallowRef(""),
    setKbName = refSetter(kbName);
  const pageData = shallowRef<PageResult<KnowledgeChunk> | null>(null),
    setPageData = refSetter(pageData);
  const pageNo = shallowRef(1),
    setPageNo = refSetter(pageNo);
  const loading = shallowRef(false),
    setLoading = refSetter(loading);
  const enabledFilter = shallowRef<number | undefined>(undefined),
    setEnabledFilter = refSetter(enabledFilter);
  const selectedIds = shallowRef<Set<string>>(new Set()),
    setSelectedIds = refSetter(selectedIds);
  const createOpen = shallowRef(false),
    setCreateOpen = refSetter(createOpen);
  const editDialog = shallowRef<{
      open: boolean;
      chunk: KnowledgeChunk | null;
    }>({
      open: false,
      chunk: null
    }),
    setEditDialog = refSetter(editDialog);
  const deleteTarget = shallowRef<KnowledgeChunk | null>(null),
    setDeleteTarget = refSetter(deleteTarget);
  const chunks = computed(() => pageData.value?.records || []);
  const selectedList = computed(() => Array.from(selectedIds.value));
  const loadDocument = async () => {
    if (!_params.docId) return;
    try {
      const data = await getDocument(_params.docId);
      setDoc(data);
    } catch (error) {
      toast.error(getErrorMessage(error, "加载文档失败"));
      console.error(error);
    }
  };
  const loadChunks = async (current = pageNo.value, enabled = enabledFilter.value) => {
    if (!_params.docId) return;
    setLoading(true);
    try {
      const data = await getChunksPage(_params.docId, {
        current,
        size: PAGE_SIZE,
        enabled
      });
      setPageData(data);
    } catch (error) {
      toast.error(getErrorMessage(error, "加载分块失败"));
      console.error(error);
    } finally {
      setLoading(false);
    }
  };
  const allSelected = computed(() => chunks.value.length > 0 && chunks.value.every(chunk => selectedIds.value.has(String(chunk.id))));
  const toggleSelectAll = () => {
    if (allSelected.value) {
      setSelectedIds(new Set());
      return;
    }
    const next = new Set(selectedIds.value);
    chunks.value.forEach(chunk => next.add(String(chunk.id)));
    setSelectedIds(next);
  };
  const toggleSelect = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };
  const handleBatchToggle = async (enabled: boolean) => {
    if (!_params.docId) return;
    if (selectedList.value.length === 0) {
      toast.error("请选择需要操作的分块");
      return;
    }
    const targetValue = enabled ? 1 : 0;
    const selectedChunks = chunks.value.filter(c => selectedList.value.includes(String(c.id)));
    const needChange = selectedChunks.some(c => c.enabled !== targetValue);
    if (!needChange) {
      toast.info(enabled ? "所选分块已全部启用" : "所选分块已全部禁用");
      return;
    }
    try {
      await batchToggleChunks(_params.docId, enabled, selectedList.value);
      toast.success(enabled ? "批量启用成功" : "批量禁用成功");
      setSelectedIds(new Set());
      await loadChunks(pageNo.value, enabledFilter.value);
    } catch (error) {
      toast.error(getErrorMessage(error, enabled ? "批量启用失败" : "批量禁用失败"));
      console.error(error);
    }
  };
  const handleDelete = async () => {
    if (!_params.docId || !deleteTarget.value) return;
    try {
      await deleteChunk(_params.docId, String(deleteTarget.value.id));
      toast.success("删除成功");
      setDeleteTarget(null);
      await loadChunks(pageNo.value, enabledFilter.value);
    } catch (error) {
      toast.error(getErrorMessage(error, "删除失败"));
      console.error(error);
    }
  };
  const handleToggleEnabled = async (chunk: KnowledgeChunk) => {
    if (!_params.docId) return;
    try {
      const enable = chunk.enabled !== 1;
      await toggleChunk(_params.docId, String(chunk.id), enable);
      toast.success(enable ? "已启用" : "已禁用");
      await loadChunks(pageNo.value, enabledFilter.value);
    } catch (error) {
      toast.error(getErrorMessage(error, "操作失败"));
      console.error(error);
    }
  };
  watchEffectWithCleanup(() => {
    loadDocument();
  }, () => [loadDocument]);
  watchEffectWithCleanup(() => {
    if (_params.kbId) {
      getKnowledgeBase(_params.kbId).then(kb => setKbName(kb.name)).catch(() => {});
    }
  }, () => [_params.kbId]);
  watchEffectWithCleanup(() => {
    loadChunks();
  }, () => [loadChunks]);
  watchEffectWithCleanup(() => {
    setSelectedIds(new Set());
  }, () => [_params.docId, enabledFilter.value]);
  return () => {
    return <div class="admin-page">
      <div class="admin-page-header">
        <div>
          <h1 class="admin-page-title">分块管理</h1>
          <p class="admin-page-subtitle">
            {doc.value?.docName || _params.docId} {kbName.value ? `（知识库: ${kbName.value}）` : ""}
          </p>
        </div>
        <div class="admin-page-actions">
          <Button variant="outline" onClick={() => navigate(-1)} v-slots={{
            default: () => ["\u8FD4\u56DE\u6587\u6863"]
          }} />
          <Button className="admin-primary-gradient" onClick={() => setCreateOpen(true)} v-slots={{
            default: () => [<Plus class="mr-2 h-4 w-4" />, "\u65B0\u5EFA\u5206\u5757"]
          }} />
        </div>
      </div>

      <Card v-slots={{
        default: () => [<CardHeader v-slots={{
          default: () => [<div class="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <CardTitle v-slots={{
                default: () => ["Chunk \u5217\u8868"]
              }} />
              <CardDescription v-slots={{
                default: () => ["\u652F\u6301\u7F16\u8F91\u3001\u542F\u505C\u3001\u6279\u91CF\u64CD\u4F5C"]
              }} />
            </div>
            <div class="flex flex-1 flex-wrap items-center justify-end gap-2">
              <Select modelValue={enabledFilter.value === undefined ? "all" : String(enabledFilter.value)} onUpdate:modelValue={value => {
                setPageNo(1);
                setEnabledFilter(value === "all" ? undefined : Number(value));
              }} v-slots={{
                default: () => [<SelectTrigger className="w-[160px]" v-slots={{
                  default: () => [<SelectValue placeholder="启用状态" />]
                }} />, <SelectContent v-slots={{
                  default: () => [<SelectItem value="all" v-slots={{
                    default: () => ["\u5168\u90E8\u72B6\u6001"]
                  }} />, <SelectItem value="1" v-slots={{
                    default: () => ["\u542F\u7528"]
                  }} />, <SelectItem value="0" v-slots={{
                    default: () => ["\u7981\u7528"]
                  }} />]
                }} />]
              }} />
              <Button variant="outline" onClick={() => {
                setPageNo(1);
                loadChunks(1, enabledFilter.value);
              }} v-slots={{
                default: () => [<RefreshCw class="mr-2 h-4 w-4" />, "\u5237\u65B0"]
              }} />
              <Button variant="outline" onClick={() => handleBatchToggle(true)} disabled={selectedList.value.length === 0} v-slots={{
                default: () => [<ShieldCheck class="mr-2 h-4 w-4" />, "\u6279\u91CF\u542F\u7528"]
              }} />
              <Button variant="outline" onClick={() => handleBatchToggle(false)} disabled={selectedList.value.length === 0} v-slots={{
                default: () => [<ShieldX class="mr-2 h-4 w-4" />, "\u6279\u91CF\u7981\u7528"]
              }} />
            </div>
          </div>]
        }} />, <CardContent v-slots={{
          default: () => [loading.value ? <div class="py-8 text-center text-muted-foreground">加载中...</div> : chunks.value.length === 0 ? <div class="py-8 text-center text-muted-foreground">暂无分块</div> : <Table className="min-w-[960px]" v-slots={{
            default: () => [<TableHeader v-slots={{
              default: () => [<TableRow v-slots={{
                default: () => [<TableHead className="w-[48px]" v-slots={{
                  default: () => [<input type="checkbox" checked={allSelected.value} onChange={toggleSelectAll} />]
                }} />, <TableHead className="w-[70px]" v-slots={{
                  default: () => ["\u5E8F\u53F7"]
                }} />, <TableHead v-slots={{
                  default: () => ["\u5185\u5BB9"]
                }} />, <TableHead className="w-[90px]" v-slots={{
                  default: () => ["\u72B6\u6001"]
                }} />, <TableHead className="w-[90px]" v-slots={{
                  default: () => ["\u5B57\u7B26\u6570"]
                }} />, <TableHead className="w-[90px]" v-slots={{
                  default: () => [<span class="inline-flex items-center gap-1">
                      Token
                      <TooltipProvider delayDuration={0} v-slots={{
                      default: () => [<Tooltip v-slots={{
                        default: () => [<TooltipTrigger asChild v-slots={{
                          default: () => [<CircleHelp class="h-3.5 w-3.5 text-muted-foreground" />]
                        }} />, <TooltipContent side="top" v-slots={{
                          default: () => [<span class="text-xs font-normal">预估Token数，仅提供参考</span>]
                        }} />]
                      }} />]
                    }} />
                    </span>]
                }} />, <TableHead className="w-[170px]" v-slots={{
                  default: () => ["\u66F4\u65B0\u65F6\u95F4"]
                }} />, <TableHead className="w-[140px] text-left" v-slots={{
                  default: () => ["\u64CD\u4F5C"]
                }} />]
              }} />]
            }} />, <TableBody v-slots={{
              default: () => [chunks.value.map(chunk => <TableRow key={chunk.id} v-slots={{
                default: () => [<TableCell v-slots={{
                  default: () => [<input type="checkbox" checked={selectedIds.value.has(String(chunk.id))} onChange={() => toggleSelect(String(chunk.id))} />]
                }} />, <TableCell v-slots={{
                  default: () => [chunk.chunkIndex ?? "-"]
                }} />, <TableCell className="max-w-[360px] text-sm text-muted-foreground break-all" v-slots={{
                  default: () => [truncateText(chunk.content)]
                }} />, <TableCell v-slots={{
                  default: () => [<Badge variant={chunk.enabled === 1 ? "default" : "outline"} v-slots={{
                    default: () => [enabledLabel(chunk.enabled)]
                  }} />]
                }} />, <TableCell v-slots={{
                  default: () => [chunk.charCount ?? "-"]
                }} />, <TableCell v-slots={{
                  default: () => [chunk.tokenCount ?? "-"]
                }} />, <TableCell v-slots={{
                  default: () => [<RelativeTime value={chunk.updateTime} />]
                }} />, <TableCell className="text-right" v-slots={{
                  default: () => [<div class="flex justify-end gap-2">
                        <Button size="sm" variant="outline" onClick={() => setEditDialog({
                      open: true,
                      chunk
                    })} v-slots={{
                      default: () => [<PenSquare class="mr-0.1 h-4 w-4" />, "\u7F16\u8F91"]
                    }} />
                        <Button size="sm" variant="outline" onClick={() => handleToggleEnabled(chunk)} v-slots={{
                      default: () => [chunk.enabled === 1 ? "禁用" : "启用"]
                    }} />
                        <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive" onClick={() => setDeleteTarget(chunk)} v-slots={{
                      default: () => [<Trash2 class="mr-0.1 h-4 w-4" />, "\u5220\u9664"]
                    }} />
                      </div>]
                }} />]
              }} />)]
            }} />]
          }} />, pageData.value ? <div class="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm text-slate-500">
              <span>共 {pageData.value.total} 条</span>
              <div class="flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={() => setPageNo(prev => Math.max(1, prev - 1))} disabled={pageData.value.current <= 1} v-slots={{
                default: () => ["\u4E0A\u4E00\u9875"]
              }} />
                <span>
                  {pageData.value.current} / {pageData.value.pages}
                </span>
                <Button variant="outline" size="sm" onClick={() => setPageNo(prev => Math.min(pageData.value?.pages || 1, prev + 1))} disabled={pageData.value.current >= pageData.value.pages} v-slots={{
                default: () => ["\u4E0B\u4E00\u9875"]
              }} />
              </div>
            </div> : null]
        }} />]
      }} />

      <ChunkDialog mode="create" open={createOpen.value} onOpenChange={setCreateOpen} onSubmit={async payload => {
        if (!_params.docId) return;
        await createChunk(_params.docId, {
          content: payload.content,
          index: payload.index
        });
        toast.success("创建成功");
        setCreateOpen(false);
        await loadChunks(pageNo.value, enabledFilter.value);
      }} />

      <ChunkDialog mode="edit" open={editDialog.value.open} chunk={editDialog.value.chunk} onOpenChange={open => setEditDialog({
        open,
        chunk: open ? editDialog.value.chunk : null
      })} onSubmit={async payload => {
        if (!_params.docId || !editDialog.value.chunk) return;
        await updateChunk(_params.docId, String(editDialog.value.chunk.id), {
          content: payload.content
        });
        toast.success("更新成功");
        setEditDialog({
          open: false,
          chunk: null
        });
        await loadChunks(pageNo.value, enabledFilter.value);
      }} />

      <AlertDialog open={Boolean(deleteTarget.value)} onUpdate:open={open => !open ? setDeleteTarget(null) : null} v-slots={{
        default: () => [<AlertDialogContent v-slots={{
          default: () => [<AlertDialogHeader v-slots={{
            default: () => [<AlertDialogTitle v-slots={{
              default: () => ["\u786E\u8BA4\u5220\u9664\u5206\u5757\uFF1F"]
            }} />, <AlertDialogDescription v-slots={{
              default: () => ["\u8BE5\u5206\u5757\u5C06\u88AB\u5220\u9664\u4E14\u5411\u91CF\u4F1A\u6E05\u7406\u3002"]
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

    </div>;
  };
}, {
  name: "KnowledgeChunksPage",
  inheritAttrs: false,
  props: []
});
interface ChunkDialogProps {
  mode: "create" | "edit";
  open: boolean;
  chunk?: KnowledgeChunk | null;
  onOpenChange: (open: boolean) => void;
  onSubmit: (payload: {
    content: string;
    index?: number | null;
  }) => Promise<void>;
}
const ChunkDialog = defineComponent((componentProps: ChunkDialogProps, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  const content = shallowRef(""),
    setContent = refSetter(content);
  const chunkIndex = shallowRef<string>(""),
    setChunkIndex = refSetter(chunkIndex);
  const saving = shallowRef(false),
    setSaving = refSetter(saving);
  const handleSubmit = async () => {
    const trimmed = content.value.trim();
    if (!trimmed) {
      toast.error("请输入内容");
      return;
    }
    const indexValue = chunkIndex.value.trim() === "" ? null : Number(chunkIndex.value);
    if (chunkIndex.value.trim() !== "" && (Number.isNaN(indexValue) || !Number.isInteger(indexValue) || (indexValue as number) < 0)) {
      toast.error("序号必须为非负整数");
      return;
    }
    setSaving(true);
    try {
      await componentProps.onSubmit({
        content: trimmed,
        index: indexValue
      });
    } catch (error) {
      toast.error(getErrorMessage(error, componentProps.mode === "create" ? "创建失败" : "更新失败"));
      console.error(error);
    } finally {
      setSaving(false);
    }
  };
  watchEffectWithCleanup(() => {
    if (!componentProps.open) return;
    if (componentProps.mode === "edit") {
      setContent(componentProps.chunk?.content || "");
      setChunkIndex("");
      return;
    }
    setContent("");
    setChunkIndex("");
  }, () => [componentProps.open, componentProps.mode, componentProps.chunk]);
  return () => {
    return <Dialog open={componentProps.open} onUpdate:open={componentProps.onOpenChange} v-slots={{
      default: () => [<DialogContent className="sm:max-w-[760px] overflow-hidden flex flex-col max-h-[85vh]" onOpenAutoFocus={e => e.preventDefault()} onCloseAutoFocus={e => {
        e.preventDefault();
        requestAnimationFrame(() => (document.activeElement as HTMLElement)?.blur());
      }} v-slots={{
        default: () => [<DialogHeader v-slots={{
          default: () => [<DialogTitle v-slots={{
            default: () => [componentProps.mode === "create" ? "新建分块" : "编辑分块"]
          }} />, <DialogDescription v-slots={{
            default: () => ["\u624B\u52A8\u7EF4\u62A4\u5206\u5757\u5185\u5BB9"]
          }} />]
        }} />, <div class="flex flex-1 flex-col gap-4 overflow-y-auto px-2 pb-3 sidebar-scroll">
          {componentProps.mode === "create" && <div class="flex items-baseline gap-3 pt-1">
              <label class="shrink-0 text-sm font-medium">序号</label>
              <Input type="number" min={0} step={1} placeholder="0、1..." className="[appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none h-8 w-24" value={chunkIndex.value} onInput={e => setChunkIndex((e.target as HTMLInputElement).value)} />
              <span class="text-xs text-muted-foreground">留空则自动追加到末尾</span>
            </div>}
          <div class="flex min-h-0 flex-1 flex-col">
            <label class="text-sm font-medium">内容</label>
            <Textarea className="mt-2 flex-1 min-h-[280px] resize-none chunk-editor-textarea" value={content.value} onInput={event => setContent((event.target as HTMLInputElement).value)} />
          </div>
        </div>, <DialogFooter v-slots={{
          default: () => [<Button variant="outline" onClick={() => componentProps.onOpenChange(false)} disabled={saving.value} v-slots={{
            default: () => ["\u53D6\u6D88"]
          }} />, <Button onClick={handleSubmit} disabled={saving.value} v-slots={{
            default: () => [saving.value ? "保存中..." : "保存"]
          }} />]
        }} />]
      }} />]
    }} />;
  };
}, {
  name: "ChunkDialog",
  inheritAttrs: false,
  props: ["mode", "open", "chunk", "onOpenChange", "onSubmit"]
});
