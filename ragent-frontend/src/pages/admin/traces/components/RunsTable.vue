<script lang="ts">
import { createTextVNode, createVNode, Fragment, defineComponent, computed, shallowRef } from "vue";
import { refSetter, watchEffectWithCleanup } from "@/composables/component";
import { Button } from "@/components/ui/button.vue";
import { Card, CardContent } from "@/components/ui/card.vue";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog.vue";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from "@/components/ui/table.vue";
import { ArrowUpRight, Copy, Eye, Loader2 } from "lucide-vue-next";
import { toast } from "vue-sonner";
import RelativeTime from "@/components/common/RelativeTime.vue";
import { getRagTraceNodes, type RagTraceNode, type RagTraceRun } from "@/services/ragTraceService";
import { getErrorMessage } from "@/utils/error";
import TraceStatusChip from "@/pages/admin/traces/components/TraceStatusChip.vue";
import {
  formatDuration,
  normalizeStatus,
  prettifyNodeName,
  resolveNodeDuration
} from "@/pages/admin/traces/traceUtils";
interface RunsTableProps {
  runs: RagTraceRun[];
  loading: boolean;
  current: number;
  pages: number;
  total: number;
  onOpenRun: (traceId: string) => void;
  onPrevPage: () => void;
  onNextPage: () => void;
}
const renderEmptyPlaceholder = () =>
  createVNode(
    "span",
    {
      class: "trace-list-empty-placeholder"
    },
    [createTextVNode("—")]
  );
const renderTextOrEmpty = (value?: string | null, className?: string) => {
  const trimmed = (value ?? "").trim();
  if (!trimmed || trimmed === "-") return renderEmptyPlaceholder();
  return createVNode(
    "span",
    {
      class: className ?? "trace-list-run-meta-line",
      title: trimmed
    },
    [trimmed]
  );
};
const TraceIdCell = defineComponent(
  (componentProps: { traceId: string }) => {
    const handleCopy = async (event: MouseEvent) => {
      event.stopPropagation();
      try {
        await navigator.clipboard.writeText(componentProps.traceId);
        toast.success("Trace Id 已复制");
      } catch {
        toast.error("复制失败");
      }
    };
    return () => {
      return createVNode(
        "div",
        {
          class: "trace-list-trace-id-row"
        },
        [
          createVNode(
            "span",
            {
              class: "trace-list-trace-id-text"
            },
            [componentProps.traceId]
          ),
          createVNode(
            "button",
            {
              type: "button",
              class: "trace-list-trace-id-copy",
              onClick: handleCopy,
              "aria-label": "复制 Trace Id"
            },
            [
              createVNode(
                Copy,
                {
                  class: "runs-table-copy"
                },
                null
              )
            ]
          )
        ]
      );
    };
  },
  {
    name: "TraceIdCell",
    inheritAttrs: false,
    props: ["traceId"]
  }
);
interface BriefDialogProps {
  run: RagTraceRun | null;
  onClose: () => void;
  onOpenDetail: (traceId: string) => void;
}
interface NodeStat {
  nodeName: string;
  durationMs: number;
}
interface BriefStats {
  totalNodes: number;
  failedNodes: number;
  maxDepth: number;
  totalDurationMs: number;
  topSlowNodes: NodeStat[];
}
const NODE_ALIAS_GROUP: Record<string, string> = {
  "retrieval-engine": "retrieval-engine",
  "multi-channel-retrieval": "retrieval-engine"
};
const canonicalNodeKey = (rawName?: string | null): string => {
  const trimmed = (rawName || "").trim();
  if (!trimmed) return "";
  return NODE_ALIAS_GROUP[trimmed] || trimmed;
};
const computeBriefStats = (nodes: RagTraceNode[]): BriefStats => {
  const totalNodes = nodes.length;
  const failedNodes = nodes.filter((node) => normalizeStatus(node.status) === "failed").length;
  const maxDepth = nodes.reduce((max, node) => {
    const d = Number(node.depth ?? 0);
    return Number.isFinite(d) && d > max ? d : max;
  }, 0);
  const totalDurationMs = nodes.reduce((sum, node) => sum + resolveNodeDuration(node), 0);
  const grouped = new Map<string, NodeStat>();
  for (const node of nodes) {
    const duration = resolveNodeDuration(node);
    if (duration <= 0) continue;
    const key = canonicalNodeKey(node.nodeName);
    if (!key) continue;
    const existing = grouped.get(key);
    if (!existing || duration > existing.durationMs) {
      grouped.set(key, {
        nodeName: prettifyNodeName(key),
        durationMs: duration
      });
    }
  }
  const topSlowNodes = Array.from(grouped.values())
    .sort((a, b) => b.durationMs - a.durationMs)
    .slice(0, 3);
  return {
    totalNodes,
    failedNodes,
    maxDepth,
    totalDurationMs,
    topSlowNodes
  };
};
const BriefDialog = defineComponent(
  (componentProps: BriefDialogProps) => {
    const nodes = shallowRef<RagTraceNode[] | null>(null),
      setNodes = refSetter(nodes);
    const loading = shallowRef(false),
      setLoading = refSetter(loading);
    watchEffectWithCleanup(
      () => {
        if (!componentProps.run) {
          setNodes(null);
          return;
        }
        let active = true;
        setLoading(true);
        getRagTraceNodes(componentProps.run.traceId)
          .then((data) => {
            if (!active) return;
            setNodes(data || []);
          })
          .catch((error) => {
            if (!active) return;
            toast.error(getErrorMessage(error, "加载链路节点失败"));
            setNodes([]);
          })
          .finally(() => {
            if (!active) return;
            setLoading(false);
          });
        return () => {
          active = false;
        };
      },
      () => [componentProps.run]
    );
    return () => {
      const run = componentProps.run;
      if (!run) return null;
      const handleCopy = async () => {
        try {
          await navigator.clipboard.writeText(run.traceId);
          toast.success("Trace Id 已复制");
        } catch {
          toast.error("复制失败");
        }
      };
      const stats = computed(() => (nodes.value ? computeBriefStats(nodes.value) : null));
      return createVNode(
        Dialog,
        {
          open: true,
          "onUpdate:open": (open: boolean) => !open && componentProps.onClose()
        },
        {
          default: () => [
            createVNode(
              DialogContent,
              {
                className: "runs-table-dialog-content"
              },
              {
                default: () => [
                  createVNode(DialogHeader, null, {
                    default: () => [
                      createVNode(
                        DialogTitle,
                        {
                          className: "runs-table-dialog-title"
                        },
                        {
                          default: () => [
                            createVNode(
                              Eye,
                              {
                                class: "runs-table-eye"
                              },
                              null
                            ),
                            createVNode("span", null, [createTextVNode("链路概览")]),
                            createVNode(
                              TraceStatusChip,
                              {
                                status: run.status
                              },
                              null
                            )
                          ]
                        }
                      )
                    ]
                  }),
                  createVNode(
                    "div",
                    {
                      class: "trace-brief-body"
                    },
                    [
                      createVNode(
                        "div",
                        {
                          class: "trace-brief-id-row"
                        },
                        [
                          createVNode(
                            "span",
                            {
                              class: "trace-brief-label"
                            },
                            [createTextVNode("Trace Id")]
                          ),
                          createVNode(
                            "div",
                            {
                              class: "trace-brief-id-value"
                            },
                            [
                              createVNode(
                                "span",
                                {
                                  class: "trace-brief-id-text"
                                },
                                [run.traceId]
                              ),
                              createVNode(
                                "button",
                                {
                                  type: "button",
                                  class: "trace-brief-id-copy",
                                  onClick: handleCopy,
                                  "aria-label": "复制 Trace Id"
                                },
                                [
                                  createVNode(
                                    Copy,
                                    {
                                      class: "runs-table-copy-2"
                                    },
                                    null
                                  )
                                ]
                              )
                            ]
                          )
                        ]
                      ),
                      loading.value
                        ? createVNode(
                            "div",
                            {
                              class: "trace-brief-loading"
                            },
                            [
                              createVNode(
                                Loader2,
                                {
                                  class: "runs-table-loader2"
                                },
                                null
                              ),
                              createVNode("span", null, [createTextVNode("加载节点信息...")])
                            ]
                          )
                        : stats.value
                          ? createVNode(Fragment, null, [
                              createVNode(
                                "div",
                                {
                                  class: "trace-brief-stat-row"
                                },
                                [
                                  createVNode(
                                    "div",
                                    {
                                      class: "trace-brief-stat"
                                    },
                                    [
                                      createVNode(
                                        "span",
                                        {
                                          class: "trace-brief-stat-value"
                                        },
                                        [stats.value.totalNodes]
                                      ),
                                      createVNode(
                                        "span",
                                        {
                                          class: "trace-brief-stat-label"
                                        },
                                        [createTextVNode("执行节点")]
                                      )
                                    ]
                                  ),
                                  createVNode(
                                    "div",
                                    {
                                      class: "trace-brief-stat"
                                    },
                                    [
                                      createVNode(
                                        "span",
                                        {
                                          class: `trace-brief-stat-value ${stats.value.failedNodes > 0 ? "is-danger" : ""}`
                                        },
                                        [stats.value.failedNodes]
                                      ),
                                      createVNode(
                                        "span",
                                        {
                                          class: "trace-brief-stat-label"
                                        },
                                        [createTextVNode("失败节点")]
                                      )
                                    ]
                                  ),
                                  createVNode(
                                    "div",
                                    {
                                      class: "trace-brief-stat"
                                    },
                                    [
                                      createVNode(
                                        "span",
                                        {
                                          class: "trace-brief-stat-value"
                                        },
                                        [stats.value.maxDepth]
                                      ),
                                      createVNode(
                                        "span",
                                        {
                                          class: "trace-brief-stat-label"
                                        },
                                        [createTextVNode("最大深度")]
                                      )
                                    ]
                                  ),
                                  createVNode(
                                    "div",
                                    {
                                      class: "trace-brief-stat"
                                    },
                                    [
                                      createVNode(
                                        "span",
                                        {
                                          class: "trace-brief-stat-value"
                                        },
                                        [formatDuration(stats.value.totalDurationMs)]
                                      ),
                                      createVNode(
                                        "span",
                                        {
                                          class: "trace-brief-stat-label"
                                        },
                                        [createTextVNode("节点累计")]
                                      )
                                    ]
                                  )
                                ]
                              ),
                              createVNode(
                                "div",
                                {
                                  class: "trace-brief-section"
                                },
                                [
                                  createVNode(
                                    "div",
                                    {
                                      class: "trace-brief-section-head"
                                    },
                                    [
                                      createVNode(
                                        "span",
                                        {
                                          class: "trace-brief-section-title"
                                        },
                                        [createTextVNode("耗时 Top 3")]
                                      ),
                                      createVNode(
                                        "span",
                                        {
                                          class: "trace-brief-section-hint"
                                        },
                                        [
                                          createTextVNode("占总链路 "),
                                          formatDuration(run.durationMs ?? undefined),
                                          createTextVNode(" 比例")
                                        ]
                                      )
                                    ]
                                  ),
                                  stats.value.topSlowNodes.length === 0
                                    ? createVNode(
                                        "p",
                                        {
                                          class: "trace-brief-empty"
                                        },
                                        [createTextVNode("无可统计的节点耗时")]
                                      )
                                    : createVNode(
                                        "ol",
                                        {
                                          class: "trace-brief-top-list"
                                        },
                                        [
                                          stats.value.topSlowNodes.map((node, index) => {
                                            const totalDuration = Number(run.durationMs ?? 0);
                                            const percent =
                                              totalDuration > 0
                                                ? Math.min(
                                                    100,
                                                    Math.round(
                                                      (node.durationMs / totalDuration) * 100
                                                    )
                                                  )
                                                : 0;
                                            return createVNode(
                                              "li",
                                              {
                                                key: `${node.nodeName}-${index}`,
                                                class: "trace-brief-top-item"
                                              },
                                              [
                                                createVNode(
                                                  "div",
                                                  {
                                                    class: "trace-brief-top-head"
                                                  },
                                                  [
                                                    createVNode(
                                                      "span",
                                                      {
                                                        class: "trace-brief-top-rank"
                                                      },
                                                      [index + 1]
                                                    ),
                                                    createVNode(
                                                      "span",
                                                      {
                                                        class: "trace-brief-top-name",
                                                        title: node.nodeName
                                                      },
                                                      [node.nodeName]
                                                    ),
                                                    createVNode(
                                                      "span",
                                                      {
                                                        class: "trace-brief-top-duration"
                                                      },
                                                      [formatDuration(node.durationMs)]
                                                    )
                                                  ]
                                                ),
                                                createVNode(
                                                  "div",
                                                  {
                                                    class: "trace-brief-top-bar"
                                                  },
                                                  [
                                                    createVNode(
                                                      "div",
                                                      {
                                                        class: "trace-brief-top-bar-fill",
                                                        style: {
                                                          width: `${percent}%`
                                                        }
                                                      },
                                                      null
                                                    ),
                                                    createVNode(
                                                      "span",
                                                      {
                                                        class: "trace-brief-top-percent"
                                                      },
                                                      [percent, createTextVNode("%")]
                                                    )
                                                  ]
                                                )
                                              ]
                                            );
                                          })
                                        ]
                                      )
                                ]
                              ),
                              createVNode(
                                "div",
                                {
                                  class: "trace-brief-meta-row"
                                },
                                [
                                  createVNode(
                                    "div",
                                    {
                                      class: "trace-brief-meta-item"
                                    },
                                    [
                                      createVNode(
                                        "span",
                                        {
                                          class: "trace-brief-label"
                                        },
                                        [createTextVNode("任务 ID")]
                                      ),
                                      createVNode(
                                        "span",
                                        {
                                          class: "trace-brief-meta-value runs-table-label",
                                          title: run.taskId || undefined
                                        },
                                        [run.taskId || "—"]
                                      )
                                    ]
                                  ),
                                  createVNode(
                                    "div",
                                    {
                                      class: "trace-brief-meta-item"
                                    },
                                    [
                                      createVNode(
                                        "span",
                                        {
                                          class: "trace-brief-label"
                                        },
                                        [createTextVNode("会话 ID")]
                                      ),
                                      createVNode(
                                        "span",
                                        {
                                          class: "trace-brief-meta-value runs-table-label",
                                          title: run.conversationId || undefined
                                        },
                                        [run.conversationId || "—"]
                                      )
                                    ]
                                  )
                                ]
                              ),
                              run.errorMessage
                                ? createVNode(
                                    "div",
                                    {
                                      class: "trace-brief-error"
                                    },
                                    [
                                      createVNode(
                                        "span",
                                        {
                                          class: "trace-brief-label"
                                        },
                                        [createTextVNode("错误信息")]
                                      ),
                                      createVNode(
                                        "p",
                                        {
                                          class: "trace-brief-error-text"
                                        },
                                        [run.errorMessage]
                                      )
                                    ]
                                  )
                                : null
                            ])
                          : null
                    ]
                  ),
                  createVNode(DialogFooter, null, {
                    default: () => [
                      createVNode(
                        Button,
                        {
                          variant: "outline",
                          onClick: componentProps.onClose
                        },
                        {
                          default: () => ["关闭"]
                        }
                      ),
                      createVNode(
                        Button,
                        {
                          onClick: () => {
                            componentProps.onOpenDetail(run.traceId);
                            componentProps.onClose();
                          }
                        },
                        {
                          default: () => [
                            createVNode(
                              ArrowUpRight,
                              {
                                class: "runs-table-arrow-up-right"
                              },
                              null
                            ),
                            "查看详情"
                          ]
                        }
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
    name: "BriefDialog",
    inheritAttrs: false,
    props: ["run", "onClose", "onOpenDetail"]
  }
);
export const RunsTable = defineComponent(
  (componentProps: RunsTableProps) => {
    const briefRun = shallowRef<RagTraceRun | null>(null),
      setBriefRun = refSetter(briefRun);
    return () => {
      return createVNode(
        Card,
        {
          className: "trace-list-table-card"
        },
        {
          default: () => [
            createVNode(
              CardContent,
              {
                className: "trace-list-table-content"
              },
              {
                default: () => [
                  componentProps.loading
                    ? createVNode(
                        "div",
                        {
                          class: "trace-list-table-empty"
                        },
                        [createTextVNode("加载中...")]
                      )
                    : componentProps.runs.length === 0
                      ? createVNode(
                          "div",
                          {
                            class: "trace-list-table-empty"
                          },
                          [createTextVNode("暂无链路数据")]
                        )
                      : createVNode(
                          "div",
                          {
                            class: "trace-list-table-wrap"
                          },
                          [
                            createVNode(
                              Table,
                              {
                                className: "trace-list-table"
                              },
                              {
                                default: () => [
                                  createVNode(TableHeader, null, {
                                    default: () => [
                                      createVNode(TableRow, null, {
                                        default: () => [
                                          createVNode(
                                            TableHead,
                                            {
                                              className: "trace-col-question"
                                            },
                                            {
                                              default: () => ["用户问题"]
                                            }
                                          ),
                                          createVNode(
                                            TableHead,
                                            {
                                              className: "trace-col-trace-id"
                                            },
                                            {
                                              default: () => ["Trace Id"]
                                            }
                                          ),
                                          createVNode(
                                            TableHead,
                                            {
                                              className: "trace-col-user"
                                            },
                                            {
                                              default: () => ["用户名"]
                                            }
                                          ),
                                          createVNode(
                                            TableHead,
                                            {
                                              className: "trace-col-duration"
                                            },
                                            {
                                              default: () => ["耗时"]
                                            }
                                          ),
                                          createVNode(
                                            TableHead,
                                            {
                                              className: "trace-col-duration"
                                            },
                                            {
                                              default: () => ["首字耗时"]
                                            }
                                          ),
                                          createVNode(
                                            TableHead,
                                            {
                                              className: "trace-col-status"
                                            },
                                            {
                                              default: () => ["状态"]
                                            }
                                          ),
                                          createVNode(
                                            TableHead,
                                            {
                                              className: "trace-col-time"
                                            },
                                            {
                                              default: () => ["执行时间"]
                                            }
                                          ),
                                          createVNode(
                                            TableHead,
                                            {
                                              className: "trace-col-action"
                                            },
                                            {
                                              default: () => ["操作"]
                                            }
                                          )
                                        ]
                                      })
                                    ]
                                  }),
                                  createVNode(TableBody, null, {
                                    default: () => [
                                      componentProps.runs.map((run) =>
                                        createVNode(
                                          TableRow,
                                          {
                                            key: run.traceId,
                                            className: "trace-list-table-row"
                                          },
                                          {
                                            default: () => [
                                              createVNode(
                                                TableCell,
                                                {
                                                  className: "trace-col-question"
                                                },
                                                {
                                                  default: () => [
                                                    renderTextOrEmpty(
                                                      run.question,
                                                      "trace-list-question-text"
                                                    )
                                                  ]
                                                }
                                              ),
                                              createVNode(
                                                TableCell,
                                                {
                                                  className: "trace-col-trace-id"
                                                },
                                                {
                                                  default: () => [
                                                    createVNode(
                                                      TraceIdCell,
                                                      {
                                                        traceId: run.traceId
                                                      },
                                                      null
                                                    )
                                                  ]
                                                }
                                              ),
                                              createVNode(
                                                TableCell,
                                                {
                                                  className: "trace-col-user"
                                                },
                                                {
                                                  default: () => [
                                                    renderTextOrEmpty(
                                                      run.userName || run.username || run.userId
                                                    )
                                                  ]
                                                }
                                              ),
                                              createVNode(
                                                TableCell,
                                                {
                                                  className:
                                                    "trace-col-duration trace-list-duration-cell"
                                                },
                                                {
                                                  default: () => [
                                                    formatDuration(run.durationMs ?? undefined)
                                                  ]
                                                }
                                              ),
                                              createVNode(
                                                TableCell,
                                                {
                                                  className:
                                                    "trace-col-duration trace-list-duration-cell"
                                                },
                                                {
                                                  default: () => [
                                                    run.ttftMs != null
                                                      ? formatDuration(run.ttftMs)
                                                      : renderEmptyPlaceholder()
                                                  ]
                                                }
                                              ),
                                              createVNode(
                                                TableCell,
                                                {
                                                  className:
                                                    "trace-col-status trace-list-status-cell"
                                                },
                                                {
                                                  default: () => [
                                                    createVNode(
                                                      TraceStatusChip,
                                                      {
                                                        status: run.status
                                                      },
                                                      null
                                                    )
                                                  ]
                                                }
                                              ),
                                              createVNode(
                                                TableCell,
                                                {
                                                  className: "trace-col-time"
                                                },
                                                {
                                                  default: () => [
                                                    createVNode(
                                                      RelativeTime,
                                                      {
                                                        value: run.startTime ?? undefined
                                                      },
                                                      null
                                                    )
                                                  ]
                                                }
                                              ),
                                              createVNode(
                                                TableCell,
                                                {
                                                  className:
                                                    "trace-col-action trace-list-action-cell"
                                                },
                                                {
                                                  default: () => [
                                                    createVNode(
                                                      "div",
                                                      {
                                                        class: "trace-list-action-group"
                                                      },
                                                      [
                                                        createVNode(
                                                          Button,
                                                          {
                                                            size: "sm",
                                                            variant: "outline",
                                                            className:
                                                              "trace-list-action-btn trace-list-action-btn-primary",
                                                            title: "弹窗查看节点概览",
                                                            onClick: () => setBriefRun(run)
                                                          },
                                                          {
                                                            default: () => [
                                                              createVNode(
                                                                Eye,
                                                                {
                                                                  class: "runs-table-copy-2"
                                                                },
                                                                null
                                                              ),
                                                              "概览"
                                                            ]
                                                          }
                                                        ),
                                                        createVNode(
                                                          Button,
                                                          {
                                                            size: "sm",
                                                            variant: "ghost",
                                                            className: "trace-list-action-btn",
                                                            title: "进入链路详情页",
                                                            onClick: () =>
                                                              componentProps.onOpenRun(run.traceId)
                                                          },
                                                          {
                                                            default: () => [
                                                              createVNode(
                                                                ArrowUpRight,
                                                                {
                                                                  class: "runs-table-copy-2"
                                                                },
                                                                null
                                                              ),
                                                              "详情"
                                                            ]
                                                          }
                                                        )
                                                      ]
                                                    )
                                                  ]
                                                }
                                              )
                                            ]
                                          }
                                        )
                                      )
                                    ]
                                  })
                                ]
                              }
                            )
                          ]
                        ),
                  createVNode(
                    "div",
                    {
                      class: "trace-list-table-footer"
                    },
                    [
                      createVNode(
                        "span",
                        {
                          class: "trace-list-table-meta"
                        },
                        [
                          createTextVNode("第 "),
                          componentProps.current,
                          createTextVNode(" / "),
                          componentProps.pages,
                          createTextVNode(" 页，共 "),
                          componentProps.total.toLocaleString("zh-CN"),
                          createTextVNode(" 条")
                        ]
                      ),
                      createVNode(
                        "div",
                        {
                          class: "trace-list-pagination"
                        },
                        [
                          createVNode(
                            Button,
                            {
                              className: "trace-list-pagination-btn",
                              variant: "outline",
                              disabled: componentProps.current <= 1 || componentProps.loading,
                              onClick: componentProps.onPrevPage
                            },
                            {
                              default: () => ["上一页"]
                            }
                          ),
                          createVNode(
                            Button,
                            {
                              className: "trace-list-pagination-btn",
                              variant: "outline",
                              disabled:
                                componentProps.current >= componentProps.pages ||
                                componentProps.loading,
                              onClick: componentProps.onNextPage
                            },
                            {
                              default: () => ["下一页"]
                            }
                          )
                        ]
                      )
                    ]
                  )
                ]
              }
            ),
            createVNode(
              BriefDialog,
              {
                run: briefRun.value,
                onClose: () => setBriefRun(null),
                onOpenDetail: componentProps.onOpenRun
              },
              null
            )
          ]
        }
      );
    };
  },
  {
    name: "RunsTable",
    inheritAttrs: false,
    props: ["runs", "loading", "current", "pages", "total", "onOpenRun", "onPrevPage", "onNextPage"]
  }
);
export default RunsTable;
</script>

<style scoped>
:global(.runs-table-copy) {
  height: 0.75rem;
  width: 0.75rem;
}

:global(.runs-table-dialog-title) {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

:global(.runs-table-eye) {
  height: 1rem;
  width: 1rem;
  --tw-text-opacity: 1;
  color: rgb(99 102 241 / var(--tw-text-opacity, 1));
}

:global(.runs-table-copy-2) {
  height: 0.875rem;
  width: 0.875rem;
}

:global(.runs-table-loader2) {
  height: 1rem;
  width: 1rem;
  animation: spin 1s linear infinite;
}

:global(.runs-table-label) {
  font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular;
  font-size: 0.75rem;
  line-height: 1rem;
}

:global(.runs-table-arrow-up-right) {
  margin-right: 0.375rem;
  height: 1rem;
  width: 1rem;
}

@media (min-width: 640px) {
  :global(.runs-table-dialog-content) {
    max-width: 560px;
  }
}

@keyframes spin {
    to {
        transform: rotate(360deg)
    }
}
</style>
