<script setup lang="ts">
import { refSetter, watchEffectWithCleanup } from '@/composables/component'
import { shallowRef } from 'vue'
import jsPreviewExcel, { type JsExcelPreview } from '@js-preview/excel'
import '@js-preview/excel/lib/index.css'
import { fetchDocumentFile } from '@/services/knowledgeService'
interface SpreadsheetPreviewProps {
  docId: string
}

// xlsx/xls 在线预览：基于 @js-preview/excel(底层 exceljs + x-data-spreadsheet)
// 保留多 sheet 页签、合并单元格与单元格样式，直接渲染源文件二进制
const componentProps = defineProps<SpreadsheetPreviewProps>()
const containerRef = shallowRef<HTMLDivElement | null>(null)
const loading = shallowRef(true),
  setLoading = refSetter(loading)
const error = shallowRef(false),
  setError = refSetter(error)
watchEffectWithCleanup(
  () => {
    if (!containerRef.value) {
      return
    }
    let previewer: JsExcelPreview | null = null
    let cancelled = false
    setLoading(true)
    setError(false)
    ;(async () => {
      try {
        const buffer = await fetchDocumentFile(componentProps.docId)
        if (cancelled || !containerRef.value) {
          return
        }
        previewer = jsPreviewExcel.init(containerRef.value)
        await previewer.preview(buffer)
      } catch {
        if (!cancelled) {
          setError(true)
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    })()
    return () => {
      cancelled = true
      previewer?.destroy()
    }
  },
  () => [componentProps.docId]
)
</script>

<template>
  <div class="relative flex-1 overflow-hidden">
    <template v-if="loading"
      ><div class="absolute inset-0 z-10 flex items-center justify-center text-muted-foreground">
        加载中...
      </div></template
    >
    <template v-if="error"
      ><div class="absolute inset-0 z-10 flex items-center justify-center text-muted-foreground">
        表格预览失败
      </div></template
    >
    <div ref="containerRef" class="h-full w-full" />
  </div>
</template>
