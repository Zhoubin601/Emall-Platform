<script setup lang="ts">
import { refSetter, watchEffectWithCleanup } from '@/composables/component'
import { computed, shallowRef } from 'vue'
import { useRoute } from 'vue-router'
import { FileText, Loader2 } from 'lucide-vue-next'
import DocumentPreview from '@/components/document/DocumentPreview.vue'
import { getDocument } from '@/services/knowledgeService'
type DocMeta = Awaited<ReturnType<typeof getDocument>>
const route = useRoute()
const docId = computed(() => route.params.docId as string | undefined)
const doc = shallowRef<DocMeta | null>(null),
  setDoc = refSetter(doc)
const status = shallowRef<'loading' | 'done' | 'error'>('loading'),
  setStatus = refSetter(status)
watchEffectWithCleanup(
  () => {
    if (!docId.value) {
      setStatus('error')
      return
    }
    let cancelled = false
    setStatus('loading')
    getDocument(docId.value)
      .then((data) => {
        if (cancelled) return
        setDoc(data)
        setStatus('done')
        document.title = `${data.docName || '文档'} - 来源预览`
      })
      .catch(() => {
        if (!cancelled) setStatus('error')
      })
    return () => {
      cancelled = true
    }
  },
  () => [docId.value]
)
</script>

<template>
  <div class="doc-preview-stack">
    <header class="doc-preview-header">
      <FileText class="doc-preview-file-text" />
      <h1 class="doc-preview-heading" :title="doc?.docName || ''">
        {{ doc?.docName || '文档预览' }}
      </h1>
    </header>
    <div class="doc-preview-stack-2">
      <template v-if="status === 'loading'"
        ><div class="doc-preview-row">
          <Loader2 class="doc-preview-loader2" />
          正在加载…
        </div></template
      ><template v-else
        ><template v-if="status === 'error' || !doc || !docId"
          ><div class="doc-preview-section">
            无法加载该文档，可能已被删除。
          </div></template
        ><template v-else
          ><DocumentPreview
            :docId="docId"
            :fileType="doc.fileType"
            :docName="doc.docName" /></template
      ></template>
    </div>
  </div>
</template>

<style scoped>
:where(.doc-preview-stack):is(.doc-preview-stack) {
  display: flex;
  height: 100vh;
  flex-direction: column;
  --tw-bg-opacity: 1;
  background-color: rgb(255 255 255 / var(--tw-bg-opacity, 1));
}

:where(.doc-preview-header):is(.doc-preview-header) {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 0.5rem;
  border-bottom-width: 1px;
  --tw-border-opacity: 1;
  border-color: rgb(239 239 239 / var(--tw-border-opacity, 1));
  padding-left: 1.5rem;
  padding-right: 1.5rem;
  padding-top: 0.875rem;
  padding-bottom: 0.875rem;
}

:where(.doc-preview-file-text):is(.doc-preview-file-text) {
  height: 1.25rem;
  width: 1.25rem;
  flex-shrink: 0;
  --tw-text-opacity: 1;
  color: rgb(102 102 102 / var(--tw-text-opacity, 1));
}

:where(.doc-preview-heading):is(.doc-preview-heading) {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 1rem;
  line-height: 1.5rem;
  font-weight: 500;
  --tw-text-opacity: 1;
  color: rgb(26 26 26 / var(--tw-text-opacity, 1));
}

:where(.doc-preview-stack-2):is(.doc-preview-stack-2) {
  display: flex;
  flex: 1 1 0%;
  flex-direction: column;
  overflow: hidden;
}

:where(.doc-preview-row):is(.doc-preview-row) {
  display: flex;
  flex: 1 1 0%;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  font-size: 0.875rem;
  line-height: 1.25rem;
  --tw-text-opacity: 1;
  color: rgb(153 153 153 / var(--tw-text-opacity, 1));
}

:where(.doc-preview-loader2):is(.doc-preview-loader2) {
  height: 1rem;
  width: 1rem;
  animation: spin 1s linear infinite;
}

:where(.doc-preview-section):is(.doc-preview-section) {
  display: flex;
  flex: 1 1 0%;
  align-items: center;
  justify-content: center;
  font-size: 0.875rem;
  line-height: 1.25rem;
  --tw-text-opacity: 1;
  color: rgb(153 153 153 / var(--tw-text-opacity, 1));
}

@keyframes spin {
    to {
        transform: rotate(360deg)
    }
}
</style>
