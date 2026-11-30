import { refSetter, watchEffectWithCleanup } from "@/composables/component";
import { defineComponent, computed, shallowRef } from "vue";
import { Database, FileBarChart, FolderOpen, Layers, Pencil, Plus, RefreshCw, Trash2 } from "lucide-vue-next";
import { toast } from "vue-sonner";
import { useNavigate, useSearchParams } from "@/router/navigation";
import { Button } from "@/components/ui/button";
import { RelativeTime } from "@/components/RelativeTime";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type { KnowledgeBase, PageResult } from "@/services/knowledgeService";
import { deleteKnowledgeBase, getKnowledgeBasesPage, renameKnowledgeBase } from "@/services/knowledgeService";
import { CreateKnowledgeBaseDialog } from "@/components/admin/CreateKnowledgeBaseDialog";
import { getErrorMessage } from "@/utils/error";
import { cn } from "@/lib/utils";
const PAGE_SIZE = 10;
const STATS_PAGE_SIZE = 200;
export const KnowledgeListPage = defineComponent((componentProps: any, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const nameFromQuery = computed(() => searchParams.get("name") || "");
  const pageData = shallowRef<PageResult<KnowledgeBase> | null>(null),
    setPageData = refSetter(pageData);
  const loading = shallowRef(true),
    setLoading = refSetter(loading);
  const deleteTarget = shallowRef<KnowledgeBase | null>(null),
    setDeleteTarget = refSetter(deleteTarget);
  const createDialogOpen = shallowRef(false),
    setCreateDialogOpen = refSetter(createDialogOpen);
  const searchName = shallowRef(nameFromQuery.value),
    setSearchName = refSetter(searchName);
  const keyword = shallowRef(nameFromQuery.value),
    setKeyword = refSetter(keyword);
  const pageNo = shallowRef(1),
    setPageNo = refSetter(pageNo);
  const renameDialog = shallowRef<{
      open: boolean;
      kb: KnowledgeBase | null;
    }>({
      open: false,
      kb: null
    }),
    setRenameDialog = refSetter(renameDialog);
  const renameValue = shallowRef(""),
    setRenameValue = refSetter(renameValue);
  const stats = shallowRef({
      totalCount: 0,
      documentCount: 0,
      activeCount: 0,
      creatorCount: 0
    }),
    setStats = refSetter(stats);
  const statsLoading = shallowRef(true),
    setStatsLoading = refSetter(statsLoading);
  const statsRequestId = shallowRef(0);
  const knowledgeBases = computed(() => pageData.value?.records || []);
  const loadKnowledgeBases = async (current = pageNo.value, name = keyword.value) => {
    try {
      setLoading(true);
      const data = await getKnowledgeBasesPage(current, PAGE_SIZE, name || undefined);
      setPageData(data);
    } catch (error) {
      toast.error(getErrorMessage(error, "加载知识库列表失败"));
      console.error(error);
    } finally {
      setLoading(false);
    }
  };
  const loadStats = async (name = keyword.value) => {
    const requestId = ++statsRequestId.value;
    const normalized = name.trim();
    setStatsLoading(true);
    try {
      const firstPage = await getKnowledgeBasesPage(1, STATS_PAGE_SIZE, normalized || undefined);
      if (statsRequestId.value !== requestId) return;
      let documentTotal = 0;
      let activeTotal = 0;
      const creatorNames = new Set<string>();
      const addRecords = (records: KnowledgeBase[] = []) => {
        records.forEach(kb => {
          const docCount = kb.documentCount ?? 0;
          documentTotal += docCount;
          if (docCount > 0) {
            activeTotal += 1;
          }
          if (kb.createdBy) {
            creatorNames.add(kb.createdBy);
          }
        });
      };
      addRecords(firstPage.records || []);
      const totalCount = firstPage.total ?? (firstPage.records?.length || 0);
      const totalPages = firstPage.pages || Math.max(1, Math.ceil(totalCount / STATS_PAGE_SIZE));
      for (let page = 2; page <= totalPages; page += 1) {
        const nextPage = await getKnowledgeBasesPage(page, STATS_PAGE_SIZE, normalized || undefined);
        if (statsRequestId.value !== requestId) return;
        addRecords(nextPage.records || []);
      }
      if (statsRequestId.value !== requestId) return;
      setStats({
        totalCount,
        documentCount: documentTotal,
        activeCount: activeTotal,
        creatorCount: creatorNames.size
      });
    } catch (error) {
      if (statsRequestId.value !== requestId) return;
      console.error(error);
      setStats({
        totalCount: 0,
        documentCount: 0,
        activeCount: 0,
        creatorCount: 0
      });
    } finally {
      if (statsRequestId.value === requestId) {
        setStatsLoading(false);
      }
    }
  };
  const handleSearch = () => {
    setPageNo(1);
    setKeyword(searchName.value.trim());
  };
  const handleRefresh = () => {
    setPageNo(1);
    loadKnowledgeBases(1, keyword.value);
    loadStats(keyword.value);
  };
  const handleDelete = async () => {
    if (!deleteTarget.value) return;
    try {
      await deleteKnowledgeBase(deleteTarget.value.id);
      toast.success("删除成功");
      setDeleteTarget(null);
      setPageNo(1);
      await loadKnowledgeBases(1, keyword.value);
      await loadStats(keyword.value);
    } catch (error) {
      toast.error(getErrorMessage(error, "删除失败"));
      console.error(error);
    } finally {
      setDeleteTarget(null);
    }
  };
  const formatStatValue = (value: number) => {
    if (statsLoading.value) return "--";
    return value.toLocaleString("zh-CN");
  };
  const renderEmbeddingModel = (model?: string) => {
    if (!model) return "-";
    const parts = model.split("-");
    if (parts.length < 2) {
      return <span class="text-sm text-slate-700">{model}</span>;
    }
    const head = parts.slice(0, -1).join("-");
    const tail = parts[parts.length - 1];
    return <div class="flex flex-col text-xs text-slate-500">
        <span class="font-medium text-slate-700">{head}</span>
        <span>{tail}</span>
      </div>;
  };
  const getCollectionBadgeClass = (name?: string) => {
    const value = (name || "").toLowerCase();
    if (value.includes("biz")) {
      return "border-blue-200 bg-blue-50 text-blue-700";
    }
    if (value.includes("group")) {
      return "border-purple-200 bg-purple-50 text-purple-700";
    }
    return "border-slate-200 bg-slate-100 text-slate-600";
  };
  const handleRename = async () => {
    if (!renameDialog.value.kb) return;
    const nextName = renameValue.value.trim();
    if (!nextName) {
      toast.error("请输入知识库名称");
      return;
    }
    if (nextName === renameDialog.value.kb.name) {
      setRenameDialog({
        open: false,
        kb: null
      });
      return;
    }
    try {
      await renameKnowledgeBase(renameDialog.value.kb.id, nextName);
      toast.success("重命名成功");
      setRenameDialog({
        open: false,
        kb: null
      });
      await loadKnowledgeBases(pageNo.value, keyword.value);
    } catch (error) {
      toast.error(getErrorMessage(error, "重命名失败"));
      console.error(error);
    }
  };
  watchEffectWithCleanup(() => {
    loadKnowledgeBases();
  }, () => [loadKnowledgeBases]);
  watchEffectWithCleanup(() => {
    loadStats(keyword.value);
  }, () => [keyword.value, loadStats]);
  watchEffectWithCleanup(() => {
    const trimmed = nameFromQuery.value.trim();
    if (trimmed !== keyword.value) {
      setSearchName(trimmed);
      setKeyword(trimmed);
      setPageNo(1);
    }
  }, () => [nameFromQuery.value, keyword.value]);
  watchEffectWithCleanup(() => {
    if (renameDialog.value.open) {
      setRenameValue(renameDialog.value.kb?.name || "");
    }
  }, () => [renameDialog.value]);
  return () => {
    return <div class="admin-page">
      <div class="admin-page-header">
        <div>
          <h1 class="admin-page-title">知识库管理</h1>
          <p class="admin-page-subtitle">管理所有知识库及其文档</p>
        </div>
        <div class="admin-page-actions">
          <Input value={searchName.value} onInput={event => setSearchName((event.target as HTMLInputElement).value)} placeholder="搜索知识库名称" className="w-[220px]" />
          <Button variant="outline" onClick={handleSearch} v-slots={{
            default: () => ["\u641C\u7D22"]
          }} />
          <Button variant="outline" onClick={handleRefresh} v-slots={{
            default: () => [<RefreshCw class="w-4 h-4 mr-2" />, "\u5237\u65B0"]
          }} />
          <Button className="admin-primary-gradient" onClick={() => setCreateDialogOpen(true)} v-slots={{
            default: () => [<Plus class="w-4 h-4 mr-2" />, "\u65B0\u5EFA\u77E5\u8BC6\u5E93"]
          }} />
        </div>
      </div>

      <div class="admin-stat-grid">
        {[{
          label: "知识库",
          value: stats.value.totalCount,
          icon: Database,
          scope: "全部"
        }, {
          label: "文档数",
          value: stats.value.documentCount,
          icon: FileBarChart,
          scope: "全部"
        }, {
          label: "含文档知识库",
          value: stats.value.activeCount,
          icon: FolderOpen,
          scope: "全部"
        }, {
          label: "创建用户数",
          value: stats.value.creatorCount,
          icon: Layers,
          scope: "全部"
        }].map(item => {
          const Icon = item.icon;
          return <div key={item.label} class="admin-stat-card">
              <div class="flex items-center gap-3">
                <div class="admin-stat-icon">
                  <Icon class="h-5 w-5" />
                </div>
                <div>
                  <div class="admin-stat-label">{item.label}</div>
                  <div class="admin-stat-value">{formatStatValue(item.value)}</div>
                </div>
              </div>
              <span class="admin-stat-scope admin-stat-scope--stamp">{item.scope}</span>
            </div>;
        })}
      </div>

      <Card v-slots={{
        default: () => [<CardContent className="pt-6" v-slots={{
          default: () => [loading.value ? <div class="text-center py-8 text-muted-foreground">加载中...</div> : knowledgeBases.value.length === 0 ? <div class="text-center py-8 text-muted-foreground">
              暂无知识库，点击上方按钮创建
            </div> : <Table className="min-w-[980px]" v-slots={{
            default: () => [<TableHeader v-slots={{
              default: () => [<TableRow v-slots={{
                default: () => [<TableHead className="w-[200px]" v-slots={{
                  default: () => ["\u540D\u79F0"]
                }} />, <TableHead className="w-[180px]" v-slots={{
                  default: () => ["Embedding\u6A21\u578B"]
                }} />, <TableHead className="w-[220px]" v-slots={{
                  default: () => ["Collection"]
                }} />, <TableHead className="w-[90px]" v-slots={{
                  default: () => ["\u6587\u6863\u6570"]
                }} />, <TableHead className="w-[120px]" v-slots={{
                  default: () => ["\u8D1F\u8D23\u4EBA"]
                }} />, <TableHead className="w-[160px]" v-slots={{
                  default: () => ["\u521B\u5EFA\u65F6\u95F4"]
                }} />, <TableHead className="w-[160px]" v-slots={{
                  default: () => ["\u4FEE\u6539\u65F6\u95F4"]
                }} />, <TableHead className="w-[150px] text-left" v-slots={{
                  default: () => ["\u64CD\u4F5C"]
                }} />]
              }} />]
            }} />, <TableBody v-slots={{
              default: () => [knowledgeBases.value.map(kb => <TableRow key={kb.id} v-slots={{
                default: () => [<TableCell className="font-medium" v-slots={{
                  default: () => [<button type="button" class="admin-link max-w-[200px] truncate" onClick={() => navigate(`/admin/knowledge/${kb.id}`)}>
                        {kb.name}
                      </button>]
                }} />, <TableCell v-slots={{
                  default: () => [renderEmbeddingModel(kb.embeddingModel)]
                }} />, <TableCell v-slots={{
                  default: () => [kb.collectionName ? <Badge variant="outline" className={cn("px-3 py-1", getCollectionBadgeClass(kb.collectionName))} v-slots={{
                    default: () => [kb.collectionName]
                  }} /> : "-"]
                }} />, <TableCell v-slots={{
                  default: () => [kb.documentCount ?? "-"]
                }} />, <TableCell v-slots={{
                  default: () => [kb.createdBy || "-"]
                }} />, <TableCell v-slots={{
                  default: () => [<RelativeTime value={kb.createTime} />]
                }} />, <TableCell v-slots={{
                  default: () => [<RelativeTime value={kb.updateTime} />]
                }} />, <TableCell className="text-center" v-slots={{
                  default: () => [<div class="flex justify-center gap-2">
                        <Button variant="outline" size="sm" onClick={() => {
                      setRenameDialog({
                        open: true,
                        kb
                      });
                    }} v-slots={{
                      default: () => [<Pencil class="w-4 h-4 mr-0.1" />, "\u7F16\u8F91"]
                    }} />
                        <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive" onClick={() => setDeleteTarget(kb)} v-slots={{
                      default: () => [<Trash2 class="w-4 h-4 mr-0.1" />, "\u5220\u9664"]
                    }} />
                      </div>]
                }} />]
              }} />)]
            }} />]
          }} />]
        }} />]
      }} />

      {/* 删除确认对话框 */}
      <AlertDialog open={!!deleteTarget.value} onUpdate:open={() => setDeleteTarget(null)} v-slots={{
        default: () => [<AlertDialogContent v-slots={{
          default: () => [<AlertDialogHeader v-slots={{
            default: () => [<AlertDialogTitle v-slots={{
              default: () => ["\u786E\u8BA4\u5220\u9664"]
            }} />, <AlertDialogDescription v-slots={{
              default: () => ["\u77E5\u8BC6\u5E93\u5220\u9664\u540E\u5F53\u524D\u4E0D\u63D0\u4F9B\u6062\u590D\u5165\u53E3\u3002\u786E\u5B9A\u8981\u7EE7\u7EED\u5417\uFF1F"]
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

      <Dialog open={renameDialog.value.open} onUpdate:open={open => setRenameDialog({
        open,
        kb: open ? renameDialog.value.kb : null
      })} v-slots={{
        default: () => [<DialogContent className="sm:max-w-[420px]" onOpenAutoFocus={e => e.preventDefault()} onCloseAutoFocus={e => {
          e.preventDefault();
          requestAnimationFrame(() => (document.activeElement as HTMLElement)?.blur());
        }} v-slots={{
          default: () => [<DialogHeader v-slots={{
            default: () => [<DialogTitle v-slots={{
              default: () => ["\u91CD\u547D\u540D\u77E5\u8BC6\u5E93"]
            }} />, <DialogDescription v-slots={{
              default: () => ["\u4FEE\u6539\u77E5\u8BC6\u5E93\u540D\u79F0"]
            }} />]
          }} />, <div class="space-y-2">
            <label class="text-sm font-medium">名称</label>
            <Input value={renameValue.value} onInput={event => setRenameValue((event.target as HTMLInputElement).value)} />
          </div>, <DialogFooter v-slots={{
            default: () => [<Button variant="outline" onClick={() => setRenameDialog({
              open: false,
              kb: null
            })} v-slots={{
              default: () => ["\u53D6\u6D88"]
            }} />, <Button onClick={handleRename} v-slots={{
              default: () => ["\u4FDD\u5B58"]
            }} />]
          }} />]
        }} />]
      }} />

      {pageData.value ? <div class="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm text-slate-500">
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
        </div> : null}

      {/* 创建知识库对话框 */}
      <CreateKnowledgeBaseDialog open={createDialogOpen.value} onOpenChange={setCreateDialogOpen} onSuccess={() => {
        setPageNo(1);
        loadKnowledgeBases(1, keyword.value);
        loadStats(keyword.value);
      }} />
    </div>;
  };
}, {
  name: "KnowledgeListPage",
  inheritAttrs: false,
  props: []
});
