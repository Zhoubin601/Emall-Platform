<script lang="ts">
import { createVNode, defineComponent, shallowRef } from "vue";
import { refSetter, watchEffectWithCleanup } from "@/composables/component";
import { cn } from "@/lib/utils";
export interface QuestionRailItem {
  id: string;
  flatIndex: number;
  text: string;
}
interface QuestionRailProps {
  items: QuestionRailItem[];
  activeId: string | null;
  onSelect: (flatIndex: number) => void;
}
export const QuestionRail = defineComponent(
  (componentProps: QuestionRailProps) => {
    const expanded = shallowRef(false),
      setExpanded = refSetter(expanded);
    const activeRef = shallowRef<HTMLLIElement | null>(null);
    watchEffectWithCleanup(
      () => {
        if (!expanded.value) return;
        activeRef.value?.scrollIntoView({
          block: "nearest"
        });
      },
      () => [expanded.value, componentProps.activeId]
    );
    return () => {
      if (componentProps.items.length < 2) return null;
      return createVNode(
        "div",
        {
          class:
            "question-rail-section",
          onMouseenter: () => setExpanded(true),
          onMouseleave: () => setExpanded(false)
        },
        [
          createVNode(
            "div",
            {
              class: cn(
                "question-rail-section-2",
                expanded.value
                  ? "question-rail-section-3"
                  : "question-rail-section-4"
              )
            },
            [
              createVNode(
                "ul",
                {
                  class: cn(
                    "sidebar-scroll question-rail-ul",
                    expanded.value ? "question-rail-ul-2" : "question-rail-ul-3"
                  )
                },
                [
                  componentProps.items.map((item) => {
                    const isActive = item.id === componentProps.activeId;
                    return createVNode(
                      "li",
                      {
                        key: item.id,
                        ref: isActive ? activeRef : undefined,
                        class: "question-rail-li"
                      },
                      [
                        createVNode(
                          "button",
                          {
                            type: "button",
                            onClick: () => componentProps.onSelect(item.flatIndex),
                            class: cn(
                              "question-rail-button",
                              expanded.value
                                ? "question-rail-button-2"
                                : "question-rail-button-3"
                            ),
                            "aria-label": item.text
                          },
                          [
                            expanded.value
                              ? createVNode(
                                  "span",
                                  {
                                    class: cn(
                                      "question-rail-label",
                                      isActive ? "question-rail-label-2" : "question-rail-label-3"
                                    )
                                  },
                                  [item.text]
                                )
                              : null,
                            createVNode(
                              "span",
                              {
                                "aria-hidden": "true",
                                class: cn(
                                  "question-rail-marker",
                                  isActive ? "question-rail-marker-2" : "question-rail-marker-3"
                                )
                              },
                              null
                            )
                          ]
                        )
                      ]
                    );
                  })
                ]
              )
            ]
          )
        ]
      );
    };
  },
  {
    name: "QuestionRail",
    inheritAttrs: false,
    props: ["items", "activeId", "onSelect"]
  }
);
export default QuestionRail;
</script>

<style scoped>
:where(.question-rail-section):is(.question-rail-section) {
  pointer-events: auto;
  position: absolute;
  right: 0.75rem;
  top: 50%;
  z-index: 30;
  display: none;
  --tw-translate-y: -50%;
  transform: translate(var(--tw-translate-x), var(--tw-translate-y)) rotate(var(--tw-rotate)) skewX(var(--tw-skew-x)) skewY(var(--tw-skew-y)) scaleX(var(--tw-scale-x)) scaleY(var(--tw-scale-y));
}

:where(.question-rail-section-2):is(.question-rail-section-2) {
  transition-property: all;
  transition-duration: 200ms;
  transition-timing-function: cubic-bezier(0, 0, 0.2, 1);
}

:where(.question-rail-section-3):is(.question-rail-section-3) {
  width: 260px;
  border-radius: 1rem;
  border-width: 1px;
  --tw-border-opacity: 1;
  border-color: rgb(229 229 229 / var(--tw-border-opacity, 1));
  --tw-bg-opacity: 1;
  background-color: rgb(255 255 255 / var(--tw-bg-opacity, 1));
  padding-left: 0.375rem;
  padding-right: 0.375rem;
  padding-top: 0.5rem;
  padding-bottom: 0.5rem;
  --tw-shadow: 0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1);
  --tw-shadow-colored: 0 10px 15px -3px var(--tw-shadow-color), 0 4px 6px -4px var(--tw-shadow-color);
  box-shadow: var(--tw-ring-offset-shadow, 0 0 #0000), var(--tw-ring-shadow, 0 0 #0000), var(--tw-shadow);
}

:where(.question-rail-section-4):is(.question-rail-section-4) {
  width: 28px;
  background-color: transparent;
}

:where(.question-rail-ul):is(.question-rail-ul) {
  display: flex;
  max-height: 60vh;
  flex-direction: column;
  overflow-y: auto;
}

:where(.question-rail-ul-2):is(.question-rail-ul-2) {
  align-items: stretch;
  gap: 0.125rem;
}

:where(.question-rail-ul-3):is(.question-rail-ul-3) {
  align-items: flex-end;
  gap: 26px;
  padding-top: 0.5rem;
  padding-bottom: 0.5rem;
}

:where(.question-rail-li):is(.question-rail-li) {
  list-style-type: none;
}

:where(.question-rail-button):is(.question-rail-button) {
  display: flex;
  width: 100%;
  align-items: center;
  transition-property: color, background-color, border-color, text-decoration-color, fill, stroke;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;
}

:where(.question-rail-button-2):is(.question-rail-button-2) {
  gap: 0.75rem;
  border-radius: 0.375rem;
  padding-left: 0.75rem;
  padding-right: 0.75rem;
  padding-top: 0.375rem;
  padding-bottom: 0.375rem;
}

:where(.question-rail-button-2):is(.question-rail-button-2):hover {
  --tw-bg-opacity: 1;
  background-color: rgb(245 245 245 / var(--tw-bg-opacity, 1));
}

:where(.question-rail-button-3):is(.question-rail-button-3) {
  justify-content: flex-end;
}

:where(.question-rail-label):is(.question-rail-label) {
  flex: 1 1 0%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  text-align: left;
  font-size: 13px;
  transition-property: color, background-color, border-color, text-decoration-color, fill, stroke;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;
}

:where(.question-rail-label-2):is(.question-rail-label-2) {
  font-weight: 500;
  --tw-text-opacity: 1;
  color: rgb(59 130 246 / var(--tw-text-opacity, 1));
}

:where(.question-rail-label-3):is(.question-rail-label-3) {
  --tw-text-opacity: 1;
  color: rgb(102 102 102 / var(--tw-text-opacity, 1));
}

:where(.question-rail-marker):is(.question-rail-marker) {
  display: inline-block;
  width: 14px;
  flex-shrink: 0;
  border-radius: 9999px;
  transition-property: all;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;
}

:where(.question-rail-marker-2):is(.question-rail-marker-2) {
  height: 3px;
  --tw-bg-opacity: 1;
  background-color: rgb(37 99 235 / var(--tw-bg-opacity, 1));
}

:where(.question-rail-marker-3):is(.question-rail-marker-3) {
  height: 1.5px;
  --tw-bg-opacity: 1;
  background-color: rgb(212 212 212 / var(--tw-bg-opacity, 1));
}

@media (min-width: 1024px) {
  :where(.question-rail-section):is(.question-rail-section) {
    display: block;
  }
}
</style>
