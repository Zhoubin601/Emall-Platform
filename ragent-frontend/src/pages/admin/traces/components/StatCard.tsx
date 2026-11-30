import type { VNodeChild } from "vue";
import { defineComponent } from "vue";
import { cn } from "@/lib/utils";
export type StatCardTone = "cyan" | "emerald" | "indigo" | "amber" | "sky" | "rose";
interface StatCardProps {
  title: string;
  value: string;
  unit?: string;
  icon: VNodeChild;
  tone: StatCardTone;
}
export const StatCard = defineComponent((componentProps: StatCardProps, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  return () => {
    return <article class="trace-list-stat-card">
      <div class={cn("trace-list-stat-icon", `is-${componentProps.tone}`)}>{componentProps.icon}</div>
      <div class="trace-list-stat-content">
        <p class="trace-list-stat-title">{componentProps.title}</p>
        <div class="trace-list-stat-value-row">
          <p class="trace-list-stat-value">{componentProps.value}</p>
          {componentProps.unit ? <span class="trace-list-stat-unit">{componentProps.unit}</span> : null}
        </div>
      </div>
    </article>;
  };
}, {
  name: "StatCard",
  inheritAttrs: false,
  props: ["title", "value", "unit", "icon", "tone"]
});
