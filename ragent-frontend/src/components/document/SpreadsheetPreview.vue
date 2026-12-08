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
  <div class="spreadsheet-preview-content">
    <template v-if="loading"
      ><div class="spreadsheet-preview-section">
        加载中...
      </div></template
    >
    <template v-if="error"
      ><div class="spreadsheet-preview-section">
        表格预览失败
      </div></template
    >
    <div ref="containerRef" class="spreadsheet-preview-section-2" />
  </div>
</template>

<style scoped>
:where(.spreadsheet-preview-content):is(.spreadsheet-preview-content) {
  position: relative;
  flex: 1 1 0%;
  overflow: hidden;
}

:where(.spreadsheet-preview-section):is(.spreadsheet-preview-section) {
  position: absolute;
  inset: 0px;
  z-index: 10;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:where(.spreadsheet-preview-section-2):is(.spreadsheet-preview-section-2) {
  height: 100%;
  width: 100%;
}
</style>
