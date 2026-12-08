<script setup lang="ts">
defineOptions({
  name: 'DocumentPreview',
  inheritAttrs: false
})
import {
  createVNode,
  createTextVNode,
  defineComponent,
  defineAsyncComponent,
  computed,
  shallowRef,
  type VNodeChild
} from 'vue'
import { API_BASE_URL } from '@/services/baseUrl'
import { refSetter, watchEffectWithCleanup } from '@/composables/component'
import { Download } from 'lucide-vue-next'
import MarkdownRenderer from '../markdown/MarkdownRenderer.vue'
import { isDocxType, isImageType, isSpreadsheetType, parseFrontMatter } from './previewFormats'
import { csvToMarkdown } from '@/lib/csvToMarkdown'
import { fetchDocumentFile, previewDocument } from '@/services/knowledgeService'

// xlsx 预览依赖较重(exceljs + x-data-spreadsheet)，懒加载避免拖累主包
const SpreadsheetPreview = defineAsyncComponent(
  () => import('@/components/document/SpreadsheetPreview.vue')
)

// docx-preview 只在预览 Word 时加载，避免增大知识库列表首包
const DocxPreview = defineAsyncComponent(() => import('@/components/document/DocxPreview.vue'))

// pdf.js 同理，含 worker 体积不小
const PdfPreview = defineAsyncComponent(() => import('@/components/document/PdfPreview.vue'))
interface DocumentPreviewProps {
  docId: string
  fileType?: string | null
  docName?: string | null
}
const Centered = defineComponent(
  (
    componentProps: {
      children?: VNodeChild
    },
    { slots: componentSlots }
  ) => {
    return () => {
      return createVNode(
        'div',
        {
          class: 'document-preview-section'
        },
        [componentSlots.default?.()]
      )
    }
  },
  {
    name: 'Centered',
    inheritAttrs: false,
    props: []
  }
)
const DownloadFallback = defineComponent(
  (componentProps: DocumentPreviewProps) => {
    const handleDownload = async () => {
      const buffer = await fetchDocumentFile(componentProps.docId)
      const url = URL.createObjectURL(new Blob([buffer]))
      const anchor = document.createElement('a')
      anchor.href = url
      const name = componentProps.docName || `document-${componentProps.docId}`
      const hasExt = /\.[^./\\]+$/.test(name)
      anchor.download =
        !hasExt && componentProps.fileType ? `${name}.${componentProps.fileType.toLowerCase()}` : name
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      URL.revokeObjectURL(url)
    }
    return () => {
      return createVNode(
        'div',
        {
          class:
            'document-preview-stack'
        },
        [
          createVNode('span', null, [createTextVNode('该格式暂不支持在线预览')]),
          createVNode(
            'button',
            {
              type: 'button',
              onClick: handleDownload,
              class:
                'document-preview-button'
            },
            [
              createVNode(
                Download,
                {
                  class: 'document-preview-download'
                },
                null
              ),
              createTextVNode('下载原文件')
            ]
          )
        ]
      )
    }
  },
  {
    name: 'DownloadFallback',
    inheritAttrs: false,
    props: ['docId', 'fileType', 'docName']
  }
)
/**
 * 文档预览：按文件类型直出原文件
 * pdf→canvas、docx→HTML、xlsx/xls→表格预览、图片→img、csv→表格化 markdown、markdown→正文、txt→纯文本；其余类型给下载入口
 */
const componentProps = defineProps<DocumentPreviewProps>()
const type = computed(() => (componentProps.fileType || '').toLowerCase())
const isPdf = computed(() => type.value === 'pdf')
const isDocx = computed(() => isDocxType(type.value))
const isSheet = computed(() => isSpreadsheetType(type.value))
const isImage = computed(() => isImageType(type.value))
const isCsv = computed(() => type.value === 'csv')
const isMarkdown = computed(() => type.value === 'markdown')
const isPlainText = computed(() => type.value === 'txt')
const needsText = computed(() => isCsv.value || isMarkdown.value || isPlainText.value)
const content = shallowRef(''),
  setContent = refSetter(content)
const status = shallowRef<'loading' | 'done' | 'error'>('loading'),
  setStatus = refSetter(status)
const fileUrl = computed(() => `${API_BASE_URL}/knowledge-base/docs/${componentProps.docId}/file`)
watchEffectWithCleanup(
  () => {
    if (!needsText.value) {
      return
    }
    let cancelled = false
    setStatus('loading')
    ;(async () => {
      try {
        if (isCsv.value || isPlainText.value) {
          const buffer = await fetchDocumentFile(componentProps.docId)
          if (cancelled) return
          const text = new TextDecoder('utf-8').decode(buffer)
          setContent(isCsv.value ? csvToMarkdown(text) : text)
        } else {
          const text = await previewDocument(componentProps.docId)
          if (cancelled) return
          setContent(text)
        }
        if (!cancelled) setStatus('done')
      } catch {
        if (!cancelled) setStatus('error')
      }
    })()
    return () => {
      cancelled = true
    }
  },
  () => [componentProps.docId, isCsv.value, isPlainText.value, needsText.value]
)
const binaryPreview = computed(() => {
  if (isPdf.value) return PdfPreview
  if (isDocx.value) return DocxPreview
  return isSheet.value ? SpreadsheetPreview : null
})

const markdown = computed(() => parseFrontMatter(content.value))
</script>

<template>
  <Suspense v-if="binaryPreview" :key="type">
    <component :is="binaryPreview" :doc-id="componentProps.docId" />
    <template #fallback><Centered>加载中…</Centered></template>
  </Suspense>
  <template v-else-if="isImage">
    <div class="document-preview-content">
      <img
        class="document-preview-img"
        :src="fileUrl"
        :alt="componentProps.docName || ''"
      />
    </div>
  </template>
  <template v-else-if="!needsText">
    <DownloadFallback
      :docId="componentProps.docId"
      :docName="componentProps.docName"
      :fileType="componentProps.fileType"
    />
  </template>
  <template v-else-if="status === 'loading'">
    <Centered>正在加载文档内容…</Centered>
  </template>
  <template v-else-if="status === 'error'">
    <DownloadFallback
      :docId="componentProps.docId"
      :docName="componentProps.docName"
      :fileType="componentProps.fileType"
    />
  </template>
  <template v-else-if="isPlainText">
    <div class="document-preview-content-2">
      <pre class="document-preview-pre">{{
        content
      }}</pre>
    </div>
  </template>
  <template v-else>
    <div class="document-preview-content-3">
      <template v-if="markdown.head">
        <pre
          class="document-preview-pre-2"
          >{{ markdown.head }}</pre>
      </template>
      <div class="document-preview-section-2">
        <MarkdownRenderer :content="markdown.body" />
      </div>
    </div>
  </template>
</template>

<style scoped>
:global(.document-preview-section) {
  display: flex;
  flex: 1 1 0%;
  align-items: center;
  justify-content: center;
  padding-top: 4rem;
  padding-bottom: 4rem;
  font-size: 0.875rem;
  line-height: 1.25rem;
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:global(.document-preview-stack) {
  display: flex;
  flex: 1 1 0%;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.75rem;
  padding-top: 4rem;
  padding-bottom: 4rem;
  font-size: 0.875rem;
  line-height: 1.25rem;
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:global(.document-preview-button) {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  border-radius: 9999px;
  border-width: 1px;
  --tw-border-opacity: 1;
  border-color: rgb(234 234 234 / var(--tw-border-opacity, 1));
  --tw-bg-opacity: 1;
  background-color: rgb(247 247 248 / var(--tw-bg-opacity, 1));
  padding-left: 0.75rem;
  padding-right: 0.75rem;
  padding-top: 0.375rem;
  padding-bottom: 0.375rem;
  --tw-text-opacity: 1;
  color: rgb(102 102 102 / var(--tw-text-opacity, 1));
  transition-property: color, background-color, border-color, text-decoration-color, fill, stroke;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;
}

:global(.document-preview-button:hover) {
  --tw-border-opacity: 1;
  border-color: rgb(220 220 220 / var(--tw-border-opacity, 1));
  --tw-bg-opacity: 1;
  background-color: rgb(240 240 241 / var(--tw-bg-opacity, 1));
  --tw-text-opacity: 1;
  color: rgb(26 26 26 / var(--tw-text-opacity, 1));
}

:global(.document-preview-download) {
  height: 0.875rem;
  width: 0.875rem;
}

:where(.document-preview-content):is(.document-preview-content) {
  display: flex;
  flex: 1 1 0%;
  align-items: center;
  justify-content: center;
  overflow: auto;
  --tw-bg-opacity: 1;
  background-color: rgb(247 247 248 / var(--tw-bg-opacity, 1));
  padding: 1rem;
}

:where(.document-preview-img):is(.document-preview-img) {
  max-height: 100%;
  max-width: 100%;
  object-fit: contain;
}

:where(.document-preview-content-2):is(.document-preview-content-2) {
  flex: 1 1 0%;
  overflow: auto;
  padding-left: 1.5rem;
  padding-right: 1.5rem;
  padding-top: 1rem;
  padding-bottom: 1rem;
}

:where(.document-preview-pre):is(.document-preview-pre) {
  white-space: pre-wrap;
  overflow-wrap: break-word;
  font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular;
  font-size: 0.875rem;
  line-height: 1.5rem;
  color: hsl(var(--foreground));
}

:where(.document-preview-content-3):is(.document-preview-content-3) {
  flex: 1 1 0%;
  overflow-y: auto;
}

:where(.document-preview-pre-2):is(.document-preview-pre-2) {
  margin-left: 1.5rem;
  margin-right: 1.5rem;
  margin-top: 1rem;
  overflow: auto;
  border-radius: 0.5rem;
  border-width: 1px;
  --tw-bg-opacity: 1;
  background-color: rgb(248 250 252 / var(--tw-bg-opacity, 1));
  padding-left: 1rem;
  padding-right: 1rem;
  padding-top: 0.75rem;
  padding-bottom: 0.75rem;
  font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular;
  font-size: 0.75rem;
  line-height: 1.625;
  --tw-text-opacity: 1;
  color: rgb(71 85 105 / var(--tw-text-opacity, 1));
}

:where(.document-preview-section-2):is(.document-preview-section-2) {
  padding-left: 1.5rem;
  padding-right: 1.5rem;
  padding-top: 1rem;
  padding-bottom: 1rem;
}
</style>
