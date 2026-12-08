<script lang="ts">
import type { VNodeChild } from "vue";
import { defineComponent, createVNode } from "vue";
import { Card, CardContent } from "@/components/ui/card.vue";
export type TraceHeaderKpi = {
  key: string;
  icon: VNodeChild;
  label: string;
  value: string;
};
interface PageHeaderProps {
  tag: string;
  title: string;
  description: string;
  kpis?: TraceHeaderKpi[];
  actions?: VNodeChild;
  meta?: VNodeChild;
}
export const PageHeader = defineComponent(
  (componentProps: PageHeaderProps) => {
    return () => {
      return createVNode(
        Card,
        {
          className: "trace-list-header-card"
        },
        {
          default: () => [
            createVNode(
              CardContent,
              {
                className: "trace-list-header-content"
              },
              {
                default: () => [
                  createVNode(
                    "div",
                    {
                      class: "trace-list-header-copy"
                    },
                    [
                      createVNode(
                        "p",
                        {
                          class: "trace-list-header-tag"
                        },
                        [componentProps.tag]
                      ),
                      createVNode(
                        "h1",
                        {
                          class: "trace-list-header-title"
                        },
                        [componentProps.title]
                      ),
                      createVNode(
                        "p",
                        {
                          class: "trace-list-header-description"
                        },
                        [componentProps.description]
                      ),
                      componentProps.meta
                        ? createVNode(
                            "div",
                            {
                              class: "trace-list-header-meta"
                            },
                            [componentProps.meta]
                          )
                        : null
                    ]
                  ),
                  componentProps.actions
                    ? createVNode(
                        "div",
                        {
                          class: "trace-list-header-actions"
                        },
                        [componentProps.actions]
                      )
                    : (componentProps.kpis === undefined ? [] : componentProps.kpis).length > 0
                      ? createVNode(
                          "div",
                          {
                            class: "trace-list-kpi-group"
                          },
                          [
                            (componentProps.kpis === undefined ? [] : componentProps.kpis).map(
                              (kpi) =>
                                createVNode(
                                  "div",
                                  {
                                    key: kpi.key,
                                    class: `trace-list-kpi-pill trace-list-kpi-pill--${kpi.key.toLowerCase()}`
                                  },
                                  [
                                    createVNode(
                                      "span",
                                      {
                                        class: "trace-list-kpi-icon"
                                      },
                                      [kpi.icon]
                                    ),
                                    createVNode(
                                      "div",
                                      {
                                        class: "trace-list-kpi-text"
                                      },
                                      [
                                        createVNode(
                                          "p",
                                          {
                                            class: "trace-list-kpi-label"
                                          },
                                          [kpi.label]
                                        ),
                                        createVNode(
                                          "p",
                                          {
                                            class: "trace-list-kpi-value"
                                          },
                                          [kpi.value]
                                        )
                                      ]
                                    )
                                  ]
                                )
                            )
                          ]
                        )
                      : null
                ]
              }
            )
          ]
        }
      );
    };
  },
  {
    name: "PageHeader",
    inheritAttrs: false,
    props: ["tag", "title", "description", "kpis", "actions", "meta"]
  }
);
export default PageHeader;
</script>
