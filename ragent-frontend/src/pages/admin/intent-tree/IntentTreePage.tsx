import { refSetter, mountEffect, watchEffectWithCleanup } from "@/composables/component";
import { defineComponent, computed, shallowRef } from "vue";
import { ChevronDown, ChevronRight, Pencil, Plus, RefreshCw, Trash2 } from "lucide-vue-next";
import { toast } from "vue-sonner";
import { zodResolver } from "@/composables/useForm";
import { useForm } from "@/composables/useForm";
import * as z from "zod";
import { useSearchParams } from "@/router/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";
import type { KnowledgeBase } from "@/services/knowledgeService";
import { getKnowledgeBases } from "@/services/knowledgeService";
import { getErrorMessage } from "@/utils/error";
import type { IntentNodeCreatePayload, IntentNodeTree, IntentNodeUpdatePayload } from "@/services/intentTreeService";
import { createIntentNode, deleteIntentNode, getIntentTree, updateIntentNode } from "@/services/intentTreeService";
import KnowledgeBaseMultiSelect from "./KnowledgeBaseMultiSelect.vue";
const ROOT_PARENT = "__ROOT__";
const LEVEL_OPTIONS = [{
  value: 0,
  label: "DOMAIN",
  description: "顶层领域"
}, {
  value: 1,
  label: "CATEGORY",
  description: "业务分类"
}, {
  value: 2,
  label: "TOPIC",
  description: "具体主题"
}];
const KIND_OPTIONS = [{
  value: 0,
  label: "KB",
  description: "知识库检索"
}, {
  value: 1,
  label: "SYSTEM",
  description: "系统交互"
}, {
  value: 2,
  label: "MCP",
  description: "工具调用"
}];
const formSchema = z.object({
  name: z.string().min(1, "请输入节点名称").max(50, "名称不能超过50个字符"),
  intentCode: z.string().min(1, "请输入意图标识").max(80, "意图标识过长").regex(/^[a-zA-Z0-9_-]+$/, "仅支持字母、数字、-和_"),
  level: z.number(),
  kind: z.number(),
  parentCode: z.string().optional(),
  collectionNames: z.array(z.string()),
  mcpToolId: z.string().optional(),
  requireConfirm: z.boolean(),
  description: z.string().optional(),
  examplesText: z.string().optional(),
  topK: z.number().int().positive("TopK 必须大于 0").optional(),
  sortOrder: z.number().int().optional(),
  enabled: z.boolean(),
  promptSnippet: z.string().optional(),
  promptTemplate: z.string().optional()
});
type FormValues = z.infer<typeof formSchema>;
type TreeOption = {
  label: string;
  value: string;
  node: IntentNodeTree | null;
  depth: number;
};
const parseExamples = (value?: string | null) => {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    if (Array.isArray(parsed)) {
      return parsed.map(item => String(item)).filter(Boolean);
    }
  } catch {
    // Ignore parse errors and fall back to plain text parsing.
  }
  return value.split("\n").map(item => item.trim()).filter(Boolean);
};
const buildTreeOptions = (nodes: IntentNodeTree[], prefix = "", depth = 0, result: TreeOption[] = []) => {
  nodes.forEach(node => {
    const label = prefix ? `${prefix} > ${node.name}` : node.name;
    result.push({
      label,
      value: node.intentCode,
      node,
      depth
    });
    if (node.children && node.children.length > 0) {
      buildTreeOptions(node.children, label, depth + 1, result);
    }
  });
  return result;
};
const findNodeByCode = (nodes: IntentNodeTree[], code: string | null): IntentNodeTree | null => {
  if (!code) return null;
  for (const node of nodes) {
    if (node.intentCode === code) {
      return node;
    }
    if (node.children && node.children.length > 0) {
      const found = findNodeByCode(node.children, code);
      if (found) return found;
    }
  }
  return null;
};
const resolveCollections = (node: {
  collectionNames?: string[] | null;
  collectionName?: string | null;
}) => node.collectionNames?.length ? node.collectionNames : node.collectionName ? [node.collectionName] : [];
const resolveLevelLabel = (value?: number | null) => LEVEL_OPTIONS.find(option => option.value === (value ?? 0))?.label ?? "UNKNOWN";
const resolveKindLabel = (value?: number | null) => KIND_OPTIONS.find(option => option.value === (value ?? 0))?.label ?? "UNKNOWN";
const resolveKindBadge = (value?: number | null) => {
  const label = resolveKindLabel(value);
  if (label === "MCP") return "default";
  if (label === "SYSTEM") return "secondary";
  return "outline";
};
export const IntentTreePage = defineComponent((componentProps: any, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  const [searchParams] = useSearchParams();
  const tree = shallowRef<IntentNodeTree[]>([]),
    setTree = refSetter(tree);
  const loading = shallowRef(true),
    setLoading = refSetter(loading);
  const selectedCode = shallowRef<string | null>(null),
    setSelectedCode = refSetter(selectedCode);
  const expandedMap = shallowRef<Record<string, boolean>>({}),
    setExpandedMap = refSetter(expandedMap);
  const dialogOpen = shallowRef(false),
    setDialogOpen = refSetter(dialogOpen);
  const dialogMode = shallowRef<"create" | "edit">("create"),
    setDialogMode = refSetter(dialogMode);
  const dialogParent = shallowRef<IntentNodeTree | null>(null),
    setDialogParent = refSetter(dialogParent);
  const editingNode = shallowRef<IntentNodeTree | null>(null),
    setEditingNode = refSetter(editingNode);
  const deleteTarget = shallowRef<IntentNodeTree | null>(null),
    setDeleteTarget = refSetter(deleteTarget);
  const knowledgeBases = shallowRef<KnowledgeBase[]>([]),
    setKnowledgeBases = refSetter(knowledgeBases);
  const focusIntentCode = computed(() => searchParams.get("intentCode")?.trim() || null);
  const selectedNode = computed(() => findNodeByCode(tree.value, selectedCode.value));
  const treeOptions = computed(() => buildTreeOptions(tree.value));
  const knowledgeBaseNameMap = computed(() => new Map(knowledgeBases.value.map(kb => [kb.collectionName, kb.name])));
  const loadTree = async () => {
    setLoading(true);
    try {
      const data = await getIntentTree();
      setTree(data || []);
      setSelectedCode(prev => {
        if (focusIntentCode.value && findNodeByCode(data || [], focusIntentCode.value)) {
          return focusIntentCode.value;
        }
        if (prev && findNodeByCode(data || [], prev)) {
          return prev;
        }
        return data?.[0]?.intentCode ?? null;
      });
    } catch (error) {
      toast.error(getErrorMessage(error, "加载意图树失败"));
      console.error(error);
    } finally {
      setLoading(false);
    }
  };
  const loadKnowledgeBases = async () => {
    try {
      const data = await getKnowledgeBases();
      setKnowledgeBases(data);
    } catch (error) {
      console.error(error);
    }
  };
  const handleRefresh = () => {
    loadTree();
  };
  const openCreateDialog = (parent?: IntentNodeTree | null) => {
    setDialogMode("create");
    setDialogParent(parent ?? null);
    setEditingNode(null);
    setDialogOpen(true);
  };
  const openEditDialog = (node: IntentNodeTree) => {
    setDialogMode("edit");
    setEditingNode(node);
    setDialogParent(null);
    setDialogOpen(true);
  };
  const handleDelete = async () => {
    if (!deleteTarget.value) return;
    try {
      await deleteIntentNode(deleteTarget.value.id);
      toast.success("删除成功");
      await loadTree();
    } catch (error) {
      toast.error(getErrorMessage(error, "删除失败"));
      console.error(error);
    } finally {
      setDeleteTarget(null);
    }
  };
  const handleCreate = async (payload: IntentNodeCreatePayload) => {
    await createIntentNode(payload);
    toast.success("创建成功");
    await loadTree();
  };
  const handleUpdate = async (id: number, payload: IntentNodeUpdatePayload) => {
    await updateIntentNode(id, payload);
    toast.success("更新成功");
    await loadTree();
  };
  const renderNode = (node: IntentNodeTree, depth = 0) => {
    const hasChildren = Boolean(node.children && node.children.length > 0);
    const isExpanded = expandedMap.value[node.intentCode] ?? true;
    const isSelected = selectedCode.value === node.intentCode;
    return <div key={node.intentCode}>
          <div class={cn("group flex cursor-pointer items-center justify-between rounded-xl px-3 py-2 transition-colors", isSelected ? "bg-slate-100 text-slate-900" : "hover:bg-slate-50")} style={{
        paddingLeft: `${depth * 16 + 12}px`
      }} onClick={() => setSelectedCode(node.intentCode)}>
            <div class="flex items-center gap-2">
              {hasChildren ? <button type="button" class="flex h-5 w-5 items-center justify-center rounded-md text-muted-foreground hover:text-foreground" onClick={event => {
            event.stopPropagation();
            setExpandedMap(prev => ({
              ...prev,
              [node.intentCode]: !isExpanded
            }));
          }} aria-label={isExpanded ? "收起节点" : "展开节点"}>
                    {isExpanded ? <ChevronDown class="h-4 w-4" /> : <ChevronRight class="h-4 w-4" />}
                  </button> : <span class="h-5 w-5" />}
              <div class="flex items-center gap-2">
                <span class="text-sm font-medium text-foreground">{node.name}</span>
                <Badge variant="outline" v-slots={{
              default: () => [resolveLevelLabel(node.level)]
            }} />
                <Badge variant={resolveKindBadge(node.kind)} v-slots={{
              default: () => [resolveKindLabel(node.kind)]
            }} />
              </div>
            </div>
            <div class="hidden items-center gap-2 text-xs text-muted-foreground group-hover:flex">
              <span class="truncate">{node.intentCode}</span>
            </div>
          </div>
          {hasChildren && isExpanded ? node.children?.map(child => renderNode(child, depth + 1)) : null}
        </div>;
  };
  mountEffect(() => {
    loadTree();
    loadKnowledgeBases();
  }); // eslint-disable-line react-hooks/exhaustive-deps

  watchEffectWithCleanup(() => {
    if (!focusIntentCode.value) return;
    if (findNodeByCode(tree.value, focusIntentCode.value)) {
      setSelectedCode(focusIntentCode.value);
    }
  }, () => [focusIntentCode.value, tree.value]);
  return () => {
    const node = selectedNode.value;
    return <div class="admin-page">
        <div class="admin-page-header">
          <div>
            <h1 class="admin-page-title">意图树配置</h1>
            <p class="admin-page-subtitle">配置意图层级、类型和节点关系</p>
          </div>
          <div class="admin-page-actions">
            <Button variant="outline" onClick={handleRefresh} v-slots={{
            default: () => [<RefreshCw class="mr-2 h-4 w-4" />, "\u5237\u65B0"]
          }} />
            <Button className="admin-primary-gradient" onClick={() => openCreateDialog(null)} v-slots={{
            default: () => [<Plus class="mr-2 h-4 w-4" />, "\u65B0\u5EFA\u6839\u8282\u70B9"]
          }} />
          </div>
        </div>

        <div class="grid gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
          <Card v-slots={{
          default: () => [<CardHeader v-slots={{
            default: () => [<CardTitle v-slots={{
              default: () => ["\u610F\u56FE\u6811\u7ED3\u6784"]
            }} />, <CardDescription v-slots={{
              default: () => ["\u70B9\u51FB\u8282\u70B9\u67E5\u770B\u8BE6\u60C5\u6216\u8FDB\u884C\u7F16\u8F91"]
            }} />]
          }} />, <CardContent className="space-y-2" v-slots={{
            default: () => [loading.value ? <div class="py-10 text-center text-muted-foreground">加载中...</div> : tree.value.length === 0 ? <div class="py-10 text-center text-muted-foreground">暂无节点，请先创建</div> : tree.value.map(node => renderNode(node))]
          }} />]
        }} />

          <Card v-slots={{
          default: () => [<CardHeader v-slots={{
            default: () => [<CardTitle v-slots={{
              default: () => ["\u8282\u70B9\u8BE6\u60C5"]
            }} />, <CardDescription v-slots={{
              default: () => ["\u67E5\u770B\u5E76\u7BA1\u7406\u5F53\u524D\u9009\u62E9\u7684\u8282\u70B9"]
            }} />]
          }} />, <CardContent v-slots={{
            default: () => [!node ? <div class="py-10 text-center text-muted-foreground">请选择左侧节点</div> : <div class="space-y-4">
                    <div class="flex items-start justify-between gap-3">
                      <div>
                        <div class="flex items-center gap-2">
                          <h2 class="text-lg font-semibold text-foreground">{node.name}</h2>
                          <Badge variant="outline" v-slots={{
                      default: () => [resolveLevelLabel(node.level)]
                    }} />
                          <Badge variant={resolveKindBadge(node.kind)} v-slots={{
                      default: () => [resolveKindLabel(node.kind)]
                    }} />
                          <Badge variant={node.enabled === 0 ? "secondary" : "default"} v-slots={{
                      default: () => [node.enabled === 0 ? "停用" : "启用"]
                    }} />
                        </div>
                        <p class="mt-1 text-xs text-muted-foreground">{node.intentCode}</p>
                      </div>
                      <div class="flex flex-col gap-2">
                        <Button size="sm" onClick={() => openCreateDialog(node)} v-slots={{
                    default: () => [<Plus class="mr-2 h-4 w-4" />, "\u65B0\u5EFA\u5B50\u8282\u70B9"]
                  }} />
                        <Button size="sm" variant="outline" onClick={() => openEditDialog(node)} v-slots={{
                    default: () => [<Pencil class="mr-2 h-4 w-4" />, "\u7F16\u8F91\u8282\u70B9"]
                  }} />
                        <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive" onClick={() => setDeleteTarget(node)} v-slots={{
                    default: () => [<Trash2 class="mr-2 h-4 w-4" />, "\u5220\u9664\u8282\u70B9"]
                  }} />
                      </div>
                    </div>

                    <div class="space-y-2 text-sm">
                      <div class="flex items-center justify-between">
                        <span class="text-muted-foreground">父节点</span>
                        <span>{node.parentCode || "ROOT"}</span>
                      </div>
                      <div class="flex items-center justify-between">
                        <span class="text-muted-foreground">排序</span>
                        <span>{node.sortOrder ?? 0}</span>
                      </div>
                      <div class="flex items-start justify-between gap-3">
                        <span class="shrink-0 text-muted-foreground">知识库</span>
                        {resolveCollections(node).length === 0 ? <span class="text-muted-foreground">-</span> : <div class="flex max-w-[75%] flex-wrap justify-end gap-1">
                            {resolveCollections(node).map(collectionName => <Badge key={collectionName} variant="secondary" className="max-w-[12rem] truncate font-normal" title={collectionName} v-slots={{
                      default: () => [knowledgeBaseNameMap.value.get(collectionName) || collectionName]
                    }} />)}
                          </div>}
                      </div>
                      <div class="flex items-center justify-between">
                        <span class="text-muted-foreground">节点 TopK</span>
                        <span>{node.topK ?? "默认（全局）"}</span>
                      </div>
                    </div>

                    <div>
                      <p class="text-sm font-medium">描述</p>
                      <p class="mt-1 text-sm text-muted-foreground">
                        {node.description || "暂无描述"}
                      </p>
                    </div>

                    <div>
                      <p class="text-sm font-medium">示例问题</p>
                      <div class="mt-2 flex flex-wrap gap-2">
                        {(() => {
                    const examples = parseExamples(node.examples);
                    if (examples.length === 0) {
                      return <span class="text-sm text-muted-foreground">暂无示例</span>;
                    }
                    return examples.map(item => <Badge key={item} variant="secondary" v-slots={{
                      default: () => [item]
                    }} />);
                  })()}
                      </div>
                    </div>
                  </div>]
          }} />]
        }} />
        </div>

        <IntentNodeDialog open={dialogOpen.value} mode={dialogMode.value} parentNode={dialogParent.value} node={editingNode.value} knowledgeBases={knowledgeBases.value} treeOptions={treeOptions.value} onOpenChange={setDialogOpen} onCreate={handleCreate} onUpdate={handleUpdate} />

        <AlertDialog open={Boolean(deleteTarget.value)} onUpdate:open={open => !open ? setDeleteTarget(null) : null} v-slots={{
        default: () => [<AlertDialogContent v-slots={{
          default: () => [<AlertDialogHeader v-slots={{
            default: () => [<AlertDialogTitle v-slots={{
              default: () => ["\u786E\u8BA4\u5220\u9664\u8282\u70B9\uFF1F"]
            }} />, <AlertDialogDescription v-slots={{
              default: () => ["\u8282\u70B9 [", deleteTarget.value?.name, "] \u5C06\u88AB\u6C38\u4E45\u5220\u9664\uFF0C\u65E0\u6CD5\u6062\u590D\u3002"]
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
  name: "IntentTreePage",
  inheritAttrs: false,
  props: []
});
interface IntentNodeDialogProps {
  open: boolean;
  mode: "create" | "edit";
  parentNode: IntentNodeTree | null;
  node: IntentNodeTree | null;
  treeOptions: TreeOption[];
  knowledgeBases: KnowledgeBase[];
  onOpenChange: (open: boolean) => void;
  onCreate: (payload: IntentNodeCreatePayload) => Promise<void>;
  onUpdate: (id: number, payload: IntentNodeUpdatePayload) => Promise<void>;
}
const IntentNodeDialog = defineComponent((componentProps: IntentNodeDialogProps, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  const saving = shallowRef(false),
    setSaving = refSetter(saving);
  const resolvedDefaults = computed<FormValues>(() => {
    if (componentProps.mode === "edit" && componentProps.node) {
      return {
        name: componentProps.node.name || "",
        intentCode: componentProps.node.intentCode || "",
        level: componentProps.node.level ?? 0,
        kind: componentProps.node.kind ?? 0,
        parentCode: componentProps.node.parentCode || ROOT_PARENT,
        collectionNames: componentProps.node.collectionNames?.length ? componentProps.node.collectionNames : componentProps.node.collectionName ? [componentProps.node.collectionName] : [],
        mcpToolId: componentProps.node.mcpToolId || "",
        requireConfirm: componentProps.node.requireConfirm === 1,
        description: componentProps.node.description || "",
        examplesText: parseExamples(componentProps.node.examples).join("\n"),
        topK: componentProps.node.topK ?? undefined,
        sortOrder: componentProps.node.sortOrder ?? 0,
        enabled: componentProps.node.enabled !== 0,
        promptSnippet: componentProps.node.promptSnippet || "",
        promptTemplate: componentProps.node.promptTemplate || ""
      };
    }
    const nextLevel = componentProps.parentNode ? Math.min((componentProps.parentNode.level ?? 0) + 1, 2) : 0;
    const parentKind = componentProps.parentNode?.kind ?? 0;
    return {
      name: "",
      intentCode: "",
      level: nextLevel,
      kind: parentKind,
      parentCode: componentProps.parentNode?.intentCode || ROOT_PARENT,
      collectionNames: [],
      mcpToolId: "",
      requireConfirm: false,
      description: "",
      examplesText: "",
      topK: undefined,
      sortOrder: 0,
      enabled: true,
      promptSnippet: "",
      promptTemplate: ""
    };
  });
  const form = computed(() => useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: resolvedDefaults.value
  }));
  const parentOptions = computed(() => {
    const editing = componentProps.node;
    const filtered = componentProps.mode === "edit" && editing ? componentProps.treeOptions.filter(item => item.value !== editing.intentCode) : componentProps.treeOptions;
    const rootOption: TreeOption = {
      label: "ROOT",
      value: ROOT_PARENT,
      node: null,
      depth: 0
    };
    return [rootOption, ...filtered];
  });
  const handleSubmit = async (values: FormValues) => {
    const parentCode = values.parentCode === ROOT_PARENT ? null : values.parentCode || null;
    const examples = values.examplesText ? values.examplesText.split("\n").map(item => item.trim()).filter(Boolean) : [];
    if (values.kind === 0 && values.level === 2 && values.collectionNames.length === 0) {
      form.value.setError("collectionNames", {
        message: "TOPIC 节点请至少选择一个知识库"
      });
      return;
    }
    if (values.kind === 2 && !values.mcpToolId?.trim()) {
      form.value.setError("mcpToolId", {
        message: "MCP节点必须填写工具ID"
      });
      return;
    }

    // 非 MCP 节点回落 0，与后端 normalizeRequireConfirm 同口径
    const requireConfirm = values.kind === 2 && values.requireConfirm ? 1 : 0;
    setSaving(true);
    try {
      if (componentProps.mode === "create") {
        const payload: IntentNodeCreatePayload = {
          collectionNames: values.kind === 0 ? values.collectionNames : [],
          intentCode: values.intentCode.trim(),
          name: values.name.trim(),
          level: values.level,
          parentCode,
          description: values.description?.trim() || undefined,
          examples: examples.length > 0 ? examples : undefined,
          kind: values.kind,
          topK: values.topK ?? undefined,
          sortOrder: values.sortOrder ?? 0,
          enabled: values.enabled ? 1 : 0,
          mcpToolId: values.kind === 2 ? values.mcpToolId?.trim() || undefined : undefined,
          requireConfirm,
          promptSnippet: values.kind === 2 ? undefined : values.promptSnippet?.trim() || undefined,
          promptTemplate: values.kind === 2 ? undefined : values.promptTemplate?.trim() || undefined
        };
        await componentProps.onCreate(payload);
      } else if (componentProps.node) {
        const payload: IntentNodeUpdatePayload = {
          name: values.name.trim(),
          level: values.level,
          parentCode,
          description: values.description?.trim() || undefined,
          examples: examples.length > 0 ? examples : undefined,
          collectionNames: values.kind === 0 ? values.collectionNames : [],
          mcpToolId: values.kind === 2 ? values.mcpToolId?.trim() || undefined : undefined,
          requireConfirm,
          kind: values.kind,
          topK: values.topK ?? undefined,
          sortOrder: values.sortOrder ?? 0,
          enabled: values.enabled ? 1 : 0,
          promptSnippet: values.kind === 2 ? undefined : values.promptSnippet?.trim() || undefined,
          promptTemplate: values.kind === 2 ? undefined : values.promptTemplate?.trim() || undefined
        };
        await componentProps.onUpdate(componentProps.node.id, payload);
      }
      componentProps.onOpenChange(false);
    } catch (error) {
      console.error(error);
      toast.error(getErrorMessage(error, componentProps.mode === "create" ? "创建失败" : "更新失败"));
    } finally {
      setSaving(false);
    }
  };
  const kind = computed(() => form.value.watch("kind"));
  watchEffectWithCleanup(() => {
    if (componentProps.open) {
      form.value.reset(resolvedDefaults.value);
    }
  }, () => [componentProps.open, resolvedDefaults.value, form.value]);
  return () => {
    return <Dialog open={componentProps.open} onUpdate:open={componentProps.onOpenChange} v-slots={{
      default: () => [<DialogContent className="max-h-[85vh] overflow-y-auto sidebar-scroll sm:max-w-[640px]" v-slots={{
        default: () => [<DialogHeader v-slots={{
          default: () => [<DialogTitle v-slots={{
            default: () => [componentProps.mode === "create" ? "新建意图节点" : "编辑意图节点"]
          }} />, <DialogDescription v-slots={{
            default: () => [componentProps.mode === "create" ? "配置意图节点的层级、类型与描述信息" : "更新节点基础信息"]
          }} />]
        }} />, <Form {...form.value} v-slots={{
          default: () => [<form class="space-y-4" onSubmit={form.value.handleSubmit(handleSubmit)}>
              <div class="grid gap-4 md:grid-cols-2">
                <FormField control={form.value.control} name="name" render={({
                field
              }) => <FormItem v-slots={{
                default: () => [<FormLabel v-slots={{
                  default: () => ["\u8282\u70B9\u540D\u79F0"]
                }} />, <FormControl v-slots={{
                  default: () => [<Input placeholder="例如：OA系统" {...field} />]
                }} />, <FormMessage />]
              }} />} />

                <FormField control={form.value.control} name="intentCode" render={({
                field
              }) => <FormItem v-slots={{
                default: () => [<FormLabel v-slots={{
                  default: () => ["\u610F\u56FE\u6807\u8BC6"]
                }} />, <FormControl v-slots={{
                  default: () => [<Input placeholder="例如：biz-oa" {...field} disabled={componentProps.mode === "edit"} />]
                }} />, <FormMessage />]
              }} />} />
              </div>

              <div class="grid gap-4 md:grid-cols-2">
                <FormField control={form.value.control} name="level" render={({
                field
              }) => <FormItem v-slots={{
                default: () => [<FormLabel v-slots={{
                  default: () => ["\u5C42\u7EA7"]
                }} />, <Select modelValue={String(field.value)} onUpdate:modelValue={value => field.onChange(Number(value))} v-slots={{
                  default: () => [<FormControl v-slots={{
                    default: () => [<SelectTrigger v-slots={{
                      default: () => [<SelectValue placeholder="选择层级" />]
                    }} />]
                  }} />, <SelectContent v-slots={{
                    default: () => [LEVEL_OPTIONS.map(option => <SelectItem key={option.value} value={String(option.value)} v-slots={{
                      default: () => [option.label, " - ", option.description]
                    }} />)]
                  }} />]
                }} />, <FormMessage />]
              }} />} />

                <FormField control={form.value.control} name="kind" render={({
                field
              }) => <FormItem v-slots={{
                default: () => [<FormLabel v-slots={{
                  default: () => ["\u7C7B\u578B"]
                }} />, <Select modelValue={String(field.value)} onUpdate:modelValue={value => field.onChange(Number(value))} v-slots={{
                  default: () => [<FormControl v-slots={{
                    default: () => [<SelectTrigger v-slots={{
                      default: () => [<SelectValue placeholder="选择类型" />]
                    }} />]
                  }} />, <SelectContent v-slots={{
                    default: () => [KIND_OPTIONS.map(option => <SelectItem key={option.value} value={String(option.value)} v-slots={{
                      default: () => [option.label, " - ", option.description]
                    }} />)]
                  }} />]
                }} />, <FormMessage />]
              }} />} />
              </div>

              <FormField control={form.value.control} name="parentCode" render={({
              field
            }) => <FormItem v-slots={{
              default: () => [<FormLabel v-slots={{
                default: () => ["\u7236\u8282\u70B9"]
              }} />, <Select modelValue={field.value || ROOT_PARENT} onUpdate:modelValue={field.onChange} v-slots={{
                default: () => [<FormControl v-slots={{
                  default: () => [<SelectTrigger v-slots={{
                    default: () => [<SelectValue placeholder="选择父节点" />]
                  }} />]
                }} />, <SelectContent v-slots={{
                  default: () => [parentOptions.value.map(option => <SelectItem key={option.value} value={option.value} v-slots={{
                    default: () => [option.label]
                  }} />)]
                }} />]
              }} />, <FormMessage />]
            }} />} />

              {kind.value === 0 && <FormField control={form.value.control} name="collectionNames" render={({
              field
            }) => <FormItem v-slots={{
              default: () => [<FormLabel v-slots={{
                default: () => ["\u77E5\u8BC6\u5E93", form.value.watch("level") === 2 ? "（至少选择一个）" : "（可选）"]
              }} />, <FormControl v-slots={{
                default: () => [<KnowledgeBaseMultiSelect knowledgeBases={componentProps.knowledgeBases} value={field.value} onChange={field.onChange} />]
              }} />, <FormDescription v-slots={{
                default: () => ["\u53EF\u9009\u62E9\u591A\u4E2A\u77E5\u8BC6\u5E93\uFF0C\u68C0\u7D22\u65F6\u7EDF\u4E00\u6392\u5E8F\uFF0C\u8282\u70B9 TopK \u4E3A\u603B\u8FD4\u56DE\u4E0A\u9650"]
              }} />, <FormMessage />]
            }} />} />}

              {kind.value === 2 && <FormField control={form.value.control} name="mcpToolId" render={({
              field
            }) => <FormItem v-slots={{
              default: () => [<FormLabel v-slots={{
                default: () => ["MCP \u5DE5\u5177ID\uFF08\u5FC5\u586B\uFF09"]
              }} />, <FormControl v-slots={{
                default: () => [<Input placeholder="例如：sales_query" {...field} />]
              }} />, <FormMessage />]
            }} />} />}

              {kind.value === 2 && <FormField control={form.value.control} name="requireConfirm" render={({
              field
            }) => <FormItem v-slots={{
              default: () => [<div class="flex items-center gap-2">
                              <FormControl v-slots={{
                  default: () => [<Checkbox modelValue={field.value} onUpdate:modelValue={value => field.onChange(value === true)} />]
                }} />
                              <FormLabel className="!m-0" v-slots={{
                  default: () => ["\u6267\u884C\u524D\u9700\u8981\u7528\u6237\u786E\u8BA4"]
                }} />
                            </div>, <FormDescription v-slots={{
                default: () => ["\u52FE\u4E0A\u4E4B\u540E\uFF0C\u52A9\u624B\u8C03\u7528\u8FD9\u4E2A\u5DE5\u5177\u524D\u4F1A\u5148\u505C\u4E0B\u6765\uFF0C\u628A\u5DE5\u5177\u540D\u548C\u53C2\u6570\u4EA4\u7ED9\u7528\u6237\u70B9\u5934\u3002\u8BF7\u5047\u3001\u9000\u6B3E\u4E00\u7C7B\u4F1A\u771F\u6B63\u6539\u6570\u636E\u7684\u5DE5\u5177\u5EFA\u8BAE\u52FE\u4E0A"]
              }} />, <FormMessage />]
            }} />} />}

              <details class="rounded-lg border px-4 py-3" open>
                <summary class="cursor-pointer text-sm font-medium text-foreground">
                  描述与示例
                </summary>
                <div class="mt-3 space-y-4">
                  <FormField control={form.value.control} name="description" render={({
                  field
                }) => <FormItem v-slots={{
                  default: () => [<FormLabel v-slots={{
                    default: () => ["\u63CF\u8FF0"]
                  }} />, <FormControl v-slots={{
                    default: () => [<Textarea placeholder="节点的语义说明与说明场景" {...field} />]
                  }} />, <FormMessage />]
                }} />} />

                  <FormField control={form.value.control} name="examplesText" render={({
                  field
                }) => <FormItem v-slots={{
                  default: () => [<FormLabel v-slots={{
                    default: () => ["\u793A\u4F8B\u95EE\u9898"]
                  }} />, <FormControl v-slots={{
                    default: () => [<Textarea placeholder="每行一个示例问题" {...field} />]
                  }} />, <FormMessage />]
                }} />} />
                </div>
              </details>

              {kind.value !== 2 && <details class="rounded-lg border px-4 py-3">
                  <summary class="cursor-pointer text-sm font-medium text-foreground">
                    Prompt 配置
                  </summary>
                  <div class="mt-3 space-y-4">
                    <FormField control={form.value.control} name="promptSnippet" render={({
                  field
                }) => <FormItem v-slots={{
                  default: () => [<FormLabel v-slots={{
                    default: () => ["\u77ED\u89C4\u5219\u7247\u6BB5\uFF08\u53EF\u9009\uFF09"]
                  }} />, <FormControl v-slots={{
                    default: () => [<Textarea rows={3} placeholder="多意图场景下的特定规则，会添加到整体提示词中" {...field} />]
                  }} />, <FormMessage />]
                }} />} />

                  <FormField control={form.value.control} name="promptTemplate" render={({
                  field
                }) => <FormItem v-slots={{
                  default: () => [<FormLabel v-slots={{
                    default: () => ["Prompt\u6A21\u677F\uFF08\u53EF\u9009\uFF09"]
                  }} />, <FormControl v-slots={{
                    default: () => [<Textarea rows={4} placeholder="场景用的完整 Prompt 模板" {...field} />]
                  }} />, <FormMessage />]
                }} />} />
                </div>
              </details>}

              <details class="rounded-lg border px-4 py-3">
                <summary class="cursor-pointer text-sm font-medium text-foreground">
                  高级设置
                </summary>
                <div class="mt-3 grid gap-4 md:grid-cols-2">
                  <FormField control={form.value.control} name="topK" render={({
                  field
                }) => <FormItem v-slots={{
                  default: () => [<FormLabel v-slots={{
                    default: () => ["\u8282\u70B9 TopK\uFF08\u53EF\u9009\uFF09"]
                  }} />, <FormControl v-slots={{
                    default: () => [<Input type="number" min={1} placeholder="留空则使用全局 TopK" value={field.value ?? ""} onInput={event => {
                      const nextValue = (event.target as HTMLInputElement).value;
                      field.onChange(nextValue === "" ? undefined : Number(nextValue));
                    }} />]
                  }} />, <FormMessage />]
                }} />} />

                  <FormField control={form.value.control} name="sortOrder" render={({
                  field
                }) => <FormItem v-slots={{
                  default: () => [<FormLabel v-slots={{
                    default: () => ["\u6392\u5E8F"]
                  }} />, <FormControl v-slots={{
                    default: () => [<Input type="number" value={field.value ?? ""} onInput={event => {
                      const nextValue = (event.target as HTMLInputElement).value;
                      field.onChange(nextValue === "" ? undefined : Number(nextValue));
                    }} />]
                  }} />, <FormMessage />]
                }} />} />

                  <FormField control={form.value.control} name="enabled" render={({
                  field
                }) => <FormItem className="flex flex-col justify-end" v-slots={{
                  default: () => [<div class="flex items-center gap-2">
                              <FormControl v-slots={{
                      default: () => [<Checkbox modelValue={field.value} onUpdate:modelValue={value => field.onChange(Boolean(value))} />]
                    }} />
                              <FormLabel v-slots={{
                      default: () => ["\u542F\u7528\u8282\u70B9"]
                    }} />
                            </div>, <FormMessage />]
                }} />} />
                </div>
              </details>

              <DialogFooter v-slots={{
              default: () => [<Button type="button" variant="outline" onClick={() => componentProps.onOpenChange(false)} disabled={saving.value} v-slots={{
                default: () => ["\u53D6\u6D88"]
              }} />, <Button type="submit" disabled={saving.value} v-slots={{
                default: () => [saving.value ? componentProps.mode === "create" ? "创建中..." : "保存中..." : componentProps.mode === "create" ? "创建" : "保存"]
              }} />]
            }} />
            </form>]
        }} />]
      }} />]
    }} />;
  };
}, {
  name: "IntentNodeDialog",
  inheritAttrs: false,
  props: ["open", "mode", "parentNode", "node", "treeOptions", "knowledgeBases", "onOpenChange", "onCreate", "onUpdate"]
});
