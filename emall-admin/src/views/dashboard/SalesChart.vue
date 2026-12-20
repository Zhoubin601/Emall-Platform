<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { BarChart, LineChart } from 'echarts/charts'
import { GridComponent, TooltipComponent } from 'echarts/components'
import { init, use, type EChartsType } from 'echarts/core'
import { CanvasRenderer } from 'echarts/renderers'
import type { DashboardData } from './dashboardData'

use([BarChart, LineChart, GridComponent, TooltipComponent, CanvasRenderer])

const props = defineProps<{ trend: DashboardData['trend'] }>()
const cumulative = ref(false)
const plot = ref<HTMLDivElement>()
const values = computed(() => {
  let sum = 0
  return props.trend.sales.map(sale => {
    sum += sale
    return cumulative.value ? Number(sum.toFixed(2)) : sale
  })
})
const total = computed(() => props.trend.sales.reduce((sum, sale) => sum + sale, 0))
const amount = (value: number) => '¥' + value.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const summary = computed(() => props.trend.dates.map((date, i) => date + ' ' + amount(values.value[i] ?? 0)).join('，'))
let chart: EChartsType | undefined
let observer: ResizeObserver | undefined
let resizeFrame = 0

function render() {
  const axisLabel = { color: '#667085', fontSize: 11, hideOverlap: true }
  chart?.setOption({
    animation: !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    animationDuration: 280,
    animationDurationUpdate: 200,
    grid: { top: 12, bottom: 6, left: 0, right: 8, containLabel: true },
    tooltip: {
      trigger: 'axis', confine: true, renderMode: 'richText',
      valueFormatter: (value: number) => amount(value),
      axisPointer: { type: 'shadow', shadowStyle: { color: '#eef2ff80' } },
    },
    xAxis: {
      type: 'category',
      data: props.trend.dates.map(date => date.replace('-', '/')),
      axisLine: { lineStyle: { color: '#e3e8f1' } },
      axisTick: { show: false },
      axisLabel,
    },
    yAxis: {
      type: 'value', splitNumber: 4,
      axisLabel: { ...axisLabel, formatter: (value: number) => value.toLocaleString('zh-CN') },
      splitLine: { lineStyle: { color: '#edf0f5' } },
    },
    series: [{
      name: cumulative.value ? '累计销售额' : '每日销售额',
      type: cumulative.value ? 'line' : 'bar',
      barMaxWidth: 42, barWidth: '52%', symbol: 'circle', symbolSize: 7,
      lineStyle: { width: 3 },
      itemStyle: { color: '#4f6ef7', borderRadius: [4, 4, 0, 0] },
      areaStyle: cumulative.value ? { color: '#eef2ff' } : undefined,
      data: values.value,
    }],
  }, true)
}

onMounted(() => {
  if (!plot.value) return
  chart = init(plot.value)
  render()
  observer = new ResizeObserver(() => {
    cancelAnimationFrame(resizeFrame)
    resizeFrame = requestAnimationFrame(() => chart?.resize())
  })
  observer.observe(plot.value)
})
watch([values, () => props.trend.dates], render, { flush: 'post' })
onUnmounted(() => {
  observer?.disconnect()
  cancelAnimationFrame(resizeFrame)
  chart?.dispose()
})
</script>

<template>
  <section class="panel sales">
    <div class="section-head">
      <h2>销售趋势</h2>
      <div class="switcher" role="group" aria-label="销售趋势显示方式">
        <button :aria-pressed="!cumulative" @click="cumulative = false">每日</button>
        <button :aria-pressed="cumulative" @click="cumulative = true">累计</button>
      </div>
    </div>
    <template v-if="trend.sales.length">
      <p>近 7 天销售额</p>
      <strong>{{ amount(total) }}</strong>
    </template>
    <div ref="plot" class="plot" role="img" :aria-label="(cumulative ? '累计' : '每日') + '销售额，' + summary" />
    <div v-if="!trend.sales.length" class="empty">暂无销售数据</div>
  </section>
</template>

<style scoped>
.sales { display: flex; flex-direction: column; }
.switcher { display: flex; padding: 2px; border-radius: 8px; background: #f2f4f7; }
.switcher button { padding: 4px 12px; font-size: 12px; border-radius: 6px; color: #475569; }
.switcher button:hover { color: var(--accent); }
.switcher [aria-pressed=true] { background: #fff; box-shadow: 0 1px 3px #10182814; color: var(--accent); font-weight: 600; }
.sales p { margin: 4px 0 0; color: var(--muted); font-size: 12px; }
.sales strong { font-size: 26px; font-weight: 600; letter-spacing: -.025em; }
.plot { flex: 1; min-height: 145px; margin-top: 4px; contain: size; }
.plot:has(+ .empty) { visibility: hidden; height: 1px; min-height: 0; flex: none; }
@media (pointer: coarse) {
  .switcher button { padding: 10px 14px; }
}
@media (min-width: 1210px) and (max-height: 889px) {
  .plot { min-height: 116px; }
  .sales strong { font-size: 23px; }
}
</style>
