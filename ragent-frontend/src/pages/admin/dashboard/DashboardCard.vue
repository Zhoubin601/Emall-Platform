<script lang="ts">
import type { VNodeChild } from "vue";
import { defineComponent, createVNode } from "vue";
import { ArrowRight, Info } from "lucide-vue-next";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger
} from "@/components/ui/tooltip.vue";
import { cn } from "@/lib/utils";

/**
 * 概览页唯一的卡片外壳。描边负责收边界，投影只压到 1px——
 * 页底 #F7F8FA 与卡面只差一档明度，卡片一"浮"起来，八张卡就成了八块浮块。
 */
export const DashCard = defineComponent(
  (
    componentProps: {
      children?: VNodeChild;
      className?: string;
    },
    { slots: componentSlots }
  ) => {
    return () => {
      return createVNode(
        "section",
        {
          class: cn(
            "dashboard-card-section",
            "dashboard-card-section-2",
            componentProps.className
          )
        },
        [componentSlots.default?.()]
      );
    };
  },
  {
    name: "DashCard",
    inheritAttrs: false,
    props: ["className"]
  }
);

/**
 * 标题旁的口径指针。口径不进正文：一屏并存五段小字谁也不会读，
 * 而删掉它们等于让读者按字面意思猜数字的定义。正文一字不改地收进这里。
 */
export const Hint = defineComponent(
  (
    componentProps: {
      children?: VNodeChild;
    },
    { slots: componentSlots }
  ) => {
    return () => {
      return createVNode(
        TooltipProvider,
        {
          delayDuration: 0
        },
        {
          default: () => [
            createVNode(Tooltip, null, {
              default: () => [
                createVNode(
                  TooltipTrigger,
                  {
                    asChild: true
                  },
                  {
                    default: () => [
                      createVNode(
                        "button",
                        {
                          type: "button",
                          "aria-label": "口径说明",
                          class:
                            "dashboard-card-button"
                        },
                        [
                          createVNode(
                            Info,
                            {
                              class: "dashboard-card-info",
                              "aria-hidden": "true"
                            },
                            null
                          )
                        ]
                      )
                    ]
                  }
                ),
                createVNode(
                  TooltipContent,
                  {
                    side: "top",
                    className: "dashboard-card-tooltip-content"
                  },
                  {
                    default: () => [
                      createVNode(
                        "p",
                        {
                          class: "dashboard-card-text"
                        },
                        [componentSlots.default?.()]
                      )
                    ]
                  }
                )
              ]
            })
          ]
        }
      );
    };
  },
  {
    name: "Hint",
    inheritAttrs: false,
    props: []
  }
);

/**
 * 卡头右上的详情入口。它开的是本卡的弹框而不是跳页，所以是按钮不是链接；
 * 一张卡只开一道门——表格底下再放一个同去处的入口，读者会以为那是另一个地方。
 */
export const DetailButton = defineComponent(
  (componentProps: { onClick: () => void; label?: string }) => {
    return () => {
      return createVNode(
        "button",
        {
          type: "button",
          onClick: componentProps.onClick,
          class: cn(
            "dashboard-card-button-2",
            "dashboard-card-button-3",
            "dashboard-card-button-4"
          )
        },
        [
          componentProps.label === undefined ? "查看详情" : componentProps.label,
          createVNode(
            ArrowRight,
            {
              class: "dashboard-card-info",
              "aria-hidden": "true"
            },
            null
          )
        ]
      );
    };
  },
  {
    name: "DetailButton",
    inheritAttrs: false,
    props: ["onClick", "label"]
  }
);

/** 卡头：标题 + 口径 ⓘ 在左，右侧留给分段器或链接。 */
export const CardHead = defineComponent(
  (componentProps: {
    title: string;
    hint?: VNodeChild;
    action?: VNodeChild;
    className?: string;
  }) => {
    return () => {
      return createVNode(
        "div",
        {
          class: cn(
            "dashboard-card-row",
            componentProps.className
          )
        },
        [
          createVNode(
            "h3",
            {
              class: "dashboard-card-heading"
            },
            [
              componentProps.title,
              componentProps.hint &&
                createVNode(Hint, null, {
                  default: () => [componentProps.hint]
                })
            ]
          ),
          componentProps.action
        ]
      );
    };
  },
  {
    name: "CardHead",
    inheritAttrs: false,
    props: ["title", "hint", "action", "className"]
  }
);
export default DashCard;
</script>

<style scoped>
:where(.dashboard-card-section):is(.dashboard-card-section) {
  min-width: 0px;
  border-radius: 14px;
  border-width: 1px;
  --tw-border-opacity: 1;
  border-color: rgb(234 236 240 / var(--tw-border-opacity, 1));
  --tw-bg-opacity: 1;
  background-color: rgb(255 255 255 / var(--tw-bg-opacity, 1));
  padding: 1.25rem;
}

:where(.dashboard-card-section-2):is(.dashboard-card-section-2) {
  --tw-shadow: 0 1px 2px rgba(16,24,40,0.025);
  --tw-shadow-colored: 0 1px 2px var(--tw-shadow-color);
  box-shadow: var(--tw-ring-offset-shadow, 0 0 #0000), var(--tw-ring-shadow, 0 0 #0000), var(--tw-shadow);
  transition-property: color, background-color, border-color, text-decoration-color, fill, stroke;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;
}

:where(.dashboard-card-section-2):is(.dashboard-card-section-2):hover {
  --tw-border-opacity: 1;
  border-color: rgb(217 221 231 / var(--tw-border-opacity, 1));
}

:global(.dashboard-card-button) {
  display: inline-flex;
  flex-shrink: 0;
  --tw-text-opacity: 1;
  color: rgb(176 184 196 / var(--tw-text-opacity, 1));
  transition-property: color, background-color, border-color, text-decoration-color, fill, stroke;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;
}

:global(.dashboard-card-button:hover) {
  --tw-text-opacity: 1;
  color: rgb(102 112 133 / var(--tw-text-opacity, 1));
}

:global(.dashboard-card-button:focus-visible) {
  border-radius: 0.25rem;
  outline: 2px solid transparent;
  outline-offset: 2px;
  --tw-ring-offset-shadow: var(--tw-ring-inset) 0 0 0 var(--tw-ring-offset-width) var(--tw-ring-offset-color);
  --tw-ring-shadow: var(--tw-ring-inset) 0 0 0 calc(2px + var(--tw-ring-offset-width)) var(--tw-ring-color);
  box-shadow: var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow, 0 0 #0000);
  --tw-ring-opacity: 1;
  --tw-ring-color: rgb(79 110 247 / var(--tw-ring-opacity, 1));
}

:global(.dashboard-card-info) {
  height: 0.875rem;
  width: 0.875rem;
}

:global(.dashboard-card-tooltip-content) {
  max-width: 300px;
}

:global(.dashboard-card-text) {
  font-size: 0.75rem;
  font-weight: 400;
  line-height: 1.625;
}

:global(.dashboard-card-button-2) {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  gap: 0.25rem;
  border-radius: 0.25rem;
  font-size: 0.75rem;
  line-height: 1rem;
  font-weight: 500;
}

:global(.dashboard-card-button-3) {
  --tw-text-opacity: 1;
  color: rgb(79 110 247 / var(--tw-text-opacity, 1));
  transition-property: color, background-color, border-color, text-decoration-color, fill, stroke;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;
}

:global(.dashboard-card-button-3:hover) {
  --tw-text-opacity: 1;
  color: rgb(64 95 232 / var(--tw-text-opacity, 1));
}

:global(.dashboard-card-button-4:focus-visible) {
  outline: 2px solid transparent;
  outline-offset: 2px;
  --tw-ring-offset-shadow: var(--tw-ring-inset) 0 0 0 var(--tw-ring-offset-width) var(--tw-ring-offset-color);
  --tw-ring-shadow: var(--tw-ring-inset) 0 0 0 calc(2px + var(--tw-ring-offset-width)) var(--tw-ring-color);
  box-shadow: var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow, 0 0 #0000);
  --tw-ring-opacity: 1;
  --tw-ring-color: rgb(79 110 247 / var(--tw-ring-opacity, 1));
}

:global(.dashboard-card-row) {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  column-gap: 0.75rem;
  row-gap: 0.375rem;
}

:global(.dashboard-card-heading) {
  display: flex;
  align-items: center;
  gap: 0.375rem;
  font-size: 1rem;
  font-weight: 600;
  line-height: 1.5rem;
  --tw-text-opacity: 1;
  color: rgb(16 24 40 / var(--tw-text-opacity, 1));
}
</style>
