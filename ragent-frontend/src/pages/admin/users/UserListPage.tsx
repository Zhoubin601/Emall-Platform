import { refSetter, watchEffectWithCleanup } from "@/composables/component";
import { defineComponent, computed, shallowRef } from "vue";
import { Pencil, Plus, RefreshCw, Trash2, UserPlus } from "lucide-vue-next";
import { toast } from "vue-sonner";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import Avatar from "@/components/common/Avatar.vue";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { PageResult, UserItem, UserCreatePayload, UserUpdatePayload } from "@/services/userService";
import { createUser, deleteUser, getUsersPage, updateUser } from "@/services/userService";
import { getErrorMessage } from "@/utils/error";
import { RelativeTime } from "@/components/RelativeTime";
const PAGE_SIZE = 10;
const roleOptions = [{
  value: "admin",
  label: "管理员"
}, {
  value: "user",
  label: "成员"
}];
const buildEmptyForm = () => ({
  username: "",
  password: "",
  role: "user",
  avatar: ""
});
export const UserListPage = defineComponent((componentProps: any, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  const pageData = shallowRef<PageResult<UserItem> | null>(null),
    setPageData = refSetter(pageData);
  const loading = shallowRef(true),
    setLoading = refSetter(loading);
  const searchInput = shallowRef(""),
    setSearchInput = refSetter(searchInput);
  const keyword = shallowRef(""),
    setKeyword = refSetter(keyword);
  const pageNo = shallowRef(1),
    setPageNo = refSetter(pageNo);
  const deleteTarget = shallowRef<UserItem | null>(null),
    setDeleteTarget = refSetter(deleteTarget);
  const dialogState = shallowRef<{
      open: boolean;
      mode: "create" | "edit";
      user: UserItem | null;
    }>({
      open: false,
      mode: "create",
      user: null
    }),
    setDialogState = refSetter(dialogState);
  const form = shallowRef(buildEmptyForm()),
    setForm = refSetter(form);
  const users = computed(() => pageData.value?.records || []);
  const loadUsers = async (current = pageNo.value, name = keyword.value) => {
    try {
      setLoading(true);
      const data = await getUsersPage(current, PAGE_SIZE, name || undefined);
      setPageData(data);
    } catch (error) {
      toast.error(getErrorMessage(error, "加载用户列表失败"));
      console.error(error);
    } finally {
      setLoading(false);
    }
  };
  const handleSearch = () => {
    setPageNo(1);
    setKeyword(searchInput.value.trim());
  };
  const handleRefresh = () => {
    setPageNo(1);
    loadUsers(1, keyword.value);
  };
  const handleDelete = async () => {
    if (!deleteTarget.value) return;
    try {
      await deleteUser(deleteTarget.value.id);
      toast.success("删除成功");
      setDeleteTarget(null);
      setPageNo(1);
      await loadUsers(1, keyword.value);
    } catch (error) {
      toast.error(getErrorMessage(error, "删除失败"));
      console.error(error);
    } finally {
      setDeleteTarget(null);
    }
  };
  const openCreateDialog = () => {
    setForm(buildEmptyForm());
    setDialogState({
      open: true,
      mode: "create",
      user: null
    });
  };
  const openEditDialog = (user: UserItem) => {
    setForm({
      username: user.username || "",
      password: "",
      role: user.role || "user",
      avatar: user.avatar || ""
    });
    setDialogState({
      open: true,
      mode: "edit",
      user
    });
  };
  const handleSave = async () => {
    const trimmedUsername = form.value.username.trim();
    const trimmedPassword = form.value.password.trim();
    if (!trimmedUsername) {
      toast.error("请输入用户名");
      return;
    }
    try {
      if (dialogState.value.mode === "create") {
        if (!trimmedPassword) {
          toast.error("请输入初始密码");
          return;
        }
        const payload: UserCreatePayload = {
          username: trimmedUsername,
          password: trimmedPassword,
          role: form.value.role || "user",
          avatar: form.value.avatar?.trim() || undefined
        };
        await createUser(payload);
        toast.success("创建成功");
        setPageNo(1);
        await loadUsers(1, keyword.value);
      } else if (dialogState.value.user) {
        const payload: UserUpdatePayload = {
          username: trimmedUsername,
          role: form.value.role || "user",
          avatar: form.value.avatar?.trim() || undefined,
          password: trimmedPassword || undefined
        };
        await updateUser(dialogState.value.user.id, payload);
        toast.success("更新成功");
        await loadUsers(pageNo.value, keyword.value);
      }
      setDialogState({
        open: false,
        mode: "create",
        user: null
      });
    } catch (error) {
      toast.error(getErrorMessage(error, "保存失败"));
      console.error(error);
    }
  };
  const isProtectedAdmin = (user: UserItem) => user.username === "admin";
  watchEffectWithCleanup(() => {
    loadUsers();
  }, () => [loadUsers]);
  return () => {
    return <div class="admin-page">
      <div class="admin-page-header">
        <div>
          <h1 class="admin-page-title">用户管理</h1>
          <p class="admin-page-subtitle">管理后台账号与角色权限</p>
        </div>
        <div class="admin-page-actions">
          <Input value={searchInput.value} onInput={event => setSearchInput((event.target as HTMLInputElement).value)} placeholder="搜索用户名或角色" className="w-[220px]" />
          <Button variant="outline" onClick={handleSearch} v-slots={{
            default: () => ["\u641C\u7D22"]
          }} />
          <Button variant="outline" onClick={handleRefresh} v-slots={{
            default: () => [<RefreshCw class="w-4 h-4 mr-2" />, "\u5237\u65B0"]
          }} />
          <Button className="admin-primary-gradient" onClick={openCreateDialog} v-slots={{
            default: () => [<UserPlus class="w-4 h-4 mr-2" />, "\u65B0\u589E\u7528\u6237"]
          }} />
        </div>
      </div>

      <Card v-slots={{
        default: () => [<CardContent className="pt-6" v-slots={{
          default: () => [loading.value ? <div class="text-center py-8 text-muted-foreground">加载中...</div> : users.value.length === 0 ? <div class="text-center py-8 text-muted-foreground">暂无用户</div> : <Table className="min-w-[860px]" v-slots={{
            default: () => [<TableHeader v-slots={{
              default: () => [<TableRow v-slots={{
                default: () => [<TableHead className="w-[240px]" v-slots={{
                  default: () => ["\u7528\u6237"]
                }} />, <TableHead className="w-[140px]" v-slots={{
                  default: () => ["\u89D2\u8272"]
                }} />, <TableHead className="w-[180px]" v-slots={{
                  default: () => ["\u521B\u5EFA\u65F6\u95F4"]
                }} />, <TableHead className="w-[180px]" v-slots={{
                  default: () => ["\u66F4\u65B0\u65F6\u95F4"]
                }} />, <TableHead className="w-[160px] text-left" v-slots={{
                  default: () => ["\u64CD\u4F5C"]
                }} />]
              }} />]
            }} />, <TableBody v-slots={{
              default: () => [users.value.map(user => {
                const isProtected = isProtectedAdmin(user);
                const roleLabel = user.role === "admin" ? "管理员" : "成员";
                return <TableRow key={user.id} v-slots={{
                  default: () => [<TableCell v-slots={{
                    default: () => [<div class="flex items-center gap-3">
                          <Avatar name={user.username || "用户"} src={user.avatar?.trim() || undefined} className="h-9 w-9 border-slate-200 bg-indigo-50 text-xs font-semibold text-indigo-600" />
                          <div>
                            <div class="font-medium text-slate-900">{user.username || "-"}</div>
                            {isProtected ? <div class="text-xs text-slate-400">默认管理员</div> : null}
                          </div>
                        </div>]
                  }} />, <TableCell v-slots={{
                    default: () => [<Badge variant={user.role === "admin" ? "default" : "secondary"} v-slots={{
                      default: () => [roleLabel]
                    }} />]
                  }} />, <TableCell v-slots={{
                    default: () => [<RelativeTime value={user.createTime} />]
                  }} />, <TableCell v-slots={{
                    default: () => [<RelativeTime value={user.updateTime} />]
                  }} />, <TableCell v-slots={{
                    default: () => [<div class="flex gap-2">
                          <Button variant="outline" size="sm" disabled={isProtected} onClick={() => openEditDialog(user)} v-slots={{
                        default: () => [<Pencil class="w-4 h-4 mr-0.5" />, "\u7F16\u8F91"]
                      }} />
                          <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive" disabled={isProtected} onClick={() => setDeleteTarget(user)} v-slots={{
                        default: () => [<Trash2 class="w-4 h-4 mr-0.5" />, "\u5220\u9664"]
                      }} />
                        </div>]
                  }} />]
                }} />;
              })]
            }} />]
          }} />]
        }} />]
      }} />

      <AlertDialog open={!!deleteTarget.value} onUpdate:open={() => setDeleteTarget(null)} v-slots={{
        default: () => [<AlertDialogContent v-slots={{
          default: () => [<AlertDialogHeader v-slots={{
            default: () => [<AlertDialogTitle v-slots={{
              default: () => ["\u786E\u8BA4\u5220\u9664"]
            }} />, <AlertDialogDescription v-slots={{
              default: () => ["\u6B64\u64CD\u4F5C\u5C06\u6C38\u4E45\u5220\u9664\u8BE5\u7528\u6237\uFF0C\u65E0\u6CD5\u6062\u590D\u3002\u786E\u5B9A\u8981\u7EE7\u7EED\u5417\uFF1F"]
            }} />]
          }} />, <AlertDialogFooter v-slots={{
            default: () => [<AlertDialogCancel v-slots={{
              default: () => ["\u53D6\u6D88"]
            }} />, <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground" v-slots={{
              default: () => ["\u5220\u9664"]
            }} />]
          }} />]
        }} />]
      }} />

      <Dialog open={dialogState.value.open} onUpdate:open={open => setDialogState(prev => ({
        ...prev,
        open
      }))} v-slots={{
        default: () => [<DialogContent className="sm:max-w-[420px]" v-slots={{
          default: () => [<DialogHeader v-slots={{
            default: () => [<DialogTitle v-slots={{
              default: () => [dialogState.value.mode === "create" ? "新增用户" : "编辑用户"]
            }} />, <DialogDescription v-slots={{
              default: () => [dialogState.value.mode === "create" ? "配置账号基本信息" : "更新账号信息，密码留空则不修改"]
            }} />]
          }} />, <div class="space-y-3">
            <div class="space-y-2">
              <label class="text-sm font-medium">用户名</label>
              <Input value={form.value.username} onInput={event => setForm(prev => ({
                ...prev,
                username: (event.target as HTMLInputElement).value
              }))} placeholder="请输入用户名" />
            </div>
            <div class="space-y-2">
              <label class="text-sm font-medium">密码</label>
              <Input type="password" value={form.value.password} onInput={event => setForm(prev => ({
                ...prev,
                password: (event.target as HTMLInputElement).value
              }))} placeholder={dialogState.value.mode === "create" ? "设置初始密码" : "留空则不修改"} />
            </div>
            <div class="space-y-2">
              <label class="text-sm font-medium">角色</label>
              <Select modelValue={form.value.role} onUpdate:modelValue={value => setForm(prev => ({
                ...prev,
                role: value
              }))} v-slots={{
                default: () => [<SelectTrigger v-slots={{
                  default: () => [<SelectValue placeholder="请选择角色" />]
                }} />, <SelectContent v-slots={{
                  default: () => [roleOptions.map(option => <SelectItem key={option.value} value={option.value} v-slots={{
                    default: () => [option.label]
                  }} />)]
                }} />]
              }} />
            </div>
            <div class="space-y-2">
              <label class="text-sm font-medium">头像</label>
              <Input value={form.value.avatar} onInput={event => setForm(prev => ({
                ...prev,
                avatar: (event.target as HTMLInputElement).value
              }))} placeholder="可选，填写头像 URL" />
            </div>
          </div>, <DialogFooter v-slots={{
            default: () => [<Button variant="outline" onClick={() => setDialogState({
              open: false,
              mode: "create",
              user: null
            })} v-slots={{
              default: () => ["\u53D6\u6D88"]
            }} />, <Button onClick={handleSave} v-slots={{
              default: () => [dialogState.value.mode === "create" ? <>
                  <Plus class="mr-2 h-4 w-4" />
                  创建
                </> : <>
                  <Pencil class="mr-2 h-4 w-4" />
                  保存
                </>]
            }} />]
          }} />]
        }} />]
      }} />

      {pageData.value ? <div class="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm text-slate-500">
          <span>共 {pageData.value.total} 条</span>
          <div class="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setPageNo(prev => Math.max(1, prev - 1))} disabled={pageData.value.current <= 1} v-slots={{
            default: () => ["\u4E0A\u4E00\u9875"]
          }} />
            <span>
              {pageData.value.current} / {pageData.value.pages}
            </span>
            <Button variant="outline" size="sm" onClick={() => setPageNo(prev => Math.min(pageData.value?.pages || 1, prev + 1))} disabled={pageData.value.current >= pageData.value.pages} v-slots={{
            default: () => ["\u4E0B\u4E00\u9875"]
          }} />
          </div>
        </div> : null}
    </div>;
  };
}, {
  name: "UserListPage",
  inheritAttrs: false,
  props: []
});
