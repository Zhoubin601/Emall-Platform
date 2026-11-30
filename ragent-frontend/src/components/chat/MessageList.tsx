import { refSetter, mountEffect, watchEffectWithCleanup, resolveElement } from "@/composables/component";
import { defineComponent, computed, shallowRef } from "vue";
import { VirtualList, type VirtualListHandle } from "@/components/ui/virtual-list";
import { MessageItem } from "@/components/chat/MessageItem";
import { QuestionRail, type QuestionRailItem } from "@/components/chat/QuestionRail";
import { WelcomeScreen } from "@/components/chat/WelcomeScreen";
import { cn } from "@/lib/utils";
import { useChatStore } from "@/stores/chatStore";
import type { Message } from "@/types";
interface MessageListProps {
  messages: Message[];
  isLoading: boolean;
  isStreaming: boolean;
  sessionKey?: string | null;
}
const MessageRows = defineComponent({ name: "MessageRows", setup(_, { slots }) { return () => <div class="mx-auto max-w-[840px] space-y-10 px-6 pt-10 pb-2 md:px-8">{slots.default?.()}</div>; } });
export const MessageList = defineComponent((componentProps: MessageListProps, {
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
  const recommendReveal = computed(() => (state => state.recommendReveal)(useChatStore()));
  const initialTopMostItemIndex = computed(() => ({
    index: "LAST" as const,
    align: "end" as const
  }));
  const visibleEnd = shallowRef(0),
    setVisibleEnd = refSetter(visibleEnd);
  const userQuestions = computed<QuestionRailItem[]>(() => {
    const items: QuestionRailItem[] = [];
    componentProps.messages.forEach((msg, flatIndex) => {
      if (msg.role !== "user") return;
      const text = msg.content.replace(/\s+/g, " ").trim();
      if (!text) return;
      items.push({
        id: msg.id,
        flatIndex,
        text
      });
    });
    return items;
  });
  const activeQuestionId = computed(() => {
    if (userQuestions.value.length === 0) return null;
    let last: string | null = userQuestions.value[0].id;
    for (const q of userQuestions.value) {
      if (q.flatIndex <= visibleEnd.value) {
        last = q.id;
      } else {
        break;
      }
    }
    return last;
  });
  const handleSelectQuestion = (flatIndex: number) => {
    virtuosoRef.value?.scrollToIndex({
      index: flatIndex,
      align: "start",
      behavior: "smooth"
    });
  };
  const handleRangeChanged = (range: {
    startIndex: number;
    endIndex: number;
  }) => {
    setVisibleEnd(range.endIndex);
  };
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

  // Intercept triple-click at mousedown phase to prevent browser from
  // extending paragraph selection across sibling message boundaries.
  // preventDefault() stops the default selection, then we manually select
  // only the clicked block-level element's contents.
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

  const Footer = computed(() => {
    const Comp = () => <div aria-hidden="true" class="h-8" />;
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

  // 展开推荐面板后把该条滚入视口：直接量真实 DOM 几何 不依赖 VirtualList 的尺寸缓存
  // 缓存滞后会按面板展开前的旧高度欠滚 使变高的面板落到折叠线下 被输入框遮挡
  // 面板从骨架→问题会再次变高 故 ready 时会重新触发本效果按最终高度对齐 并在淡入动画结束后补一次精确贴齐
  watchEffectWithCleanup(() => {
    if (!recommendReveal.value) return;
    const revealId = recommendReveal.value.id;
    const revealBottom = (behavior: ScrollBehavior) => {
      const scroller = scrollerRef.value;
      if (!scroller) return;
      const el = scroller.querySelector<HTMLElement>(`[data-message-id="${CSS.escape(revealId)}"]`);
      if (!el) return;
      const gap = 12; // 面板底部与输入框留出的呼吸间距
      const delta = el.getBoundingClientRect().bottom - (scroller.getBoundingClientRect().bottom - gap);
      // 仅在被遮挡时下滚露出 已完整可见则不上滚 避免打断阅读
      if (delta > 0) {
        scroller.scrollTo({
          top: scroller.scrollTop + delta,
          behavior
        });
      }
    };
    const smoothTimer = window.setTimeout(() => revealBottom("smooth"), 100);
    const snapTimer = window.setTimeout(() => revealBottom("auto"), 420);
    return () => {
      window.clearTimeout(smoothTimer);
      window.clearTimeout(snapTimer);
    };
  }, () => [recommendReveal.value]);
  return () => {
    if (componentProps.messages.length === 0) {
      if (componentProps.isLoading) {
        return <div class="h-full" />;
      }
      return <WelcomeScreen />;
    }
    return <div class="relative h-full">
      <VirtualList key={componentProps.sessionKey ?? "empty"} ref={element => virtuosoRef.value = resolveElement(element)} data={componentProps.messages} initialTopMostItemIndex={initialTopMostItemIndex.value}
      // 不启用 followOutput 自动贴底：发送/流式贴底由 streaming effect 与 totalListHeightChanged 负责，
      // 会话加载贴底由布局 effect 负责。若开启，展开推荐/来源等“已到底后条目变高”会被当作新内容触发贴底，
      // 把变高的最后一条（回答+面板）顶得超出视口、回答被推到可视区上方
      followOutput={false} scrollerRef={node => {
        scrollerRef.value = node as HTMLElement | null;
      }} totalListHeightChanged={handleTotalListHeightChanged} rangeChanged={handleRangeChanged} class="h-full" components={{
        List: MessageRows,
        Footer: Footer.value
      }} itemContent={(index, message) => <div data-message-id={message.id} class={cn(index === componentProps.messages.length - 1 && "animate-fade-up")} onMousedown={handleTripleClickDown}>
            <MessageItem message={message} />
          </div>} />
      <QuestionRail items={userQuestions.value} activeId={activeQuestionId.value} onSelect={handleSelectQuestion} />
    </div>;
  };
}, {
  name: "MessageList",
  inheritAttrs: false,
  props: ["messages", "isLoading", "isStreaming", "sessionKey"]
});
