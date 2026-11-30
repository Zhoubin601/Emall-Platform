import { refSetter, mountEffect } from "@/composables/component";
import { defineComponent, computed, shallowRef, type VNodeChild } from "vue";
import { Github } from "lucide-vue-next";
import AgentRawLog from "@/components/agent/AgentRawLog.vue";
import { AgentSidebar } from "@/components/agent/AgentSidebar";
import { useGitHubStars } from "@/hooks/useGitHubStars";
import { getAgentMeta } from "@/services/agentService";
import type { AgentEngineMeta } from "@/types/agent";
export type AgentMetaState = {
  status: "probing";
} | {
  status: "online";
  meta: AgentEngineMeta;
} | {
  status: "offline";
  message: string;
};

// 进页拉一次 /agent/v1/meta 点亮徽标与框架信息块
function useAgentMeta() {
  const state = shallowRef<AgentMetaState>({
    status: "probing"
  });
  const setState = refSetter(state);
  mountEffect(() => {
    let alive = true;
    getAgentMeta().then(meta => {
      if (alive) setState({
        status: "online",
        meta
      });
    }).catch(error => {
      if (alive) {
        setState({
          status: "offline",
          message: (error as Error).message || "连接失败"
        });
      }
    });
    return () => {
      alive = false;
    };
  });
  return state;
}
interface AgentHeaderProps {
  meta: AgentMetaState;
  rawOpen: boolean;
  onToggleRaw: () => void;
}
const AgentHeader = defineComponent((componentProps: AgentHeaderProps, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  const starCount = useGitHubStars();
  const starLabel = computed(() => starCount.value?.toLocaleString("en-US") ?? null);
  const badgeName = computed(() => componentProps.meta.status === "online" ? componentProps.meta.meta.framework : componentProps.meta.status === "probing" ? "探测中" : "离线");
  return () => {
    return <header class="agent-header">
      <div class="agent-brand">
        <span class="agent-wordmark">RAGENT</span>
        <span class="agent-brand-sep">/</span>
        <span class="agent-brand-tag">智能体</span>
      </div>

      <div class="agent-header-center">
        <span class="agent-badge">
          <span class="agent-dot" data-status={componentProps.meta.status} aria-hidden="true" />
          <span class="agent-badge-name">{badgeName.value}</span>
        </span>
        {componentProps.meta.status === "online" ? <span class="agent-badge-model">{componentProps.meta.meta.model || "未配模型"}</span> : null}
        {componentProps.meta.status === "offline" ? <span class="agent-badge-err" title={componentProps.meta.message}>
            连接失败
          </span> : null}
      </div>

      <div class="agent-header-right">
        <a href="https://github.com/nageoffer/ragent" target="_blank" rel="noreferrer" class="agent-head-btn" data-github="true" aria-label="打开 GitHub 仓库">
          <Github class="h-3.5 w-3.5" strokeWidth={1.5} />
          {starLabel.value ? <span class="agent-btn-glyph">{starLabel.value}</span> : null}
        </a>
        <button type="button" class="agent-head-btn" data-on={componentProps.rawOpen} onClick={componentProps.onToggleRaw} aria-pressed={componentProps.rawOpen}>
          <span class="agent-btn-glyph">{"{ }"}</span> 原始帧
        </button>
      </div>
    </header>;
  };
}, {
  name: "AgentHeader",
  inheritAttrs: false,
  props: ["meta", "rawOpen", "onToggleRaw"]
});
interface AgentLayoutProps {
  children?: VNodeChild;
}
export const AgentLayout = defineComponent((componentProps: AgentLayoutProps, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  const rawOpen = shallowRef(false),
    setRawOpen = refSetter(rawOpen);
  const meta = useAgentMeta();
  return () => {
    return <div class="agent-app">
      <AgentHeader meta={meta.value} rawOpen={rawOpen.value} onToggleRaw={() => setRawOpen(v => !v)} />
      <div class="agent-body">
        <AgentSidebar />
        <main class="agent-main">{componentSlots.default?.()}</main>
        {rawOpen.value ? <AgentRawLog onClose={() => setRawOpen(false)} /> : null}
      </div>
    </div>;
  };
}, {
  name: "AgentLayout",
  inheritAttrs: false,
  props: []
});
