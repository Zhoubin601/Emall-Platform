import { refSetter, watchEffectWithCleanup, resolveElement } from "@/composables/component";
import { defineComponent, computed, shallowRef } from "vue";
import { Link, Outlet, useLocation, useNavigate } from "@/router/navigation";
import { Bot, ChevronDown, ChevronRight, ChevronsLeft, ChevronsRight, ClipboardList, Database, GitBranch, Github, Layers, LayoutDashboard, Lightbulb, LogOut, Menu, MessageSquare, KeyRound, Search, Share2, ShieldCheck, Settings, Sparkles, Upload, Users, FolderKanban, Workflow, type LucideIcon } from "lucide-vue-next";
import { useAuthStore } from "@/stores/authStore";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useGitHubStars } from "@/hooks/useGitHubStars";
import { cn } from "@/lib/utils";
import { toast } from "vue-sonner";
import { changePassword } from "@/services/userService";
import { getKnowledgeBases, searchKnowledgeDocuments, type KnowledgeBase, type KnowledgeDocumentSearchItem } from "@/services/knowledgeService";
import Avatar from "@/components/common/Avatar.vue";
type MenuChild = {
  path: string;
  label: string;
  icon: LucideIcon;
  search?: string;
};
type MenuItem = {
  id?: string;
  path: string;
  label: string;
  icon: LucideIcon;
  /** 字形本身偏小的图标在这里补一个视觉尺寸修正，跟同栏其余图标找齐 */
  iconClass?: string;
  search?: string;
  children?: MenuChild[];
};
type MenuGroup = {
  title: string;
  items: MenuItem[];
};
const menuGroups: MenuGroup[] = [{
  title: "导航",
  items: [{
    path: "/admin/dashboard",
    label: "Dashboard",
    icon: LayoutDashboard
  }, {
    path: "/admin/agents",
    label: "智能体管理",
    icon: Bot,
    iconClass: "admin-sidebar__item-icon--optical-lg"
  }, {
    path: "/admin/agent-skills",
    label: "技能管理",
    icon: Sparkles
  }, {
    path: "/admin/knowledge",
    label: "知识库管理",
    icon: Database
  }, {
    path: "/admin/knowledge-graph",
    label: "知识图谱",
    icon: Share2
  }, {
    id: "intent",
    path: "/admin/intent-tree",
    label: "意图管理",
    icon: Layers,
    children: [{
      path: "/admin/intent-tree",
      label: "意图树配置",
      icon: GitBranch
    }, {
      path: "/admin/intent-list",
      label: "意图列表",
      icon: ClipboardList
    }]
  }, {
    id: "ingestion",
    path: "/admin/ingestion",
    label: "数据通道",
    icon: Upload,
    children: [{
      path: "/admin/ingestion",
      label: "流水线管理",
      icon: FolderKanban,
      search: "?tab=pipelines"
    }, {
      path: "/admin/ingestion",
      label: "流水线任务",
      icon: ClipboardList,
      search: "?tab=tasks"
    }]
  }, {
    path: "/admin/mappings",
    label: "关键词映射",
    icon: KeyRound
  }, {
    path: "/admin/traces",
    label: "链路追踪",
    icon: Workflow
  }, {
    path: "/admin/change-logs",
    label: "审计日志",
    icon: ShieldCheck
  }]
}, {
  title: "设置",
  items: [{
    path: "/admin/users",
    label: "用户管理",
    icon: Users
  }, {
    path: "/admin/sample-questions",
    label: "示例问题",
    icon: Lightbulb
  }, {
    path: "/admin/settings",
    label: "系统设置",
    icon: Settings
  }]
}];
const breadcrumbMap: Record<string, string> = {
  dashboard: "Dashboard",
  agents: "智能体管理",
  "agent-skills": "技能管理",
  knowledge: "知识库管理",
  "knowledge-graph": "知识图谱",
  "intent-tree": "意图树配置",
  "intent-list": "意图列表",
  ingestion: "数据通道",
  traces: "链路追踪",
  "change-logs": "审计日志",
  "sample-questions": "示例问题",
  mappings: "关键词映射",
  settings: "系统设置",
  users: "用户管理"
};
export const AdminLayout = defineComponent((componentProps: any, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  const location = useLocation();
  const navigate = useNavigate();
  const _store = useAuthStore();
  const collapsed = shallowRef(false),
    setCollapsed = refSetter(collapsed);
  const passwordOpen = shallowRef(false),
    setPasswordOpen = refSetter(passwordOpen);
  const passwordSubmitting = shallowRef(false),
    setPasswordSubmitting = refSetter(passwordSubmitting);
  const passwordForm = shallowRef({
      currentPassword: "",
      newPassword: "",
      confirmPassword: ""
    }),
    setPasswordForm = refSetter(passwordForm);
  const starCount = useGitHubStars();
  const openGroups = shallowRef<Record<string, boolean>>({
      ingestion: true,
      intent: true
    }),
    setOpenGroups = refSetter(openGroups);
  const kbQuery = shallowRef(""),
    setKbQuery = refSetter(kbQuery);
  const kbOptions = shallowRef<KnowledgeBase[]>([]),
    setKbOptions = refSetter(kbOptions);
  const docOptions = shallowRef<KnowledgeDocumentSearchItem[]>([]),
    setDocOptions = refSetter(docOptions);
  const searchLoading = shallowRef(false),
    setSearchLoading = refSetter(searchLoading);
  const searchFocused = shallowRef(false),
    setSearchFocused = refSetter(searchFocused);
  const blurTimeoutRef = shallowRef<number | null>(null);
  const searchInputRef = shallowRef<HTMLInputElement | null>(null);
  const isDashboardRoute = computed(() => location.pathname.startsWith("/admin/dashboard"));
  // 知识图谱页要沉浸式铺满，去掉内容区内边距与面包屑
  const isGraphRoute = computed(() => location.pathname.startsWith("/admin/knowledge-graph"));
  const handleLogout = async () => {
    await _store.logout();
    navigate("/login");
  };
  const breadcrumbs = computed(() => {
    const segments = location.pathname.split("/").filter(Boolean);
    const items: {
      label: string;
      to?: string;
    }[] = [{
      label: "首页",
      to: "/admin/dashboard"
    }];
    if (segments[0] !== "admin") return items;
    const section = segments[1];
    if (section) {
      if (section === "intent-tree" || section === "intent-list") {
        items.push({
          label: "意图管理",
          to: "/admin/intent-tree"
        });
        if (section === "intent-list" && segments.includes("edit")) {
          items.push({
            label: breadcrumbMap[section] || section,
            to: "/admin/intent-list"
          });
          items.push({
            label: "编辑节点"
          });
        } else {
          items.push({
            label: breadcrumbMap[section] || section
          });
        }
      } else {
        items.push({
          label: breadcrumbMap[section] || section,
          to: `/admin/${section}`
        });
      }
    }
    if (section === "ingestion") {
      const searchParams = new URLSearchParams(location.search);
      const tab = searchParams.get("tab");
      if (tab === "tasks") {
        items.push({
          label: "流水线任务"
        });
      } else if (tab === "pipelines") {
        items.push({
          label: "流水线管理"
        });
      }
    }
    if (section === "knowledge" && segments.length > 2) {
      items.push({
        label: "文档管理"
      });
    }
    if (section === "knowledge" && segments.includes("docs")) {
      items.push({
        label: "分块管理"
      });
    }
    if (section === "traces" && segments.length > 2) {
      items.push({
        label: "链路详情"
      });
    }
    if (section === "agents" && segments.length > 2) {
      items.push({
        label: "提示词配置"
      });
    }
    return items;
  });
  const avatarUrl = computed(() => _store.user?.avatar?.trim());
  const showAvatar = computed(() => Boolean(avatarUrl.value));
  const roleLabel = computed(() => _store.user?.role === "admin" ? "管理员" : "成员");
  const starLabel = computed(() => {
    if (starCount.value === null) return "--";
    if (starCount.value < 1000) return String(starCount.value);
    const rounded = Math.round(starCount.value / 1000 * 10) / 10;
    const text = String(rounded).replace(/\.0$/, "");
    return `${text}k`;
  });
  const isIngestionActive = computed(() => location.pathname.startsWith("/admin/ingestion"));
  const isIntentActive = computed(() => location.pathname.startsWith("/admin/intent-tree") || location.pathname.startsWith("/admin/intent-list"));
  const handlePasswordSubmit = async () => {
    if (!passwordForm.value.currentPassword || !passwordForm.value.newPassword) {
      toast.error("请输入当前密码和新密码");
      return;
    }
    if (passwordForm.value.newPassword !== passwordForm.value.confirmPassword) {
      toast.error("两次输入的新密码不一致");
      return;
    }
    try {
      setPasswordSubmitting(true);
      await changePassword({
        currentPassword: passwordForm.value.currentPassword,
        newPassword: passwordForm.value.newPassword
      });
      toast.success("密码已更新");
      setPasswordOpen(false);
      setPasswordForm({
        currentPassword: "",
        newPassword: "",
        confirmPassword: ""
      });
    } catch (error) {
      toast.error((error as Error).message || "修改密码失败");
    } finally {
      setPasswordSubmitting(false);
    }
  };
  const handleSearchSelect = (kb: KnowledgeBase) => {
    searchInputRef.value?.blur();
    navigate(`/admin/knowledge/${kb.id}`);
    setSearchFocused(false);
    setKbQuery("");
    setKbOptions([]);
    setDocOptions([]);
  };
  const handleDocumentSelect = (doc: KnowledgeDocumentSearchItem) => {
    searchInputRef.value?.blur();
    navigate(`/admin/knowledge/${doc.kbId}/docs/${doc.id}`);
    setSearchFocused(false);
    setKbQuery("");
    setKbOptions([]);
    setDocOptions([]);
  };
  const handleSearchFocus = () => {
    if (blurTimeoutRef.value) {
      window.clearTimeout(blurTimeoutRef.value);
      blurTimeoutRef.value = null;
    }
    setSearchFocused(true);
  };
  const handleSearchBlur = () => {
    if (blurTimeoutRef.value) {
      window.clearTimeout(blurTimeoutRef.value);
    }
    blurTimeoutRef.value = window.setTimeout(() => {
      setSearchFocused(false);
    }, 150);
  };
  const handleSearchKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Enter") {
      const keyword = kbQuery.value.trim();
      if (kbOptions.value.length > 0) {
        handleSearchSelect(kbOptions.value[0]);
        return;
      }
      if (docOptions.value.length > 0) {
        handleDocumentSelect(docOptions.value[0]);
        return;
      }
      if (keyword) {
        searchInputRef.value?.blur();
        navigate(`/admin/knowledge?name=${encodeURIComponent(keyword)}`);
        setSearchFocused(false);
        return;
      }
    }
    if (event.key === "Escape") {
      searchInputRef.value?.blur();
      setSearchFocused(false);
    }
  };
  const isLeafActive = (path: string, search?: string) => {
    if (location.pathname !== path && !location.pathname.startsWith(`${path}/`)) {
      return false;
    }
    if (search) {
      return location.search === search;
    }
    return true;
  };
  const hasQuery = computed(() => kbQuery.value.trim().length > 0);
  const showSuggest = computed(() => searchFocused.value && hasQuery.value);
  watchEffectWithCleanup(() => {
    if (!searchFocused.value) return;
    const keyword = kbQuery.value.trim();
    if (!keyword) {
      setKbOptions([]);
      setDocOptions([]);
      setSearchLoading(false);
      return;
    }
    let active = true;
    const handle = window.setTimeout(() => {
      setSearchLoading(true);
      Promise.all([getKnowledgeBases(1, 6, keyword), searchKnowledgeDocuments(keyword, 6)]).then(([kbData, docData]) => {
        if (!active) return;
        setKbOptions(kbData || []);
        setDocOptions(docData || []);
      }).catch(() => {
        if (active) {
          setKbOptions([]);
          setDocOptions([]);
        }
      }).finally(() => {
        if (active) {
          setSearchLoading(false);
        }
      });
    }, 200);
    return () => {
      active = false;
      window.clearTimeout(handle);
    };
  }, () => [kbQuery.value, searchFocused.value]);
  watchEffectWithCleanup(() => {
    setOpenGroups(prev => ({
      ...prev,
      ingestion: prev.ingestion || isIngestionActive.value,
      intent: prev.intent || isIntentActive.value
    }));
  }, () => [isIngestionActive.value, isIntentActive.value]);
  return () => {
    return <div class="admin-layout flex h-screen">
      <aside class={cn("admin-sidebar", collapsed.value && "admin-sidebar--collapsed")}>
        <div class="admin-sidebar__brand">
          <div class={cn("flex items-center gap-3", collapsed.value && "justify-center")}>
            <div class="admin-sidebar__logo">
              <Bot class="h-[22px] w-[22px]" />
            </div>
            {!collapsed.value && <div class="min-w-0">
                <h1 class="admin-sidebar__title">Ragent AI 管理后台</h1>
                <p class="admin-sidebar__subtitle">Knowledge Console</p>
              </div>}
          </div>
        </div>

        <nav class="flex-1 space-y-4 px-2 pb-4">
          {menuGroups.map(group => <div key={group.title} class="space-y-2">
              {!collapsed.value && <p class="admin-sidebar__group-title">{group.title}</p>}
              <div class="space-y-1">
                {group.items.flatMap(item => {
                if (!item.children || item.children.length === 0) {
                  const Icon = item.icon;
                  const isActive = isLeafActive(item.path, item.search);
                  return <Link key={item.path} to={item.path} title={collapsed.value ? item.label : undefined} class={cn("admin-sidebar__item", isActive && "admin-sidebar__item--active", collapsed.value && "justify-center")} v-slots={{
                    default: () => [<span class={cn("admin-sidebar__item-indicator", isActive && "is-active")} />, <Icon class={cn("admin-sidebar__item-icon", item.iconClass)} />, collapsed.value ? <span class="sr-only">{item.label}</span> : <span>{item.label}</span>]
                  }} />;
                }
                const isGroupActive = item.children.some(child => isLeafActive(child.path, child.search));
                const groupId = item.id as string;
                const isOpen = openGroups.value[groupId];
                if (collapsed.value) {
                  return item.children.map(child => {
                    const ChildIcon = child.icon;
                    const isActive = isLeafActive(child.path, child.search);
                    return <Link key={child.label} to={`${child.path}${child.search || ""}`} title={child.label} class={cn("admin-sidebar__item", isActive && "admin-sidebar__item--active", "justify-center")} v-slots={{
                      default: () => [<span class={cn("admin-sidebar__item-indicator", isActive && "is-active")} />, <ChildIcon class="admin-sidebar__item-icon" />, <span class="sr-only">{child.label}</span>]
                    }} />;
                  });
                }
                return <div key={item.label} class="space-y-1">
                          <button type="button" onClick={() => setOpenGroups(prev => ({
                    ...prev,
                    [groupId]: !prev[groupId]
                  }))} class={cn("admin-sidebar__item admin-sidebar__item--group w-full text-white/60", isGroupActive && "admin-sidebar__item--group-active text-white")}>
                            <span class={cn("admin-sidebar__item-indicator", isGroupActive && "is-group-active")} />
                        <item.icon class={cn("admin-sidebar__item-icon", item.iconClass)} />
                        <span class="flex-1 text-left">{item.label}</span>
                        {isOpen ? <ChevronDown class="h-4 w-4 text-white/60" /> : <ChevronRight class="h-4 w-4 text-white/60" />}
                      </button>
                      {isOpen ? <div class="ml-6 space-y-1">
                          {item.children.map(child => {
                      const ChildIcon = child.icon;
                      const isActive = isLeafActive(child.path, child.search);
                      return <Link key={child.label} to={`${child.path}${child.search || ""}`} class={cn("admin-sidebar__item text-[13px]", isActive && "admin-sidebar__item--active")} v-slots={{
                        default: () => [<span class={cn("admin-sidebar__item-indicator", isActive && "is-active")} />, <ChildIcon class="admin-sidebar__item-icon" />, <span>{child.label}</span>]
                      }} />;
                    })}
                        </div> : null}
                    </div>;
              })}
              </div>
            </div>)}
        </nav>

        <div class="admin-sidebar__footer space-y-2">
          <button type="button" class="admin-sidebar__collapse" onClick={() => setCollapsed(prev => !prev)}>
            {collapsed.value ? <ChevronsRight class="h-4 w-4" /> : <ChevronsLeft class="h-4 w-4" />}
            {!collapsed.value && <span>收起侧边栏</span>}
          </button>
        </div>
      </aside>

      <div class={cn("admin-main flex min-h-screen flex-1 flex-col overflow-auto", isDashboardRoute.value && "dashboard-scroll-shell")}>
        <header class="admin-topbar">
          <div class="admin-topbar-inner">
            <div class="flex items-center gap-3">
              <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setCollapsed(prev => !prev)} aria-label="切换侧边栏" v-slots={{
                default: () => [<Menu class="h-5 w-5" />]
              }} />
              <div class="admin-topbar-search">
                <Search class="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <Input ref={element => searchInputRef.value = resolveElement(element)} value={kbQuery.value} onInput={event => {
                  setKbQuery((event.target as HTMLInputElement).value);
                }} onFocus={handleSearchFocus} onBlur={handleSearchBlur} onKeydown={handleSearchKeyDown} name="kb-search" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} placeholder="筛选知识库..." className="pl-10 pr-16" />
                <span class="admin-topbar-kbd">Ctrl K</span>
                {showSuggest.value ? <div class="admin-topbar-suggest" onMousedown={event => event.preventDefault()}>
                    {searchLoading.value && kbOptions.value.length === 0 && docOptions.value.length === 0 ? <div class="admin-topbar-suggest-item text-slate-400">搜索中...</div> : null}
                    {kbOptions.value.length > 0 ? <div class="admin-topbar-suggest-section">
                        <div class="admin-topbar-suggest-group">知识库</div>
                        {kbOptions.value.map(kb => <button key={kb.id} type="button" onMousedown={event => {
                      event.preventDefault();
                      handleSearchSelect(kb);
                    }} class="admin-topbar-suggest-item">
                            <span class="font-medium text-slate-900">{kb.name}</span>
                            <span class="text-xs text-slate-400">
                              {kb.collectionName || "未设置 Collection"}
                            </span>
                          </button>)}
                      </div> : null}
                    {docOptions.value.length > 0 ? <div class="admin-topbar-suggest-section">
                        <div class="admin-topbar-suggest-group">文档</div>
                        {docOptions.value.map(doc => <button key={doc.id} type="button" onMousedown={event => {
                      event.preventDefault();
                      handleDocumentSelect(doc);
                    }} class="admin-topbar-suggest-item">
                            <span class="font-medium text-slate-900">{doc.docName}</span>
                            <span class="text-xs text-slate-400">
                              {doc.kbName || `知识库 ${doc.kbId}`}
                            </span>
                          </button>)}
                      </div> : null}
                    {!searchLoading.value && kbOptions.value.length === 0 && docOptions.value.length === 0 ? <div class="admin-topbar-suggest-item text-slate-400">暂无匹配结果</div> : null}
                  </div> : null}
              </div>
            </div>
            <div class="flex items-center gap-2">
              <Button variant="outline" className="hidden items-center gap-2 sm:inline-flex" onClick={() => window.open("/chat", "_blank")} v-slots={{
                default: () => [<MessageSquare class="h-4 w-4" />, "\u8FD4\u56DE\u804A\u5929"]
              }} />
              <a href="https://github.com/nageoffer/ragent" target="_blank" rel="noreferrer" class="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-600 transition hover:bg-slate-100 hover:text-slate-900" aria-label="打开 GitHub 仓库">
                <Github class="h-4 w-4" />
                <span class="font-medium">Star</span>
                <span class="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                  {starLabel.value}
                </span>
              </a>
              <DropdownMenu v-slots={{
                default: () => [<DropdownMenuTrigger asChild v-slots={{
                  default: () => [<button type="button" class="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-600 shadow-sm" aria-label="用户菜单">
                    <Avatar name={_store.user?.username || "管理员"} src={showAvatar.value ? avatarUrl.value : undefined} className="h-8 w-8 border-slate-200 bg-indigo-50 text-xs font-semibold text-indigo-600" />
                    <span class="hidden sm:inline">{_store.user?.username || "管理员"}</span>
                    <ChevronDown class="h-4 w-4 text-slate-400" />
                  </button>]
                }} />, <DropdownMenuContent align="end" sideOffset={8} className="w-44" v-slots={{
                  default: () => [<div class="px-3 py-2 text-xs text-slate-500">
                    {_store.user?.username || "管理员"} · {roleLabel.value}
                  </div>, <DropdownMenuSeparator />, <DropdownMenuItem onClick={() => setPasswordOpen(true)} v-slots={{
                    default: () => [<KeyRound class="mr-2 h-4 w-4" />, "\u4FEE\u6539\u5BC6\u7801"]
                  }} />, <DropdownMenuItem onClick={handleLogout} className="text-rose-600 focus:text-rose-600" v-slots={{
                    default: () => [<LogOut class="mr-2 h-4 w-4" />, "\u9000\u51FA\u767B\u5F55"]
                  }} />]
                }} />]
              }} />
            </div>
          </div>
        </header>

        <div class={cn("admin-content", isGraphRoute.value && "admin-content--full")}>
          {!isGraphRoute.value && <nav class="admin-breadcrumbs" aria-label="面包屑">
              {breadcrumbs.value.map((item, index) => {
              const isLast = index === breadcrumbs.value.length - 1;
              return <span key={`${item.label}-${index}`} class="flex items-center gap-2">
                    {item.to && !isLast ? <Link to={item.to} v-slots={{
                  default: () => [item.label]
                }} /> : <span class={isLast ? "text-slate-700" : undefined}>{item.label}</span>}
                    {!isLast && <span>/</span>}
                  </span>;
            })}
            </nav>}
          <Outlet />
        </div>
      </div>

      <Dialog open={passwordOpen.value} onUpdate:open={open => {
        setPasswordOpen(open);
        if (!open) {
          setPasswordForm({
            currentPassword: "",
            newPassword: "",
            confirmPassword: ""
          });
        }
      }} v-slots={{
        default: () => [<DialogContent className="sm:max-w-[420px]" v-slots={{
          default: () => [<DialogHeader v-slots={{
            default: () => [<DialogTitle v-slots={{
              default: () => ["\u4FEE\u6539\u5BC6\u7801"]
            }} />, <DialogDescription v-slots={{
              default: () => ["\u8BF7\u8F93\u5165\u5F53\u524D\u5BC6\u7801\u4E0E\u65B0\u5BC6\u7801"]
            }} />]
          }} />, <div class="space-y-3">
            <div class="space-y-2">
              <label class="text-sm font-medium text-slate-700">当前密码</label>
              <Input type="password" value={passwordForm.value.currentPassword} onInput={event => setPasswordForm(prev => ({
                ...prev,
                currentPassword: (event.target as HTMLInputElement).value
              }))} placeholder="请输入当前密码" name="current-password" autoComplete="current-password" />
            </div>
            <div class="space-y-2">
              <label class="text-sm font-medium text-slate-700">新密码</label>
              <Input type="password" value={passwordForm.value.newPassword} onInput={event => setPasswordForm(prev => ({
                ...prev,
                newPassword: (event.target as HTMLInputElement).value
              }))} placeholder="请输入新密码" name="new-password" autoComplete="new-password" />
            </div>
            <div class="space-y-2">
              <label class="text-sm font-medium text-slate-700">确认新密码</label>
              <Input type="password" value={passwordForm.value.confirmPassword} onInput={event => setPasswordForm(prev => ({
                ...prev,
                confirmPassword: (event.target as HTMLInputElement).value
              }))} placeholder="再次输入新密码" name="confirm-new-password" autoComplete="new-password" />
            </div>
          </div>, <DialogFooter v-slots={{
            default: () => [<Button variant="outline" onClick={() => setPasswordOpen(false)} v-slots={{
              default: () => ["\u53D6\u6D88"]
            }} />, <Button onClick={handlePasswordSubmit} disabled={passwordSubmitting.value} v-slots={{
              default: () => [passwordSubmitting.value ? "保存中..." : "保存"]
            }} />]
          }} />]
        }} />]
      }} />
    </div>;
  };
}, {
  name: "AdminLayout",
  inheritAttrs: false,
  props: []
});
