<script setup lang="ts">
import { refSetter, watchEffectWithCleanup } from '@/composables/component'
import { shallowRef } from 'vue'
import { renderAsync } from 'docx-preview'
import { fetchDocumentFile } from '@/services/knowledgeService'
interface DocxPreviewProps {
  docId: string
}

/**
 * 去掉纸张外框后页与页之间没有了分界，补一条带页码的分隔线
 * 页面自带 overflow: hidden，分隔线只能作为兄弟节点插在 wrapper 里，不能用页面的伪元素
 */
/**
 * 去掉纸张外框后页与页之间没有了分界，补一条带页码的分隔线
 * 页面自带 overflow: hidden，分隔线只能作为兄弟节点插在 wrapper 里，不能用页面的伪元素
 */
function insertPageDividers(container: HTMLElement) {
  const pages = container.querySelectorAll<HTMLElement>('section.docx')
  pages.forEach((page, index) => {
    if (index === 0) return
    const divider = document.createElement('div')
    divider.className = 'doc-page-divider'
    divider.textContent = `第 ${index + 1} 页`
    page.parentElement?.insertBefore(divider, page)
  })
}

/**
 * DOCX 在线预览：拉取鉴权后的源文件，在浏览器内解析 Office Open XML 并渲染为 HTML。
 */
const componentProps = defineProps<DocxPreviewProps>()
const containerRef = shallowRef<HTMLDivElement | null>(null)
const status = shallowRef<'loading' | 'done' | 'error'>('loading'),
  setStatus = refSetter(status)
watchEffectWithCleanup(
  () => {
    const container = containerRef.value
    if (!container) return
    let cancelled = false
    container.replaceChildren()
    setStatus('loading')
    ;(async () => {
      try {
        const buffer = await fetchDocumentFile(componentProps.docId)
        if (cancelled) return
        await renderAsync(buffer, container, container, {
          className: 'docx',
          inWrapper: true,
          breakPages: true,
          // 不套用 A4 的固定宽高：正文按对话框宽度排版，短文档也不会撑出整页空白
          ignoreWidth: true,
          ignoreHeight: true,
          renderHeaders: true,
          renderFooters: true,
          renderFootnotes: true,
          renderEndnotes: true,
          useBase64URL: true
        })
        if (cancelled) return
        insertPageDividers(container)
        setStatus('done')
      } catch {
        if (!cancelled) setStatus('error')
      }
    })()
    return () => {
      cancelled = true
      container.replaceChildren()
    }
  },
  () => [componentProps.docId]
)
</script>

<template>
  <div class="docx-host docx-preview-content">
    <template v-if="status === 'loading'"
      ><div
        class="docx-preview-section"
      >
        正在加载 Word 文档…
      </div></template
    >
    <template v-if="status === 'error'"
      ><div
        class="docx-preview-section"
      >
        Word 文档预览失败
      </div></template
    >
    <div ref="containerRef" />
  </div>
</template>

<style scoped>
:where(.docx-preview-content):is(.docx-preview-content) {
  position: relative;
  flex: 1 1 0%;
  overflow: auto;
  padding-left: 2rem;
  padding-right: 2rem;
  padding-top: 1.5rem;
  padding-bottom: 1.5rem;
}

:where(.docx-preview-section):is(.docx-preview-section) {
  position: absolute;
  inset: 0px;
  z-index: 10;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.875rem;
  line-height: 1.25rem;
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}
</style>
