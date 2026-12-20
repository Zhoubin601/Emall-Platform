import {
  ClipboardList, FolderTree, Headset, Image, LayoutDashboard, Megaphone,
  MessageSquareText, Package, Settings, Users, type LucideIcon,
} from 'lucide-vue-next'

export interface NavItem {
  path: string
  label: string
  icon: LucideIcon
  keywords?: string
  superOnly?: boolean
}

export const navigation: { title: string; items: NavItem[] }[] = [
  {
    title: '导航',
    items: [
      { path: '/dashboard', label: '数据看板', icon: LayoutDashboard, keywords: 'dashboard 运营概览 销售额' },
      { path: '/products', label: '商品列表', icon: Package, keywords: '商品管理 上架 库存' },
      { path: '/categories', label: '分类管理', icon: FolderTree, keywords: '商品分类 类目' },
      { path: '/orders', label: '订单管理', icon: ClipboardList, keywords: '发货 退款 售后' },
    ],
  },
  {
    title: '运营',
    items: [
      { path: '/comments', label: '评价审核', icon: MessageSquareText, keywords: '评论' },
      { path: '/feedbacks', label: '客服中心', icon: Headset, keywords: '反馈 工单' },
      { path: '/ads', label: '轮播管理', icon: Image, keywords: '广告' },
      { path: '/notices', label: '公告管理', icon: Megaphone, keywords: '通知' },
    ],
  },
  {
    title: '设置',
    items: [
      { path: '/users', label: '用户管理', icon: Users, keywords: '权限 账号 管理员 买家', superOnly: true },
      { path: '/settings', label: '系统设置', icon: Settings, keywords: '个人信息 密码' },
    ],
  },
]
