<script lang="ts">
import type { VNodeChild } from "vue";
import { defineComponent, createVNode } from "vue";
import { cn } from "@/lib/utils";
export type StatCardTone = "cyan" | "emerald" | "indigo" | "amber" | "sky" | "rose";
interface StatCardProps {
  title: string;
  value: string;
  unit?: string;
  icon: VNodeChild;
  tone: StatCardTone;
}
export const StatCard = defineComponent(
  (componentProps: StatCardProps) => {
    return () => {
      return createVNode(
        "article",
        {
          class: "trace-list-stat-card"
        },
        [
          createVNode(
            "div",
            {
              class: cn("trace-list-stat-icon", `is-${componentProps.tone}`)
            },
            [componentProps.icon]
          ),
          createVNode(
            "div",
            {
              class: "trace-list-stat-content"
            },
            [
              createVNode(
                "p",
                {
                  class: "trace-list-stat-title"
                },
                [componentProps.title]
              ),
              createVNode(
                "div",
                {
                  class: "trace-list-stat-value-row"
                },
                [
                  createVNode(
                    "p",
                    {
                      class: "trace-list-stat-value"
                    },
                    [componentProps.value]
                  ),
                  componentProps.unit
                    ? createVNode(
                        "span",
                        {
                          class: "trace-list-stat-unit"
                        },
                        [componentProps.unit]
                      )
                    : null
                ]
              )
            ]
          )
        ]
      );
    };
  },
  {
    name: "StatCard",
    inheritAttrs: false,
    props: ["title", "value", "unit", "icon", "tone"]
  }
);
export default StatCard;
</script>
