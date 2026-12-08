<script lang="ts">
import { createVNode, mergeProps, defineComponent, computed, shallowRef } from "vue";
import { refSetter, watchEffectWithCleanup } from "@/composables/component";
import { useForm } from "@/composables/useForm";
import { zodResolver } from "@/composables/useForm";
import * as z from "zod";
import { toast } from "vue-sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog.vue";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage
} from "@/components/ui/form.vue";
import { Input } from "@/components/ui/input.vue";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@/components/ui/select.vue";
import { Button } from "@/components/ui/button.vue";
import { createKnowledgeBase } from "@/services/knowledgeService";
import { getSystemSettings, type ModelCandidate } from "@/services/settingsService";
import { getErrorMessage } from "@/utils/error";
const formSchema = z.object({
  name: z.string().min(1, "请输入知识库名称").max(50, "名称不能超过50个字符"),
  embeddingModel: z.string().min(1, "请选择Embedding模型"),
  collectionName: z
    .string()
    .min(1, "请输入Collection名称")
    .max(50, "名称不能超过50个字符")
    .regex(/^[a-z0-9]+$/, "只能包含小写英文字母和数字")
});
type FormValues = z.infer<typeof formSchema>;
interface CreateKnowledgeBaseDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}
export const CreateKnowledgeBaseDialog = defineComponent(
  (componentProps: CreateKnowledgeBaseDialogProps) => {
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
      embeddingModels.value.forEach((item) => {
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
    watchEffectWithCleanup(
      () => {
        if (!componentProps.open) return;
        let active = true;
        setModelLoading(true);
        getSystemSettings()
          .then((settings) => {
            if (!active) return;
            const candidates = settings.ai?.embedding?.candidates || [];
            const enabledModels = candidates.filter((item) => item.enabled !== false);
            setEmbeddingModels(enabledModels);
          })
          .catch(() => {
            if (active) {
              setEmbeddingModels([]);
            }
          })
          .finally(() => {
            if (active) {
              setModelLoading(false);
            }
          });
        return () => {
          active = false;
        };
      },
      () => [componentProps.open, form]
    );
    return () => {
      return createVNode(
        Dialog,
        {
          open: componentProps.open,
          "onUpdate:open": handleDialogOpenChange
        },
        {
          default: () => [
            createVNode(
              DialogContent,
              {
                className: "create-knowledge-base-dialog-dialog-content",
                onOpenAutoFocus: (e: Event) => e.preventDefault()
              },
              {
                default: () => [
                  createVNode(DialogHeader, null, {
                    default: () => [
                      createVNode(DialogTitle, null, {
                        default: () => ["创建知识库"]
                      }),
                      createVNode(DialogDescription, null, {
                        default: () => ["创建一个新的知识库，用于存储和检索文档"]
                      })
                    ]
                  }),
                  createVNode(Form, form, {
                    default: () => [
                      createVNode(
                        "form",
                        {
                          onSubmit: form.handleSubmit(onSubmit),
                          class: "create-knowledge-base-dialog-form"
                        },
                        [
                          createVNode(
                            FormField,
                            {
                              control: form.control,
                              name: "name",
                              render: ({ field }: { field: any }) =>
                                createVNode(FormItem, null, {
                                  default: () => [
                                    createVNode(FormLabel, null, {
                                      default: () => ["知识库名称"]
                                    }),
                                    createVNode(FormControl, null, {
                                      default: () => [
                                        createVNode(
                                          Input,
                                          mergeProps(
                                            {
                                              placeholder: "例如：产品文档库"
                                            },
                                            field
                                          ),
                                          null
                                        )
                                      ]
                                    }),
                                    createVNode(FormDescription, null, {
                                      default: () => ["为知识库起一个易于识别的名称"]
                                    }),
                                    createVNode(FormMessage, null, null)
                                  ]
                                })
                            },
                            null
                          ),
                          createVNode(
                            FormField,
                            {
                              control: form.control,
                              name: "embeddingModel",
                              render: ({ field }: { field: any }) =>
                                createVNode(FormItem, null, {
                                  default: () => [
                                    createVNode(FormLabel, null, {
                                      default: () => ["Embedding模型"]
                                    }),
                                    createVNode(
                                      Select,
                                      {
                                        modelValue: field.value,
                                        "onUpdate:modelValue": field.onChange
                                      },
                                      {
                                        default: () => [
                                          createVNode(FormControl, null, {
                                            default: () => [
                                              createVNode(SelectTrigger, null, {
                                                default: () => [
                                                  createVNode(
                                                    SelectValue,
                                                    {
                                                      placeholder: "选择Embedding模型"
                                                    },
                                                    null
                                                  )
                                                ]
                                              })
                                            ]
                                          }),
                                          createVNode(SelectContent, null, {
                                            default: () => [
                                              modelLoading.value
                                                ? createVNode(
                                                    SelectItem,
                                                    {
                                                      value: "loading",
                                                      disabled: true
                                                    },
                                                    {
                                                      default: () => ["加载中..."]
                                                    }
                                                  )
                                                : selectOptions.value.length === 0
                                                  ? createVNode(
                                                      SelectItem,
                                                      {
                                                        value: "empty",
                                                        disabled: true
                                                      },
                                                      {
                                                        default: () => ["暂无可用模型"]
                                                      }
                                                    )
                                                  : selectOptions.value.map((item) => {
                                                      const label =
                                                        item.provider && item.model
                                                          ? `${item.provider} · ${item.model}`
                                                          : item.model || item.id;
                                                      return createVNode(
                                                        SelectItem,
                                                        {
                                                          key: item.id,
                                                          value: item.id
                                                        },
                                                        {
                                                          default: () => [label]
                                                        }
                                                      );
                                                    })
                                            ]
                                          })
                                        ]
                                      }
                                    ),
                                    createVNode(FormDescription, null, {
                                      default: () => ["选择用于向量化文档的模型"]
                                    }),
                                    createVNode(FormMessage, null, null)
                                  ]
                                })
                            },
                            null
                          ),
                          createVNode(
                            FormField,
                            {
                              control: form.control,
                              name: "collectionName",
                              render: ({ field }: { field: any }) =>
                                createVNode(FormItem, null, {
                                  default: () => [
                                    createVNode(FormLabel, null, {
                                      default: () => ["Collection名称"]
                                    }),
                                    createVNode(FormControl, null, {
                                      default: () => [
                                        createVNode(
                                          Input,
                                          mergeProps(
                                            {
                                              placeholder: "例如：productdocs"
                                            },
                                            field
                                          ),
                                          null
                                        )
                                      ]
                                    }),
                                    createVNode(FormDescription, null, {
                                      default: () => ["只能包含小写英文字母和数字"]
                                    }),
                                    createVNode(FormMessage, null, null)
                                  ]
                                })
                            },
                            null
                          ),
                          createVNode(DialogFooter, null, {
                            default: () => [
                              createVNode(
                                Button,
                                {
                                  type: "button",
                                  variant: "outline",
                                  onClick: () => handleDialogOpenChange(false),
                                  disabled: loading.value
                                },
                                {
                                  default: () => ["取消"]
                                }
                              ),
                              createVNode(
                                Button,
                                {
                                  type: "submit",
                                  disabled: loading.value
                                },
                                {
                                  default: () => [loading.value ? "创建中..." : "创建"]
                                }
                              )
                            ]
                          })
                        ]
                      )
                    ]
                  })
                ]
              }
            )
          ]
        }
      );
    };
  },
  {
    name: "CreateKnowledgeBaseDialog",
    inheritAttrs: false,
    props: ["open", "onOpenChange", "onSuccess"]
  }
);
export default CreateKnowledgeBaseDialog;
</script>

<style scoped>
:where(.create-knowledge-base-dialog-form):is(.create-knowledge-base-dialog-form) :deep(> :not([hidden]) ~ :not([hidden])) {
  --tw-space-y-reverse: 0;
  margin-top: calc(1rem * calc(1 - var(--tw-space-y-reverse)));
  margin-bottom: calc(1rem * var(--tw-space-y-reverse));
}

@media (min-width: 640px) {
  :global(.create-knowledge-base-dialog-dialog-content) {
    max-width: 500px;
  }
}
</style>
