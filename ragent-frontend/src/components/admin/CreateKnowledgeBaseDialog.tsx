import { refSetter, watchEffectWithCleanup } from "@/composables/component";
import { defineComponent, computed, shallowRef } from "vue";
import { useForm } from "@/composables/useForm";
import { zodResolver } from "@/composables/useForm";
import * as z from "zod";
import { toast } from "vue-sonner";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { createKnowledgeBase } from "@/services/knowledgeService";
import { getSystemSettings, type ModelCandidate } from "@/services/settingsService";
import { getErrorMessage } from "@/utils/error";
const formSchema = z.object({
  name: z.string().min(1, "请输入知识库名称").max(50, "名称不能超过50个字符"),
  embeddingModel: z.string().min(1, "请选择Embedding模型"),
  collectionName: z.string().min(1, "请输入Collection名称").max(50, "名称不能超过50个字符").regex(/^[a-z0-9]+$/, "只能包含小写英文字母和数字")
});
type FormValues = z.infer<typeof formSchema>;
interface CreateKnowledgeBaseDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}
export const CreateKnowledgeBaseDialog = defineComponent((componentProps: CreateKnowledgeBaseDialogProps, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  const loading = shallowRef(false),
    setLoading = refSetter(loading);
  const modelLoading = shallowRef(false),
    setModelLoading = refSetter(modelLoading);
  const embeddingModels = shallowRef<ModelCandidate[]>([]),
    setEmbeddingModels = refSetter(embeddingModels);
  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: "",
      embeddingModel: "",
      collectionName: ""
    }
  });
  const selectOptions = computed(() => {
    if (embeddingModels.value.length === 0) return [];
    const uniqueMap = new Map<string, ModelCandidate>();
    embeddingModels.value.forEach(item => {
      if (item.id) {
        uniqueMap.set(item.id, item);
      }
    });
    return Array.from(uniqueMap.values());
  });
  const onSubmit = async (values: FormValues) => {
    try {
      setLoading(true);
      await createKnowledgeBase(values);
      toast.success("创建成功");
      form.reset();
      componentProps.onOpenChange(false);
      componentProps.onSuccess();
    } catch (error) {
      toast.error(getErrorMessage(error, "创建失败"));
      console.error(error);
    } finally {
      setLoading(false);
    }
  };
  const handleDialogOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      form.reset({
        name: "",
        embeddingModel: "",
        collectionName: ""
      });
    }
    componentProps.onOpenChange(nextOpen);
  };
  watchEffectWithCleanup(() => {
    if (!componentProps.open) return;
    let active = true;
    setModelLoading(true);
    getSystemSettings().then(settings => {
      if (!active) return;
      const candidates = settings.ai?.embedding?.candidates || [];
      const enabledModels = candidates.filter(item => item.enabled !== false);
      setEmbeddingModels(enabledModels);
    }).catch(() => {
      if (active) {
        setEmbeddingModels([]);
      }
    }).finally(() => {
      if (active) {
        setModelLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, () => [componentProps.open, form]);
  return () => {
    return <Dialog open={componentProps.open} onUpdate:open={handleDialogOpenChange} v-slots={{
      default: () => [<DialogContent className="sm:max-w-[500px]" onOpenAutoFocus={e => e.preventDefault()} v-slots={{
        default: () => [<DialogHeader v-slots={{
          default: () => [<DialogTitle v-slots={{
            default: () => ["\u521B\u5EFA\u77E5\u8BC6\u5E93"]
          }} />, <DialogDescription v-slots={{
            default: () => ["\u521B\u5EFA\u4E00\u4E2A\u65B0\u7684\u77E5\u8BC6\u5E93\uFF0C\u7528\u4E8E\u5B58\u50A8\u548C\u68C0\u7D22\u6587\u6863"]
          }} />]
        }} />, <Form {...form} v-slots={{
          default: () => [<form onSubmit={form.handleSubmit(onSubmit)} class="space-y-4">
            <FormField control={form.control} name="name" render={({
              field
            }) => <FormItem v-slots={{
              default: () => [<FormLabel v-slots={{
                default: () => ["\u77E5\u8BC6\u5E93\u540D\u79F0"]
              }} />, <FormControl v-slots={{
                default: () => [<Input placeholder="例如：产品文档库" {...field} />]
              }} />, <FormDescription v-slots={{
                default: () => ["\u4E3A\u77E5\u8BC6\u5E93\u8D77\u4E00\u4E2A\u6613\u4E8E\u8BC6\u522B\u7684\u540D\u79F0"]
              }} />, <FormMessage />]
            }} />} />

            <FormField control={form.control} name="embeddingModel" render={({
              field
            }) => <FormItem v-slots={{
              default: () => [<FormLabel v-slots={{
                default: () => ["Embedding\u6A21\u578B"]
              }} />, <Select modelValue={field.value} onUpdate:modelValue={field.onChange} v-slots={{
                default: () => [<FormControl v-slots={{
                  default: () => [<SelectTrigger v-slots={{
                    default: () => [<SelectValue placeholder="选择Embedding模型" />]
                  }} />]
                }} />, <SelectContent v-slots={{
                  default: () => [modelLoading.value ? <SelectItem value="loading" disabled v-slots={{
                    default: () => ["\u52A0\u8F7D\u4E2D..."]
                  }} /> : selectOptions.value.length === 0 ? <SelectItem value="empty" disabled v-slots={{
                    default: () => ["\u6682\u65E0\u53EF\u7528\u6A21\u578B"]
                  }} /> : selectOptions.value.map(item => {
                    const label = item.provider && item.model ? `${item.provider} · ${item.model}` : item.model || item.id;
                    return <SelectItem key={item.id} value={item.id} v-slots={{
                      default: () => [label]
                    }} />;
                  })]
                }} />]
              }} />, <FormDescription v-slots={{
                default: () => ["\u9009\u62E9\u7528\u4E8E\u5411\u91CF\u5316\u6587\u6863\u7684\u6A21\u578B"]
              }} />, <FormMessage />]
            }} />} />

            <FormField control={form.control} name="collectionName" render={({
              field
            }) => <FormItem v-slots={{
              default: () => [<FormLabel v-slots={{
                default: () => ["Collection\u540D\u79F0"]
              }} />, <FormControl v-slots={{
                default: () => [<Input placeholder="例如：productdocs" {...field} />]
              }} />, <FormDescription v-slots={{
                default: () => ["\u53EA\u80FD\u5305\u542B\u5C0F\u5199\u82F1\u6587\u5B57\u6BCD\u548C\u6570\u5B57"]
              }} />, <FormMessage />]
            }} />} />

            <DialogFooter v-slots={{
              default: () => [<Button type="button" variant="outline" onClick={() => handleDialogOpenChange(false)} disabled={loading.value} v-slots={{
                default: () => ["\u53D6\u6D88"]
              }} />, <Button type="submit" disabled={loading.value} v-slots={{
                default: () => [loading.value ? "创建中..." : "创建"]
              }} />]
            }} />
          </form>]
        }} />]
      }} />]
    }} />;
  };
}, {
  name: "CreateKnowledgeBaseDialog",
  inheritAttrs: false,
  props: ["open", "onOpenChange", "onSuccess"]
});
