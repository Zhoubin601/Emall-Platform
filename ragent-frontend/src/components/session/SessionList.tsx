import { watchEffectWithCleanup } from "@/composables/component";
import { defineComponent } from "vue";
import { useNavigate } from "@/router/navigation";
import SessionItem from "@/components/session/SessionItem.vue";
import Loading from "@/components/common/Loading.vue";
import { useChatStore } from "@/stores/chatStore";
interface SessionListProps {
  onSelect?: () => void;
}
export const SessionList = defineComponent((componentProps: SessionListProps, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  const navigate = useNavigate();
  const _store = useChatStore();
  watchEffectWithCleanup(() => {
    if (_store.sessions.length === 0) {
      _store.fetchSessions().catch(() => null);
    }
  }, () => [_store.fetchSessions, _store.sessions.length]);
  return () => {
    if (_store.isLoading && _store.sessions.length === 0) {
      return <Loading label="加载会话中" />;
    }
    if (_store.sessions.length === 0) {
      return <p class="text-sm text-muted-foreground">暂无会话。</p>;
    }
    return <div class="space-y-2">
      {_store.sessions.map(session => <SessionItem key={session.id} session={session} active={_store.currentSessionId === session.id} onSelect={() => {
        _store.selectSession(session.id).catch(() => null);
        navigate(`/chat/${session.id}`);
        componentProps.onSelect?.();
      }} onDelete={() => {
        const isCurrent = _store.currentSessionId === session.id;
        _store.deleteSession(session.id).then(() => {
          if (isCurrent) {
            navigate("/chat");
          }
        }).catch(() => null);
      }} />)}
    </div>;
  };
}, {
  name: "SessionList",
  inheritAttrs: false,
  props: ["onSelect"]
});
