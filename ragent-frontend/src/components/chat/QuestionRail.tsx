import { refSetter, watchEffectWithCleanup } from "@/composables/component";
import { defineComponent, shallowRef } from "vue";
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
export const QuestionRail = defineComponent((componentProps: QuestionRailProps, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  const expanded = shallowRef(false),
    setExpanded = refSetter(expanded);
  const activeRef = shallowRef<HTMLLIElement | null>(null);
  watchEffectWithCleanup(() => {
    if (!expanded.value) return;
    activeRef.value?.scrollIntoView({
      block: "nearest"
    });
  }, () => [expanded.value, componentProps.activeId]);
  return () => {
    if (componentProps.items.length < 2) return null;
    return <div class="pointer-events-auto absolute right-3 top-1/2 z-30 -translate-y-1/2 hidden lg:block" onMouseenter={() => setExpanded(true)} onMouseleave={() => setExpanded(false)}>
      <div class={cn("transition-all duration-200 ease-out", expanded.value ? "w-[260px] rounded-2xl border border-[#E5E5E5] bg-white px-1.5 py-2 shadow-lg" : "w-[28px] bg-transparent")}>
        <ul class={cn("flex max-h-[60vh] flex-col overflow-y-auto sidebar-scroll", expanded.value ? "items-stretch gap-0.5" : "items-end gap-[26px] py-2")}>
          {componentProps.items.map(item => {
            const isActive = item.id === componentProps.activeId;
            return <li key={item.id} ref={isActive ? activeRef : undefined} class="list-none">
                <button type="button" onClick={() => componentProps.onSelect(item.flatIndex)} class={cn("flex w-full items-center transition-colors", expanded.value ? "gap-3 rounded-md px-3 py-1.5 hover:bg-[#F5F5F5]" : "justify-end")} aria-label={item.text}>
                  {expanded.value ? <span class={cn("flex-1 truncate text-left text-[13px] transition-colors", isActive ? "font-medium text-[#3B82F6]" : "text-[#666666]")}>
                      {item.text}
                    </span> : null}
                  <span aria-hidden="true" class={cn("inline-block w-[14px] shrink-0 rounded-full transition-all", isActive ? "h-[3px] bg-[#2563EB]" : "h-[1.5px] bg-[#D4D4D4]")} />
                </button>
              </li>;
          })}
        </ul>
      </div>
    </div>;
  };
}, {
  name: "QuestionRail",
  inheritAttrs: false,
  props: ["items", "activeId", "onSelect"]
});
