import { refSetter, mountEffect, watchEffectWithCleanup } from "@/composables/component";
import { defineComponent, computed, shallowRef } from "vue";
import { useNavigate, useParams, useSearchParams } from "@/router/navigation";
import { zodResolver } from "@/composables/useForm";
import { useForm } from "@/composables/useForm";
import * as z from "zod";
import { toast } from "vue-sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { getIntentTree, updateIntentNode, type IntentNodeTree, type IntentNodeUpdatePayload } from "@/services/intentTreeService";
import type { KnowledgeBase } from "@/services/knowledgeService";
import { getKnowledgeBases } from "@/services/knowledgeService";
import { getErrorMessage } from "@/utils/error";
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
  intentCode: z.string().min(1, "意图标识不能为空"),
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
type FlatIntentNode = {
  id: number;
  intentCode: string;
  name: string;
  level: number;
  kind: number;
  parentCode?: string | null;
  description?: string | null;
  examples?: string | null;
  collectionName?: string | null;
  collectionNames?: string[] | null;
  mcpToolId?: string | null;
  requireConfirm: number;
  topK?: number | null;
  enabled: number;
  sortOrder: number;
  promptSnippet?: string | null;
  promptTemplate?: string | null;
  pathText: string;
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
const flattenIntentTree = (nodes: IntentNodeTree[], parentPath: string[] = []): FlatIntentNode[] => {
  const result: FlatIntentNode[] = [];
  nodes.forEach(node => {
    const currentPath = [...parentPath, node.name];
    const children = node.children || [];
    result.push({
      id: node.id,
      intentCode: node.intentCode,
      name: node.name,
      level: node.level ?? 0,
      kind: node.kind ?? 0,
      parentCode: node.parentCode,
      description: node.description,
      examples: node.examples,
      collectionName: node.collectionName,
      collectionNames: node.collectionNames,
      mcpToolId: node.mcpToolId,
      requireConfirm: node.requireConfirm === 1 ? 1 : 0,
      topK: node.topK,
      enabled: node.enabled === 0 ? 0 : 1,
      sortOrder: node.sortOrder ?? 0,
      promptSnippet: node.promptSnippet,
      promptTemplate: node.promptTemplate,
      pathText: currentPath.join(" > ")
    });
    result.push(...flattenIntentTree(children, currentPath));
  });
  return result;
};
const emptyDefaults: FormValues = {
  name: "",
  intentCode: "",
  level: 0,
  kind: 0,
  parentCode: ROOT_PARENT,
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
export const IntentEditPage = defineComponent((componentProps: any, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  const navigate = useNavigate();
  const _params = useParams<{
    id: string;
  }>();
  const [searchParams] = useSearchParams();
  const tree = shallowRef<IntentNodeTree[]>([]),
    setTree = refSetter(tree);
  const knowledgeBases = shallowRef<KnowledgeBase[]>([]),
    setKnowledgeBases = refSetter(knowledgeBases);
  const loading = shallowRef(true),
    setLoading = refSetter(loading);
  const saving = shallowRef(false),
    setSaving = refSetter(saving);
  const returnTo = computed(() => {
    const from = searchParams.get("from") || "";
    if (from.startsWith("/admin/")) {
      return from;
    }
    return "/admin/intent-list";
  });
  const rows = computed(() => flattenIntentTree(tree.value));
  const currentNode = computed(() => {
    if (!_params.id) return null;
    return rows.value.find(row => String(row.id) === _params.id) || null;
  });
  const excludedCodes = computed(() => {
    if (!currentNode.value) return new Set<string>();
    const childrenMap = new Map<string, string[]>();
    rows.value.forEach(row => {
      if (!row.parentCode) return;
      const next = childrenMap.get(row.parentCode) || [];
      next.push(row.intentCode);
      childrenMap.set(row.parentCode, next);
    });
    const excluded = new Set<string>([currentNode.value.intentCode]);
    const stack = [currentNode.value.intentCode];
    while (stack.length > 0) {
      const code = stack.pop();
      if (!code) continue;
      const children = childrenMap.get(code) || [];
      children.forEach(childCode => {
        if (!excluded.has(childCode)) {
          excluded.add(childCode);
          stack.push(childCode);
        }
      });
    }
    return excluded;
  });
  const parentOptions = computed(() => {
    return [{
      value: ROOT_PARENT,
      label: "ROOT"
    }, ...rows.value.filter(row => !excludedCodes.value.has(row.intentCode)).map(row => ({
      value: row.intentCode,
      label: row.pathText
    }))];
  });
  const resolvedDefaults = computed<FormValues>(() => {
    if (!currentNode.value) return emptyDefaults;
    return {
      name: currentNode.value.name || "",
      intentCode: currentNode.value.intentCode || "",
      level: currentNode.value.level ?? 0,
      kind: currentNode.value.kind ?? 0,
      parentCode: currentNode.value.parentCode || ROOT_PARENT,
      collectionNames: currentNode.value.collectionNames?.length ? currentNode.value.collectionNames : currentNode.value.collectionName ? [currentNode.value.collectionName] : [],
      mcpToolId: currentNode.value.mcpToolId || "",
      requireConfirm: currentNode.value.requireConfirm === 1,
      description: currentNode.value.description || "",
      examplesText: parseExamples(currentNode.value.examples).join("\n"),
      topK: currentNode.value.topK ?? undefined,
      sortOrder: currentNode.value.sortOrder ?? 0,
      enabled: currentNode.value.enabled !== 0,
      promptSnippet: currentNode.value.promptSnippet || "",
      promptTemplate: currentNode.value.promptTemplate || ""
    };
  });
  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: emptyDefaults
  });
  const kind = computed(() => form.watch("kind"));
  const handleSubmit = async (values: FormValues) => {
    if (!currentNode.value) return;
    if (values.kind === 0 && values.level === 2 && values.collectionNames.length === 0) {
      form.setError("collectionNames", {
        message: "TOPIC 节点请至少选择一个知识库"
      });
      return;
    }
    if (values.kind === 2 && !values.mcpToolId?.trim()) {
      form.setError("mcpToolId", {
        message: "MCP节点必须填写工具ID"
      });
      return;
    }
    const parentCode = values.parentCode === ROOT_PARENT ? null : values.parentCode || null;
    const examples = values.examplesText ? values.examplesText.split("\n").map(item => item.trim()).filter(Boolean) : [];
    const payload: IntentNodeUpdatePayload = {
      name: values.name.trim(),
      level: values.level,
      parentCode,
      description: values.description?.trim() || "",
      examples,
      collectionNames: values.kind === 0 ? values.collectionNames : [],
      mcpToolId: values.kind === 2 ? values.mcpToolId?.trim() || "" : "",
      // 非 MCP 节点回落 0，与后端 normalizeRequireConfirm 同口径，避免改类型后残留
      requireConfirm: values.kind === 2 && values.requireConfirm ? 1 : 0,
      kind: values.kind,
      topK: values.topK ?? undefined,
      sortOrder: values.sortOrder ?? 0,
      enabled: values.enabled ? 1 : 0,
      promptSnippet: values.kind === 2 ? undefined : values.promptSnippet?.trim() || "",
      promptTemplate: values.kind === 2 ? undefined : values.promptTemplate?.trim() || ""
    };
    try {
      setSaving(true);
      await updateIntentNode(currentNode.value.id, payload);
      toast.success("更新成功");
      navigate(returnTo.value);
    } catch (error) {
      toast.error(getErrorMessage(error, "更新失败"));
      console.error(error);
    } finally {
      setSaving(false);
    }
  };
  mountEffect(() => {
    const loadTree = async () => {
      try {
        setLoading(true);
        const [treeData, knowledgeBaseData] = await Promise.all([getIntentTree(), getKnowledgeBases()]);
        setTree(treeData || []);
        setKnowledgeBases(knowledgeBaseData || []);
      } catch (error) {
        toast.error(getErrorMessage(error, "加载意图节点失败"));
        console.error(error);
      } finally {
        setLoading(false);
      }
    };
    loadTree();
  });
  watchEffectWithCleanup(() => {
    form.reset(resolvedDefaults.value);
  }, () => [resolvedDefaults.value, form]);
  return () => {
    if (loading.value) {
      return <div class="admin-page">
        <Card v-slots={{
          default: () => [<CardContent className="py-12 text-center text-muted-foreground" v-slots={{
            default: () => ["\u52A0\u8F7D\u4E2D..."]
          }} />]
        }} />
      </div>;
    }
    if (!currentNode.value) {
      return <div class="admin-page">
        <Card v-slots={{
          default: () => [<CardContent className="space-y-3 py-12 text-center" v-slots={{
            default: () => [<p class="text-sm text-muted-foreground">未找到对应意图节点</p>, <Button variant="outline" onClick={() => navigate(returnTo.value)} v-slots={{
              default: () => ["\u8FD4\u56DE\u610F\u56FE\u5217\u8868"]
            }} />]
          }} />]
        }} />
      </div>;
    }
    return <div class="admin-page">
      <div class="admin-page-header">
        <div>
          <h1 class="admin-page-title">编辑意图节点</h1>
          <p class="admin-page-subtitle">
            {currentNode.value.name}（{currentNode.value.intentCode}）
          </p>
        </div>
        <div class="admin-page-actions">
          <Button variant="outline" onClick={() => navigate(returnTo.value)} v-slots={{
            default: () => ["\u8FD4\u56DE\u610F\u56FE\u5217\u8868"]
          }} />
        </div>
      </div>

      <Card v-slots={{
        default: () => [<CardHeader v-slots={{
          default: () => [<CardTitle v-slots={{
            default: () => ["\u8282\u70B9\u914D\u7F6E"]
          }} />, <CardDescription v-slots={{
            default: () => ["\u4FEE\u6539\u8282\u70B9\u57FA\u7840\u4FE1\u606F\u3001Prompt\u4E0E\u9AD8\u7EA7\u53C2\u6570"]
          }} />]
        }} />, <CardContent v-slots={{
          default: () => [<Form {...form} v-slots={{
            default: () => [<form class="space-y-4" onSubmit={form.handleSubmit(handleSubmit)}>
              <div class="grid gap-4 md:grid-cols-2">
                <FormField control={form.control} name="name" render={({
                  field
                }) => <FormItem v-slots={{
                  default: () => [<FormLabel v-slots={{
                    default: () => ["\u8282\u70B9\u540D\u79F0"]
                  }} />, <FormControl v-slots={{
                    default: () => [<Input placeholder="例如：OA系统" {...field} />]
                  }} />, <FormMessage />]
                }} />} />

                <FormField control={form.control} name="intentCode" render={({
                  field
                }) => <FormItem v-slots={{
                  default: () => [<FormLabel v-slots={{
                    default: () => ["\u610F\u56FE\u6807\u8BC6"]
                  }} />, <FormControl v-slots={{
                    default: () => [<Input {...field} disabled />]
                  }} />, <FormMessage />]
                }} />} />
              </div>

              <div class="grid gap-4 md:grid-cols-2">
                <FormField control={form.control} name="level" render={({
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

                <FormField control={form.control} name="kind" render={({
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

              <FormField control={form.control} name="parentCode" render={({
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

              {kind.value === 0 ? <FormField control={form.control} name="collectionNames" render={({
                field
              }) => <FormItem v-slots={{
                default: () => [<FormLabel v-slots={{
                  default: () => ["\u77E5\u8BC6\u5E93", form.watch("level") === 2 ? "（至少选择一个）" : "（可选）"]
                }} />, <FormControl v-slots={{
                  default: () => [<KnowledgeBaseMultiSelect knowledgeBases={knowledgeBases.value} value={field.value} onChange={field.onChange} />]
                }} />, <FormDescription v-slots={{
                  default: () => ["\u53EF\u9009\u62E9\u591A\u4E2A\u77E5\u8BC6\u5E93\uFF0C\u68C0\u7D22\u65F6\u7EDF\u4E00\u6392\u5E8F\uFF0C\u8282\u70B9 TopK \u4E3A\u603B\u8FD4\u56DE\u4E0A\u9650"]
                }} />, <FormMessage />]
              }} />} /> : null}

              {kind.value === 2 ? <FormField control={form.control} name="mcpToolId" render={({
                field
              }) => <FormItem v-slots={{
                default: () => [<FormLabel v-slots={{
                  default: () => ["MCP \u5DE5\u5177ID\uFF08\u5FC5\u586B\uFF09"]
                }} />, <FormControl v-slots={{
                  default: () => [<Input placeholder="例如：sales_query" {...field} />]
                }} />, <FormMessage />]
              }} />} /> : null}

              {kind.value === 2 ? <FormField control={form.control} name="requireConfirm" render={({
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
              }} />} /> : null}

              <details class="rounded-lg border px-4 py-3" open>
                <summary class="cursor-pointer text-sm font-medium text-foreground">描述与示例</summary>
                <div class="mt-3 space-y-4">
                  <FormField control={form.control} name="description" render={({
                    field
                  }) => <FormItem v-slots={{
                    default: () => [<FormLabel v-slots={{
                      default: () => ["\u63CF\u8FF0"]
                    }} />, <FormControl v-slots={{
                      default: () => [<Textarea placeholder="节点语义说明与适用场景" {...field} />]
                    }} />, <FormMessage />]
                  }} />} />

                  <FormField control={form.control} name="examplesText" render={({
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
                  <summary class="cursor-pointer text-sm font-medium text-foreground">Prompt 配置</summary>
                  <div class="mt-3 space-y-4">
                    <FormField control={form.control} name="promptSnippet" render={({
                    field
                  }) => <FormItem v-slots={{
                    default: () => [<FormLabel v-slots={{
                      default: () => ["\u77ED\u89C4\u5219\u7247\u6BB5\uFF08\u53EF\u9009\uFF09"]
                    }} />, <FormControl v-slots={{
                      default: () => [<Textarea rows={3} placeholder="多意图场景下的规则补充" {...field} />]
                    }} />, <FormMessage />]
                  }} />} />

                  <FormField control={form.control} name="promptTemplate" render={({
                    field
                  }) => <FormItem v-slots={{
                    default: () => [<FormLabel v-slots={{
                      default: () => ["Prompt \u6A21\u677F\uFF08\u53EF\u9009\uFF09"]
                    }} />, <FormControl v-slots={{
                      default: () => [<Textarea rows={4} placeholder="场景专属完整提示词模板" {...field} />]
                    }} />, <FormMessage />]
                  }} />} />
                </div>
              </details>}

              <details class="rounded-lg border px-4 py-3">
                <summary class="cursor-pointer text-sm font-medium text-foreground">高级设置</summary>
                <div class="mt-3 grid gap-4 md:grid-cols-2">
                  <FormField control={form.control} name="topK" render={({
                    field
                  }) => <FormItem v-slots={{
                    default: () => [<FormLabel v-slots={{
                      default: () => ["\u8282\u70B9 TopK\uFF08\u53EF\u9009\uFF09"]
                    }} />, <FormControl v-slots={{
                      default: () => [<Input type="number" min={1} placeholder="留空则使用全局 TopK" value={field.value ?? ""} onInput={event => {
                        const value = (event.target as HTMLInputElement).value;
                        field.onChange(value === "" ? undefined : Number(value));
                      }} />]
                    }} />, <FormMessage />]
                  }} />} />

                  <FormField control={form.control} name="sortOrder" render={({
                    field
                  }) => <FormItem v-slots={{
                    default: () => [<FormLabel v-slots={{
                      default: () => ["\u6392\u5E8F"]
                    }} />, <FormControl v-slots={{
                      default: () => [<Input type="number" value={field.value ?? ""} onInput={event => {
                        const value = (event.target as HTMLInputElement).value;
                        field.onChange(value === "" ? undefined : Number(value));
                      }} />]
                    }} />, <FormMessage />]
                  }} />} />

                  <FormField control={form.control} name="enabled" render={({
                    field
                  }) => <FormItem className="flex flex-col justify-end" v-slots={{
                    default: () => [<div class="flex items-center gap-2">
                          <FormControl v-slots={{
                        default: () => [<Checkbox modelValue={field.value} onUpdate:modelValue={value => field.onChange(value === true)} />]
                      }} />
                          <FormLabel className="!m-0" v-slots={{
                        default: () => ["\u8282\u70B9\u542F\u7528"]
                      }} />
                        </div>, <FormMessage />]
                  }} />} />
                </div>
              </details>

              <div class="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => navigate(returnTo.value)} disabled={saving.value} v-slots={{
                  default: () => ["\u53D6\u6D88"]
                }} />
                <Button type="submit" className="admin-primary-gradient" disabled={saving.value} v-slots={{
                  default: () => [saving.value ? "保存中..." : "保存修改"]
                }} />
              </div>
            </form>]
          }} />]
        }} />]
      }} />
    </div>;
  };
}, {
  name: "IntentEditPage",
  inheritAttrs: false,
  props: []
});
