<script lang="ts">
import { defineComponent, computed, createVNode } from "vue";
import { ArrowUpRight } from "lucide-vue-next";
import SourceIcon from "./SourceIcon.vue";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger
} from "../ui/tooltip.vue";
import { cn } from "@/lib/utils";
import { displayExcerpt, displayName, openSource, sourceSite } from "@/lib/source";
import { useChatStore } from "@/stores/chatStore";
import type { SourceRef } from "@/types";
interface SourceCitationProps {
  index: number;
  messageId?: string;
  source?: SourceRef;
}

/**
 * 回答正文中的文档引用角标
 * <p>
 * 角标本身点击展开右侧来源面板；悬浮卡按「站点行 → 标题 → 摘要」自上而下收敛信息，
 * 整卡点击直达原文（外链新窗口 / 本地文件预览页），右上角箭头是该行为的提示
 */
export const SourceCitation = defineComponent(
  (componentProps: SourceCitationProps) => {
    const openSourcesPanel = computed(() => ((state) => state.openSourcesPanel)(useChatStore()));
    const interactive = computed(() => Boolean(componentProps.source && componentProps.messageId));
    const trigger = computed(() =>
      createVNode(
        "button",
        {
          type: "button",
          "data-source-citation": "",
          disabled: !interactive.value,
          onClick: () => {
            if (componentProps.messageId && componentProps.source) {
              openSourcesPanel.value(componentProps.messageId);
            }
          },
          "aria-label": componentProps.source
            ? `查看来源 ${componentProps.index}：${componentProps.source.docName || "未命名文档"}`
            : `来源 ${componentProps.index}`,
          class: cn(
            // align-middle 让胶囊中线咬住正文（flex 容器默认拿盒子底边当基线 会整体悬高）
            // 再抬 2px 补上西文 x-height 中线与汉字中线的差
            "source-citation-button",
            "source-citation-button-2",
            "source-citation-button-3",
            interactive.value &&
              "source-citation-button-4",
            !interactive.value && "source-citation-button-5"
          )
        },
        [componentProps.index]
      )
    );
    return () => {
      const source = componentProps.source;
      if (!source) {
        return trigger.value;
      }
      const _derived = computed(() => displayName(source));
      const excerpt = computed(() => displayExcerpt(source.excerpt));
      return createVNode(
        TooltipProvider,
        {
          delayDuration: 180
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
                    default: () => [trigger.value]
                  }
                ),
                createVNode(
                  TooltipContent,
                  {
                    side: "top",
                    align: "start",
                    sideOffset: 8,
                    className: cn(
                      "source-citation-tooltip-content",
                      "source-citation-tooltip-content-2",
                      "source-citation-tooltip-content-3"
                    )
                  },
                  {
                    default: () => [
                      createVNode(
                        "div",
                        {
                          role: "link",
                          title: source.docName || "查看来源",
                          onClick: () => openSource(source),
                          class: cn(
                            "group source-citation-section",
                            "source-citation-section-2"
                          )
                        },
                        [
                          createVNode(
                            "div",
                            {
                              class: "source-citation-row"
                            },
                            [
                              createVNode(
                                SourceIcon,
                                {
                                  source: source,
                                  className: "source-citation-source-icon"
                                },
                                null
                              ),
                              createVNode(
                                "span",
                                {
                                  class:
                                    "source-citation-label"
                                },
                                [sourceSite(source)]
                              ),
                              createVNode(
                                "span",
                                {
                                  class:
                                    "source-citation-label-2"
                                },
                                [componentProps.index]
                              ),
                              createVNode(
                                ArrowUpRight,
                                {
                                  class:
                                    "source-citation-arrow-up-right"
                                },
                                null
                              )
                            ]
                          ),
                          createVNode(
                            "p",
                            {
                              class: "source-citation-text"
                            },
                            [_derived.value.title]
                          ),
                          _derived.value.detail
                            ? createVNode(
                                "p",
                                {
                                  class:
                                    "source-citation-text-2"
                                },
                                [_derived.value.detail]
                              )
                            : null,
                          excerpt.value
                            ? createVNode(
                                "p",
                                {
                                  class:
                                    "source-citation-text-3"
                                },
                                [excerpt.value]
                              )
                            : null
                        ]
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
    name: "SourceCitation",
    inheritAttrs: false,
    props: ["index", "messageId", "source"]
  }
);
export default SourceCitation;
</script>

<style scoped>
:where(.source-citation-button):is(.source-citation-button) {
  position: relative;
  top: -2px;
  margin-left: 1px;
  margin-right: 1px;
  display: inline-flex;
  height: 17px;
  min-width: 17px;
  align-items: center;
  justify-content: center;
  vertical-align: middle;
}

:where(.source-citation-button-2):is(.source-citation-button-2) {
  border-radius: 9999px;
  --tw-bg-opacity: 1;
  background-color: rgb(240 240 241 / var(--tw-bg-opacity, 1));
  padding-left: 5px;
  padding-right: 5px;
  font-family: ui-sans-serif, system-ui, sans-serif, "Apple Color Emoji", "Segoe UI Emoji", "Segoe UI Symbol", "Noto Color Emoji";
  font-size: 10px;
  font-weight: 500;
  line-height: 1;
  --tw-text-opacity: 1;
  color: rgb(138 143 148 / var(--tw-text-opacity, 1));
}

:where(.source-citation-button-3):is(.source-citation-button-3) {
  outline: 2px solid transparent;
  outline-offset: 2px;
  transition-property: color, background-color, border-color, text-decoration-color, fill, stroke;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;
}

:where(.source-citation-button-3):is(.source-citation-button-3):is(.dark *) {
  --tw-bg-opacity: 1;
  background-color: rgb(42 42 44 / var(--tw-bg-opacity, 1));
  --tw-text-opacity: 1;
  color: rgb(161 161 170 / var(--tw-text-opacity, 1));
}

:where(.source-citation-button-4):is(.source-citation-button-4) {
  cursor: pointer;
}

:where(.source-citation-button-4):is(.source-citation-button-4):hover {
  --tw-bg-opacity: 1;
  background-color: rgb(228 228 230 / var(--tw-bg-opacity, 1));
  --tw-text-opacity: 1;
  color: rgb(82 82 91 / var(--tw-text-opacity, 1));
}

:where(.source-citation-button-4):is(.source-citation-button-4):focus-visible {
  --tw-ring-offset-shadow: var(--tw-ring-inset) 0 0 0 var(--tw-ring-offset-width) var(--tw-ring-offset-color);
  --tw-ring-shadow: var(--tw-ring-inset) 0 0 0 calc(2px + var(--tw-ring-offset-width)) var(--tw-ring-color);
  box-shadow: var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow, 0 0 #0000);
  --tw-ring-opacity: 1;
  --tw-ring-color: rgb(212 212 216 / var(--tw-ring-opacity, 1));
  --tw-ring-offset-width: 1px;
}

:where(.source-citation-button-4):is(.source-citation-button-4):hover:is(.dark *) {
  --tw-bg-opacity: 1;
  background-color: rgb(63 63 70 / var(--tw-bg-opacity, 1));
  --tw-text-opacity: 1;
  color: rgb(228 228 231 / var(--tw-text-opacity, 1));
}

:where(.source-citation-button-5):is(.source-citation-button-5) {
  cursor: default;
}

:global(.source-citation-tooltip-content) {
  width: 360px;
  max-width: calc(100vw - 32px);
  border-radius: 1rem;
  border-width: 1px;
  --tw-border-opacity: 1;
  border-color: rgb(237 237 238 / var(--tw-border-opacity, 1));
  --tw-bg-opacity: 1;
  background-color: rgb(255 255 255 / var(--tw-bg-opacity, 1));
  padding: 0px;
}

:global(.source-citation-tooltip-content-2) {
  --tw-text-opacity: 1;
  color: rgb(26 26 26 / var(--tw-text-opacity, 1));
  --tw-shadow: 0 16px 48px -12px rgba(0,0,0,0.18);
  --tw-shadow-colored: 0 16px 48px -12px var(--tw-shadow-color);
  box-shadow: var(--tw-ring-offset-shadow, 0 0 #0000), var(--tw-ring-shadow, 0 0 #0000), var(--tw-shadow);
}

:global(.source-citation-tooltip-content-3:is(.dark *)) {
  --tw-border-opacity: 1;
  border-color: rgb(58 58 62 / var(--tw-border-opacity, 1));
  --tw-bg-opacity: 1;
  background-color: rgb(31 31 33 / var(--tw-bg-opacity, 1));
  --tw-text-opacity: 1;
  color: rgb(244 244 245 / var(--tw-text-opacity, 1));
}

:where(.source-citation-section):is(.source-citation-section) {
  cursor: pointer;
  border-radius: 1rem;
  padding: 1rem;
  transition-property: color, background-color, border-color, text-decoration-color, fill, stroke;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;
}

:where(.source-citation-section-2):is(.source-citation-section-2):hover {
  --tw-bg-opacity: 1;
  background-color: rgb(250 250 250 / var(--tw-bg-opacity, 1));
}

:where(.source-citation-section-2):is(.source-citation-section-2):hover:is(.dark *) {
  --tw-bg-opacity: 1;
  background-color: rgb(38 38 42 / var(--tw-bg-opacity, 1));
}

:where(.source-citation-row):is(.source-citation-row) {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

:where(.source-citation-source-icon):is(.source-citation-source-icon) {
  height: 1rem;
  width: 1rem;
  flex-shrink: 0;
}

:where(.source-citation-label):is(.source-citation-label) {
  min-width: 0px;
  flex: 1 1 0%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12px;
  --tw-text-opacity: 1;
  color: rgb(138 143 148 / var(--tw-text-opacity, 1));
}

:where(.source-citation-label):is(.source-citation-label):is(.dark *) {
  --tw-text-opacity: 1;
  color: rgb(161 161 170 / var(--tw-text-opacity, 1));
}

:where(.source-citation-label-2):is(.source-citation-label-2) {
  display: flex;
  height: 17px;
  min-width: 17px;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border-radius: 9999px;
  --tw-bg-opacity: 1;
  background-color: rgb(242 242 243 / var(--tw-bg-opacity, 1));
  padding-left: 0.25rem;
  padding-right: 0.25rem;
  font-size: 10px;
  font-weight: 500;
  --tw-text-opacity: 1;
  color: rgb(138 143 148 / var(--tw-text-opacity, 1));
}

:where(.source-citation-label-2):is(.source-citation-label-2):is(.dark *) {
  --tw-bg-opacity: 1;
  background-color: rgb(63 63 70 / var(--tw-bg-opacity, 1));
  --tw-text-opacity: 1;
  color: rgb(212 212 216 / var(--tw-text-opacity, 1));
}

:where(.source-citation-arrow-up-right):is(.source-citation-arrow-up-right) {
  height: 0.875rem;
  width: 0.875rem;
  flex-shrink: 0;
  --tw-text-opacity: 1;
  color: rgb(198 198 202 / var(--tw-text-opacity, 1));
  transition-property: color, background-color, border-color, text-decoration-color, fill, stroke;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;
}

.group:hover :where(.source-citation-arrow-up-right):is(.source-citation-arrow-up-right) {
  --tw-text-opacity: 1;
  color: rgb(138 143 148 / var(--tw-text-opacity, 1));
}

:where(.source-citation-arrow-up-right):is(.source-citation-arrow-up-right):is(.dark *) {
  --tw-text-opacity: 1;
  color: rgb(92 92 99 / var(--tw-text-opacity, 1));
}

.group:hover :where(.source-citation-arrow-up-right):is(.source-citation-arrow-up-right):is(.dark *) {
  --tw-text-opacity: 1;
  color: rgb(161 161 170 / var(--tw-text-opacity, 1));
}

:where(.source-citation-text):is(.source-citation-text) {
  margin-top: 0.625rem;
  overflow: hidden;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  font-size: 13.5px;
  font-weight: 600;
  line-height: 1.5;
}

:where(.source-citation-text-2):is(.source-citation-text-2) {
  margin-top: 0.25rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 11px;
  --tw-text-opacity: 1;
  color: rgb(168 173 179 / var(--tw-text-opacity, 1));
}

:where(.source-citation-text-2):is(.source-citation-text-2):is(.dark *) {
  --tw-text-opacity: 1;
  color: rgb(143 143 152 / var(--tw-text-opacity, 1));
}

:where(.source-citation-text-3):is(.source-citation-text-3) {
  margin-top: 0.75rem;
  overflow: hidden;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 4;
  border-top-width: 1px;
  --tw-border-opacity: 1;
  border-color: rgb(241 241 242 / var(--tw-border-opacity, 1));
  padding-top: 0.75rem;
  font-size: 12.5px;
  line-height: 1.75;
  --tw-text-opacity: 1;
  color: rgb(115 119 125 / var(--tw-text-opacity, 1));
}

:where(.source-citation-text-3):is(.source-citation-text-3):is(.dark *) {
  --tw-border-opacity: 1;
  border-color: rgb(58 58 62 / var(--tw-border-opacity, 1));
  --tw-text-opacity: 1;
  color: rgb(196 196 203 / var(--tw-text-opacity, 1));
}
</style>
