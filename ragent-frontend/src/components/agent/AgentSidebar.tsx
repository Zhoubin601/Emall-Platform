import { Fragment } from "vue";
import { refSetter, mountEffect, watchEffectWithCleanup } from "@/composables/component";
import { defineComponent, computed, shallowRef } from "vue";
import { BookOpen, Check, LogOut, MessageSquare, MoreHorizontal, Pencil, PlayCircle, Plus, Search, Settings, Trash2 } from "lucide-vue-next";
import { useNavigate } from "@/router/navigation";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useAuthStore } from "@/stores/authStore";
import { useAgentChatStore } from "@/stores/agentChatStore";
import type { AgentSession } from "@/types/agent";
interface SessionGroup {
  label: string;
  items: AgentSession[];
}

/** 待确认的删除动作 单会话与批量共用一个弹窗 */
type DeleteTarget = {
  kind: "one";
  id: string;
  title: string;
} | {
  kind: "batch";
  ids: string[];
};

/** 会话按最近程度分桶 桶内保持列表原序 无时间的落更早 */
function groupSessions(sessions: AgentSession[]): SessionGroup[] {
  const buckets: Record<string, AgentSession[]> = {
    今天: [],
    昨天: [],
    "7 天内": [],
    更早: []
  };
  const now = new Date();
  const dayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  for (const session of sessions) {
    const t = session.lastTime ? new Date(session.lastTime).getTime() : NaN;
    const label = Number.isNaN(t) ? "更早" : t >= dayStart ? "今天" : t >= dayStart - 864e5 ? "昨天" : t >= dayStart - 7 * 864e5 ? "7 天内" : "更早";
    buckets[label].push(session);
  }
  return Object.entries(buckets).filter(([, items]) => items.length > 0).map(([label, items]) => ({
    label,
    items
  }));
}
export const AgentSidebar = defineComponent((componentProps: any, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  const _store = useAgentChatStore();
  const navigate = useNavigate();
  const _store2 = useAuthStore();
  const selectMode = shallowRef(false),
    setSelectMode = refSetter(selectMode);
  const picked = shallowRef<Set<string>>(new Set()),
    setPicked = refSetter(picked);
  const editingId = shallowRef<string | null>(null),
    setEditingId = refSetter(editingId);
  const draft = shallowRef(""),
    setDraft = refSetter(draft);
  const deleteTarget = shallowRef<DeleteTarget | null>(null),
    setDeleteTarget = refSetter(deleteTarget);
  /** 哪一行的「…」菜单开着 菜单一开指针就挪到菜单上 行自己收不到 hover 只能记在这 */
  const menuId = shallowRef<string | null>(null),
    setMenuId = refSetter(menuId);
  const query = shallowRef(""),
    setQuery = refSetter(query);
  const avatarFailed = shallowRef(false),
    setAvatarFailed = refSetter(avatarFailed);
  const searchRef = shallowRef<HTMLInputElement | null>(null);
  const kbdHint = computed(() => /mac/i.test(navigator.platform) ? "⌘K" : "Ctrl K");
  const exitSelect = () => {
    setSelectMode(false);
    setPicked(new Set());
  };
  const togglePick = (id: string) => {
    setPicked(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);else next.add(id);
      return next;
    });
  };
  const openSession = (sessionId: string) => {
    if (sessionId === _store.currentSessionId) return;
    _store.loadMessages(sessionId).catch(() => null);
    navigate(`/chat/${sessionId}`);
  };
  const startRename = (session: AgentSession) => {
    setEditingId(session.id);
    setDraft(session.title || "新会话");
  };
  const commitRename = (session: AgentSession) => {
    const next = draft.value.trim();
    if (next && next !== (session.title || "")) {
      _store.renameSession(session.id, next).catch(() => null);
    }
    setEditingId(null);
  };

  // 单删与批量删都在这落地 删到当前会话就退回空白页
  const runDelete = () => {
    if (!deleteTarget.value) return;
    const ids = deleteTarget.value.kind === "one" ? [deleteTarget.value.id] : deleteTarget.value.ids;
    const hitCurrent = Boolean(_store.currentSessionId && ids.includes(_store.currentSessionId));
    const task = deleteTarget.value.kind === "one" ? _store.deleteSession(deleteTarget.value.id) : _store.batchDeleteSessions(ids);
    setDeleteTarget(null);
    exitSelect();
    task.then(() => {
      if (hitCurrent) navigate("/chat");
    }).catch(() => null);
  };
  const username = computed(() => _store2.user?.username || _store2.user?.userId || "用户");
  const displayName = computed(() => /^\d+$/.test(username.value) ? "用户" : username.value);
  const avatarUrl = computed(() => _store2.user?.avatar?.trim());
  const showAvatar = computed(() => Boolean(avatarUrl.value) && !avatarFailed.value);
  const keyword = computed(() => query.value.trim().toLowerCase());
  const shown = computed(() => keyword.value ? _store.sessions.filter(session => (session.title || "新会话").toLowerCase().includes(keyword.value)) : _store.sessions);
  const groups = computed(() => groupSessions(shown.value));
  watchEffectWithCleanup(() => {
    if (_store.sessions.length === 0 && !_store.sessionsLoaded) {
      _store.loadSessions().catch(() => null);
    }
  }, () => [_store.loadSessions, _store.sessions.length, _store.sessionsLoaded]);
  watchEffectWithCleanup(() => {
    setAvatarFailed(false);
  }, () => [_store2.user?.avatar, _store2.user?.userId]);

  // ⌘K / Ctrl+K 全局聚焦搜索
  mountEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchRef.value?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  return () => {
    return <aside class="agent-rail">
      {/* 栏首：主动作卡本身就是卡 外面不再套一层「快速开始」壳 顶栏字标就在正上方 */}
      <div class="agent-quick">
        <button type="button" class="agent-new-btn" onClick={() => {
          exitSelect();
          _store.startNewChat();
          navigate("/chat");
        }}>
          <span class="agent-new-icon" aria-hidden="true">
            <Plus class="h-4 w-4" strokeWidth={2.25} />
          </span>
          <span class="agent-new-text">
            <span class="agent-new-title">新建会话</span>
            <span class="agent-new-sub">从空白开始</span>
          </span>
        </button>
        {_store2.user?.role === "admin" ? <button type="button" class="agent-admin-btn" onClick={() => window.open("/admin", "_blank")}>
            <Settings class="h-3.5 w-3.5" strokeWidth={2} />
            管理后台
          </button> : null}
      </div>

      {/* 搜索卡：输入即过滤 ⌘K 聚焦 批量入口并在标题行右端 */}
      <div class="agent-search-card">
        <div class="agent-search-head">
          <span class="agent-search-label">搜索会话</span>
          {selectMode.value ? <button type="button" class="agent-mini-btn" onClick={exitSelect}>
              取消
            </button> : _store.sessions.length > 0 ? <button type="button" class="agent-mini-btn" onClick={() => setSelectMode(true)}>
              选择
            </button> : null}
        </div>
        <div class="agent-search-box">
          <Search class="agent-search-icon h-4 w-4" strokeWidth={2} aria-hidden="true" />
          <input ref={searchRef} class="agent-search-input" value={query.value} placeholder="搜索会话..." spellcheck={false} onInput={event => setQuery((event.target as HTMLInputElement).value)} onKeydown={event => {
            if (event.key === "Escape") {
              setQuery("");
              (event.currentTarget as HTMLInputElement).blur();
            }
          }} aria-label="搜索会话" />
          {query.value ? null : <span class="agent-search-kbd">{kbdHint.value}</span>}
        </div>
      </div>

      <section class="agent-sessions">
        <div class="agent-session-wrap">
          <div class="agent-session-list">
            {_store.sessions.length === 0 ? <div class="agent-rail-empty">
                <MessageSquare class="h-10 w-10" strokeWidth={1.25} aria-hidden="true" />
                <p>{!_store.sessionsLoaded || _store.isLoadingSessions ? "加载会话中" : "暂无会话记录"}</p>
              </div> : shown.value.length === 0 ? <div class="agent-rail-empty">
                <Search class="h-10 w-10" strokeWidth={1.25} aria-hidden="true" />
                <p>无匹配会话</p>
              </div> : groups.value.map(group => <Fragment key={group.label}><div class="agent-session-group">{group.label}</div>{group.items.map(session => {
                const active = session.id === _store.currentSessionId;
                const isEditing = editingId.value === session.id;
                const checked = picked.value.has(session.id);
                return <div key={session.id} class="agent-session-item" data-active={active && !selectMode.value} data-picked={checked} data-menu={menuId.value === session.id}>
                        {selectMode.value ? <button type="button" class="agent-session-btn" onClick={() => togglePick(session.id)} aria-pressed={checked}>
                            <span class="agent-checkbox" data-on={checked} aria-hidden="true">
                              {checked ? <Check class="h-3 w-3" strokeWidth={3} /> : null}
                            </span>
                            <span class="agent-session-title">{session.title || "新会话"}</span>
                          </button> : isEditing ? <input class="agent-rename-input" autofocus value={draft.value} spellcheck={false} onInput={event => setDraft((event.target as HTMLInputElement).value)} onBlur={() => setEditingId(null)} onKeydown={event => {
                    if (event.key === "Enter") commitRename(session);else if (event.key === "Escape") setEditingId(null);
                  }} aria-label="会话标题" /> : <>
                            <button type="button" class="agent-session-btn" onClick={() => openSession(session.id)} title={sessionTip(session)}>
                              <span class="agent-session-title agent-session-title--fade">
                                {session.title || "新会话"}
                              </span>
                            </button>
                            <DropdownMenu onUpdate:open={open => setMenuId(open ? session.id : null)} v-slots={{
                      default: () => [<DropdownMenuTrigger asChild v-slots={{
                        default: () => [<button type="button" class="agent-item-btn" aria-label="会话操作">
                                  <MoreHorizontal class="h-4 w-4" />
                                </button>]
                      }} />, <DropdownMenuContent align="start" className="min-w-[128px] rounded-xl p-1" v-slots={{
                        default: () => [<DropdownMenuItem className="rounded-lg px-3 py-2 text-[13px]" onClick={() => startRename(session)} v-slots={{
                          default: () => [<Pencil class="mr-2 h-4 w-4" />, "\u91CD\u547D\u540D"]
                        }} />, <DropdownMenuItem className="rounded-lg px-3 py-2 text-[13px] text-rose-600 focus:text-rose-600 data-[highlighted]:text-rose-600" onClick={() => setDeleteTarget({
                          kind: "one",
                          id: session.id,
                          title: session.title || "新会话"
                        })} v-slots={{
                          default: () => [<Trash2 class="mr-2 h-4 w-4" />, "\u5220\u9664"]
                        }} />]
                      }} />]
                    }} />
                          </>}
                      </div>;
              })}</Fragment>)}
          </div>
          <span class="agent-session-fade" aria-hidden="true" />
        </div>

        {selectMode.value ? <div class="agent-select-bar">
            <span class="agent-select-count">已选 {picked.value.size}</span>
            <button type="button" class="agent-select-del" disabled={picked.value.size === 0} onClick={() => setDeleteTarget({
            kind: "batch",
            ids: [...picked.value]
          })}>
              删除选中
            </button>
          </div> : null}
      </section>

      {/* 栏底基座：只留身份 外链与退出收进账号菜单 */}
      <div class="agent-railbase">
        <DropdownMenu v-slots={{
          default: () => [<DropdownMenuTrigger asChild v-slots={{
            default: () => [<button type="button" class="agent-account" aria-label="用户菜单">
              <span class="agent-avatar">
                {showAvatar.value ? <img src={avatarUrl.value} alt={displayName.value} onError={() => setAvatarFailed(true)} /> : displayName.value.slice(0, 1).toUpperCase()}
              </span>
              <span class="agent-account-name">{displayName.value}</span>
              {_store2.user?.role === "admin" ? <span class="agent-account-role">管理员</span> : null}
              <MoreHorizontal class="agent-account-more h-4 w-4" />
            </button>]
          }} />, <DropdownMenuContent align="start" side="top" sideOffset={8} className="w-48 rounded-xl p-1" v-slots={{
            default: () => [<DropdownMenuItem asChild className="rounded-lg px-3 py-2 text-[13px]" v-slots={{
              default: () => [<a href="https://nageoffer.com/ragent" target="_blank" rel="noreferrer">
                <BookOpen class="mr-2 h-4 w-4" />
                官方文档
              </a>]
            }} />, <DropdownMenuItem asChild className="rounded-lg px-3 py-2 text-[13px]" v-slots={{
              default: () => [<a href="https://space.bilibili.com/352177376" target="_blank" rel="noreferrer">
                <PlayCircle class="mr-2 h-4 w-4" />
                哔哩哔哩
              </a>]
            }} />, <DropdownMenuItem className="rounded-lg px-3 py-2 text-[13px] text-rose-600 focus:text-rose-600 data-[highlighted]:text-rose-600" onClick={() => _store2.logout()} v-slots={{
              default: () => [<LogOut class="mr-2 h-4 w-4" />, "\u9000\u51FA\u767B\u5F55"]
            }} />]
          }} />]
        }} />
      </div>

      <AlertDialog open={Boolean(deleteTarget.value)} onUpdate:open={open => {
        if (!open) setDeleteTarget(null);
      }} v-slots={{
        default: () => [<AlertDialogContent v-slots={{
          default: () => [<AlertDialogHeader v-slots={{
            default: () => [<AlertDialogTitle v-slots={{
              default: () => [deleteTarget.value?.kind === "batch" ? `删除选中的 ${deleteTarget.value.ids.length} 个会话？` : "删除该会话？"]
            }} />, <AlertDialogDescription v-slots={{
              default: () => [deleteTarget.value?.kind === "batch" ? "选中的会话及其全部轨迹将被永久删除，无法恢复。" : `[${deleteTarget.value?.kind === "one" ? deleteTarget.value.title : "该会话"}] 将被永久删除，无法恢复。`]
            }} />]
          }} />, <AlertDialogFooter v-slots={{
            default: () => [<AlertDialogCancel className="focus-visible:ring-[#d97757]" v-slots={{
              default: () => ["\u53D6\u6D88"]
            }} />, <AlertDialogAction onClick={runDelete} className="bg-rose-600 text-white hover:bg-rose-700 focus-visible:ring-rose-600" v-slots={{
              default: () => ["\u5220\u9664"]
            }} />]
          }} />]
        }} />]
      }} />
    </aside>;
  };
}, {
  name: "AgentSidebar",
  inheritAttrs: false,
  props: []
});

/** 行上只留标题 全标题/相对时间/轮数收进悬停 tooltip */
function sessionTip(session: AgentSession): string {
  const turns = typeof session.turns === "number" && session.turns > 0 ? `×${session.turns} 轮` : "";
  return [session.title || "新会话", relTime(session.lastTime), turns].filter(Boolean).join(" · ");
}
function relTime(iso?: string): string {
  if (!iso) return "";
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return "";
  const m = Math.floor((Date.now() - t) / 60000);
  if (m < 1) return "刚刚";
  if (m < 60) return `${m} 分钟前`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} 小时前`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d} 天前`;
  return new Date(iso).toLocaleDateString();
}
