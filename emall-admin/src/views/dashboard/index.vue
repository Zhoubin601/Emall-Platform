<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import {
  ArrowRight, ArrowUpRight, ChartNoAxesCombined, ClipboardList, FolderTree, Headset,
  Image, Megaphone, Package, RefreshCw, Users, Wallet,
} from 'lucide-vue-next'
import request from '../../utils/request'
import { normalizeDashboardData, type DashboardData } from './dashboardData'
import SalesChart from './SalesChart.vue'

const data = ref<DashboardData>()
const loading = ref(false)
const error = ref(false)
const updated = ref('')
const money = (n: number) => '¥' + n.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const count = (n: number) => n.toLocaleString('zh-CN')
const percent = (n: number, total: number) => total ? (100 * n / total).toFixed(1) + '%' : '—'

const metrics = computed(() => {
  if (!data.value) return []
  const { metrics, trend, statusData } = data.value
  const yesterday = trend.sales.at(-2)
  const completed = statusData.find(item => item.name === '已完成')
  return [
    { label: '累计销售额', icon: Wallet, value: money(metrics.totalSales), detail: '不含已取消、已退款订单' },
    { label: '今日销售额', icon: ChartNoAxesCombined, value: money(metrics.todaySales),
      detail: yesterday == null ? '按下单时间统计' : '昨日 ' + money(yesterday) },
    { label: '累计订单数', icon: ClipboardList, value: count(metrics.totalOrders),
      detail: completed ? '已完成 ' + count(completed.value) + ' 笔' : '全部订单' },
    { label: '总买家数', icon: Users, value: count(metrics.totalUsers), detail: '不含管理员账号' },
  ]
})

const colors: Record<string, string> = {
  '待支付': '#f79009', '待付款': '#f79009', '履约中': '#4f6ef7', '待发货': '#4f6ef7',
  '已完成': '#12b76a', '取消/退款': '#98a2b3',
}
const orderTotal = computed(() => data.value?.statusData.reduce((sum, item) => sum + item.value, 0) ?? 0)
const statuses = computed(() => {
  let offset = 0
  return data.value?.statusData.map(item => {
    const share = orderTotal.value ? item.value * 100 / orderTotal.value : 0
    const segment = { ...item, color: colors[item.name] ?? '#665cf6', share, offset }
    offset += share
    return segment
  }) ?? []
})
const ranking = computed(() => {
  const rank = data.value?.rank
  return rank?.names.map((name, i) => ({ name, sales: rank.sales[i] ?? 0 }))
    .sort((a, b) => b.sales - a.sales).slice(0, 5) ?? []
})
const shortcuts = [
  { label: '商品管理', path: '/products', icon: Package },
  { label: '订单管理', path: '/orders', icon: ClipboardList },
  { label: '分类管理', path: '/categories', icon: FolderTree },
  { label: '轮播管理', path: '/ads', icon: Image },
  { label: '公告管理', path: '/notices', icon: Megaphone },
  { label: '客服中心', path: '/feedbacks', icon: Headset },
]

async function refresh() {
  if (loading.value) return
  loading.value = true
  error.value = false
  try {
    const response = await request.get<DashboardData>('/dashboard/data')
    if (!response?.metrics) throw new Error('缺少统计数据')
    data.value = normalizeDashboardData(response)
    updated.value = new Date().toLocaleString('zh-CN', {
      month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
    })
  } catch {
    error.value = true
  } finally {
    loading.value = false
  }
}
onMounted(refresh)
</script>

<template>
  <div class="dashboard" :aria-busy="loading">
    <header class="dashboard-head">
      <h1>运营概览</h1><span class="badge">E-MALL 商城</span>
      <span class="sync" role="status">{{ loading ? '正在更新…' : updated && '数据更新于 ' + updated }}</span>
      <button class="refresh" aria-label="刷新看板" title="刷新看板" :disabled="loading" @click="refresh">
        <RefreshCw :size="16" />
      </button>
    </header>
    <div v-if="error" class="error" role="alert">
      {{ data ? '更新失败，当前显示上次加载的数据。' : '暂时无法加载运营数据。' }}
      <button @click="refresh">重新加载</button>
    </div>
    <template v-if="data">
      <div class="metrics">
        <section v-for="item in metrics" :key="item.label" class="panel kpi-card">
          <span class="icon"><component :is="item.icon" :size="18" aria-hidden="true" /></span>
          <div class="kpi-body">
            <h2>{{ item.label }}</h2>
            <strong class="kpi-value" :class="{ long: item.value.length > 11 }">{{ item.value }}</strong>
            <p>{{ item.detail }}</p>
          </div>
        </section>
      </div>

      <SalesChart :trend="data.trend" />

      <section class="panel orders">
        <div class="section-head">
          <h2>订单状态分布</h2>
          <RouterLink to="/orders">查看订单 <ArrowRight :size="14" /></RouterLink>
        </div>
        <div v-if="orderTotal" class="distribution">
          <div class="ring" aria-hidden="true">
            <svg viewBox="0 0 100 100">
              <circle v-for="item in statuses" :key="item.name" cx="50" cy="50" r="42"
                fill="none" stroke-width="11" pathLength="100" :stroke="item.color"
                :stroke-dasharray="[item.share === 100 ? 100 : Math.max(item.share - 0.55, item.share * 0.8), 100].join(' ')"
                :stroke-dashoffset="-item.offset" />
            </svg>
            <strong>{{ count(orderTotal) }}</strong><span>订单总数</span>
          </div>
          <ul>
            <li v-for="item in statuses" :key="item.name">
              <i :style="{ background: item.color }" />{{ item.name }}
              <b>{{ count(item.value) }}</b><span>{{ percent(item.value, orderTotal) }}</span>
            </li>
          </ul>
        </div>
        <div v-else class="empty">暂无订单数据</div>
      </section>

      <section class="panel ranking">
        <div class="section-head">
          <h2>热销商品排行 <span class="badge">TOP 5</span></h2>
          <RouterLink to="/products">查看商品 <ArrowRight :size="14" /></RouterLink>
        </div>
        <table v-if="ranking.length">
          <thead><tr><th>排名</th><th>商品名称</th><th>累计销量（件）</th></tr></thead>
          <tbody>
            <tr v-for="(product, index) in ranking" :key="index">
              <td><span>{{ index + 1 }}</span></td>
              <td :title="product.name">{{ product.name }}</td>
              <td>
                <div class="quantity">
                  <div class="track"><div :style="{ width: percent(product.sales, ranking[0]?.sales || 1) }" /></div>
                  {{ count(product.sales) }}
                </div>
              </td>
            </tr>
          </tbody>
        </table>
        <div v-else class="empty">暂无商品销量数据</div>
      </section>

      <section class="panel shortcuts">
        <h2>快捷入口</h2>
        <div class="links">
          <RouterLink v-for="link in shortcuts" :key="link.path" :to="link.path">
            <component :is="link.icon" :size="17" aria-hidden="true" />
            {{ link.label }}<ArrowUpRight :size="14" aria-hidden="true" />
          </RouterLink>
        </div>
      </section>
    </template>
    <template v-else-if="loading">
      <div class="metrics"><div v-for="i in 4" :key="i" class="panel placeholder" /></div>
      <div v-for="i in 2" :key="i" class="panel placeholder" />
    </template>
  </div>
</template>

<style src="./dashboard.css"></style>
