import type { VNodeChild } from "vue";
import { defineComponent } from "vue";
import { Card, CardContent } from "@/components/ui/card";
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
export const PageHeader = defineComponent((componentProps: PageHeaderProps, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  return () => {
    return <Card className="trace-list-header-card" v-slots={{
      default: () => [<CardContent className="trace-list-header-content" v-slots={{
        default: () => [<div class="trace-list-header-copy">
          <p class="trace-list-header-tag">{componentProps.tag}</p>
          <h1 class="trace-list-header-title">{componentProps.title}</h1>
          <p class="trace-list-header-description">{componentProps.description}</p>
          {componentProps.meta ? <div class="trace-list-header-meta">{componentProps.meta}</div> : null}
        </div>, componentProps.actions ? <div class="trace-list-header-actions">{componentProps.actions}</div> : (componentProps.kpis === undefined ? [] : componentProps.kpis).length > 0 ? <div class="trace-list-kpi-group">
            {(componentProps.kpis === undefined ? [] : componentProps.kpis).map(kpi => <div key={kpi.key} class={`trace-list-kpi-pill trace-list-kpi-pill--${kpi.key.toLowerCase()}`}>
                <span class="trace-list-kpi-icon">{kpi.icon}</span>
                <div class="trace-list-kpi-text">
                  <p class="trace-list-kpi-label">{kpi.label}</p>
                  <p class="trace-list-kpi-value">{kpi.value}</p>
                </div>
              </div>)}
          </div> : null]
      }} />]
    }} />;
  };
}, {
  name: "PageHeader",
  inheritAttrs: false,
  props: ["tag", "title", "description", "kpis", "actions", "meta"]
});
