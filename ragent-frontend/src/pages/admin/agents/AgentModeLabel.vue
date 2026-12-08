<script lang="ts">
import { defineComponent, Fragment, createTextVNode, createVNode } from "vue";
import type { OrchestrationMode } from "@/services/agentProfileService";
const MODE_LABEL: Record<OrchestrationMode, string> = {
  WORKFLOW: "WorkFlow",
  AGENT: "Agent"
};
export const OTHER_MODE_LABEL: Record<OrchestrationMode, string> = {
  WORKFLOW: "Agent",
  AGENT: "WorkFlow"
};

/**
 * 执行架构标识，作为两个智能体页面副标题的前缀
 *
 * <p>它就是一句关于本页的说明，与副标题同层，所以不另起视觉层次也不套容器
 */
export const AgentModeLabel = defineComponent(
  (componentProps: { mode: OrchestrationMode }) => {
    return () => {
      return createVNode(Fragment, null, [
        createVNode(
          "span",
          {
            class: "agent-mode-label-label",
            title: `由 ragent.engine.type 配置，控制台只读；${OTHER_MODE_LABEL[componentProps.mode]} 架构的槽位暂不参与运行`
          },
          [MODE_LABEL[componentProps.mode], createTextVNode(" 架构")]
        ),
        createVNode(
          "span",
          {
            class: "agent-mode-label-label-2"
          },
          [createTextVNode("\xB7")]
        )
      ]);
    };
  },
  {
    name: "AgentModeLabel",
    inheritAttrs: false,
    props: ["mode"]
  }
);
export default AgentModeLabel;
</script>

<style scoped>
:where(.agent-mode-label-label):is(.agent-mode-label-label) {
  font-weight: 500;
  --tw-text-opacity: 1;
  color: rgb(71 85 105 / var(--tw-text-opacity, 1));
}

:where(.agent-mode-label-label-2):is(.agent-mode-label-label-2) {
  margin-left: 0.375rem;
  margin-right: 0.375rem;
  --tw-text-opacity: 1;
  color: rgb(148 163 184 / var(--tw-text-opacity, 1));
}
</style>
