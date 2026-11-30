import { mountEffect, watchEffectWithCleanup, resolveElement } from "@/composables/component";
import { defineComponent, computed, shallowRef } from "vue";
import { VirtualList, type VirtualListHandle } from "@/components/ui/virtual-list";
import { AgentTurnItem } from "@/components/agent/AgentTurn";
import { AgentWelcomeScreen } from "@/components/agent/AgentWelcomeScreen";
import { cn } from "@/lib/utils";
import type { AgentMessage, AgentTurn } from "@/types/agent";
interface AgentMessageListProps {
  messages: AgentMessage[];
  isLoading: boolean;
  isStreaming: boolean;
  sessionKey?: string | null;
}

// 用户消息开启新一轮 其后的助手消息全部配对入同一张 Turn 卡
// 一问对多答只出在确认续跑上：挂起那条与续答同属一次提问 拆两张卡会读成问了两次
function groupTurns(messages: AgentMessage[]): AgentTurn[] {
  const turns: AgentTurn[] = [];
  for (const message of messages) {
    if (message.role === "user") {
      turns.push({
        id: message.id,
        index: turns.length + 1,
        user: message,
        assistants: []
      });
    } else {
      const last = turns[turns.length - 1];
      if (last) {
        last.assistants.push(message);
      } else {
        turns.push({
          id: message.id,
          index: turns.length + 1,
          assistants: [message]
        });
      }
    }
  }
  return turns;
}
const AgentMessageRows = defineComponent({ name: "AgentMessageRows", setup(_, { slots }) { return () => <div class="agent-stream-rows">{slots.default?.()}</div>; } });
export const AgentMessageList = defineComponent((componentProps: AgentMessageListProps, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  const virtuosoRef = shallowRef<VirtualListHandle | null>(null);
  const scrollerRef = shallowRef<HTMLElement | null>(null);
  const lastSessionRef = shallowRef<string | null>(null);
  const pendingScrollRef = shallowRef(true);
  const settleTimerRef = shallowRef<number | null>(null);
  const heightScrollRafRef = shallowRef<number | null>(null);
  const prevStreamingRef = shallowRef(false);
  const initialTopMostItemIndex = computed(() => ({
    index: "LAST" as const,
    align: "end" as const
  }));
  const turns = computed(() => groupTurns(componentProps.messages));
  const scrollToBottom = () => {
    virtuosoRef.value?.scrollToIndex({
      index: "LAST",
      align: "end",
      behavior: "auto"
    });
    const scroller = scrollerRef.value;
    if (scroller) {
      scroller.scrollTop = scroller.scrollHeight;
    }
  };
  const stickToBottom = () => {
    const scroller = scrollerRef.value;
    if (!scroller) return;
    scroller.scrollTop = scroller.scrollHeight;
  };
  const handleTotalListHeightChanged = () => {
    if (componentProps.isLoading) {
      return;
    }
    const shouldStick = componentProps.isStreaming || pendingScrollRef.value;
    if (!shouldStick) return;
    if (heightScrollRafRef.value) {
      return;
    }
    heightScrollRafRef.value = window.requestAnimationFrame(() => {
      heightScrollRafRef.value = null;
      if (componentProps.isStreaming) {
        stickToBottom();
      } else {
        scrollToBottom();
      }
    });
  };

  // 三连击选段拦截：阻止浏览器把选区扩散到相邻消息 手动只选中被点击的块级元素
  const handleTripleClickDown = (e: MouseEvent) => {
    if (e.detail < 3) return;
    e.preventDefault();
    const target = e.target;
    const item = e.currentTarget;
    if (!(target instanceof Element) || !(item instanceof HTMLElement)) return;
    const block = target.closest("p, li, h1, h2, h3, h4, h5, h6, pre, blockquote, td, th");
    const container = block && item.contains(block) ? block : item;
    const sel = window.getSelection();
    if (sel) {
      const range = document.createRange();
      range.selectNodeContents(container);
      sel.removeAllRanges();
      sel.addRange(range);
    }
  };

  const Header = computed(() => {
    const Comp = () => <div aria-hidden="true" class="h-6" />;
    Comp;
    return Comp;
  });
  const Footer = computed(() => {
    const Comp = () => <div aria-hidden="true" class="h-6" />;
    Comp;
    return Comp;
  });
  watchEffectWithCleanup(() => {
    const nextKey = componentProps.sessionKey ?? "empty";
    if (lastSessionRef.value !== nextKey) {
      lastSessionRef.value = nextKey;
      pendingScrollRef.value = true;
      if (settleTimerRef.value) {
        window.clearTimeout(settleTimerRef.value);
        settleTimerRef.value = null;
      }
    }
  }, () => [componentProps.sessionKey]);
  watchEffectWithCleanup(() => {
    const wasStreaming = prevStreamingRef.value;
    prevStreamingRef.value = componentProps.isStreaming;
    if (!wasStreaming && componentProps.isStreaming) {
      stickToBottom();
      const timer = window.setTimeout(stickToBottom, 120);
      return () => window.clearTimeout(timer);
    }
    if (wasStreaming && !componentProps.isStreaming) {
      scrollToBottom();
      const timer = window.setTimeout(scrollToBottom, 120);
      const lateTimer = window.setTimeout(scrollToBottom, 360);
      return () => {
        window.clearTimeout(timer);
        window.clearTimeout(lateTimer);
      };
    }
    return;
  }, () => [componentProps.isStreaming, stickToBottom, scrollToBottom]);
  watchEffectWithCleanup(() => {
    if (!pendingScrollRef.value || componentProps.isStreaming || componentProps.isLoading || componentProps.messages.length === 0) {
      return;
    }
    let attempts = 0;
    let rafId = 0;
    let active = true;
    const run = () => {
      scrollToBottom();
      attempts += 1;
      if (attempts < 3) {
        rafId = window.requestAnimationFrame(run);
      }
    };
    run();
    const timer = window.setTimeout(scrollToBottom, 240);
    const lateTimer = window.setTimeout(scrollToBottom, 900);
    const handleLoad = () => {
      if (active) {
        scrollToBottom();
      }
    };
    if (document.readyState === "complete") {
      handleLoad();
    } else {
      window.addEventListener("load", handleLoad, {
        once: true
      });
    }
    if (document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (active) {
          scrollToBottom();
        }
      });
    }
    if (settleTimerRef.value) {
      window.clearTimeout(settleTimerRef.value);
    }
    settleTimerRef.value = window.setTimeout(() => {
      pendingScrollRef.value = false;
      settleTimerRef.value = null;
    }, 1500);
    return () => {
      active = false;
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timer);
      window.clearTimeout(lateTimer);
      if (settleTimerRef.value) {
        window.clearTimeout(settleTimerRef.value);
        settleTimerRef.value = null;
      }
      window.removeEventListener("load", handleLoad);
    };
  }, () => [componentProps.messages.length, componentProps.isStreaming, componentProps.isLoading, componentProps.sessionKey, scrollToBottom]);
  mountEffect(() => {
    return () => {
      if (heightScrollRafRef.value) {
        window.cancelAnimationFrame(heightScrollRafRef.value);
        heightScrollRafRef.value = null;
      }
      if (settleTimerRef.value) {
        window.clearTimeout(settleTimerRef.value);
        settleTimerRef.value = null;
      }
    };
  });
  return () => {
    if (componentProps.messages.length === 0) {
      if (componentProps.isLoading) {
        return <div class="agent-stream h-full" />;
      }
      return <div class="agent-stream h-full">
        <AgentWelcomeScreen />
      </div>;
    }
    return <VirtualList key={componentProps.sessionKey ?? "empty"} ref={element => virtuosoRef.value = resolveElement(element)} data={turns.value} initialTopMostItemIndex={initialTopMostItemIndex.value}
    // 贴底逻辑与工作流版一致：不启用 followOutput 由 streaming effect 与高度变化回调接管
    followOutput={false} scrollerRef={node => {
      scrollerRef.value = node as HTMLElement | null;
    }} totalListHeightChanged={handleTotalListHeightChanged} class="agent-stream h-full" components={{
      Header: Header.value,
      List: AgentMessageRows,
      Footer: Footer.value
    }} itemContent={(_index, turn) => <div data-turn-id={turn.id}
    // 轮距 16px 用 padding 承载 避免 margin 影响 VirtualList 高度测量
    class="pb-4" onMousedown={handleTripleClickDown}>
          <AgentTurnItem turn={turn} />
        </div>} />;
  };
}, {
  name: "AgentMessageList",
  inheritAttrs: false,
  props: ["messages", "isLoading", "isStreaming", "sessionKey"]
});
