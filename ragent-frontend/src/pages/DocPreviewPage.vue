<script setup lang="ts">
import { refSetter, watchEffectWithCleanup } from '@/composables/component'
import { shallowRef } from 'vue'
import { useParams } from '@/router/navigation'
import { FileText, Loader2 } from 'lucide-vue-next'
import { DocumentPreview } from '@/components/document/DocumentPreview'
import { getDocument } from '@/services/knowledgeService'
type DocMeta = Awaited<ReturnType<typeof getDocument>>
const _params = useParams<{
  docId: string
}>()
const doc = shallowRef<DocMeta | null>(null),
  setDoc = refSetter(doc)
const status = shallowRef<'loading' | 'done' | 'error'>('loading'),
  setStatus = refSetter(status)
watchEffectWithCleanup(
  () => {
    if (!_params.docId) {
      setStatus('error')
      return
    }
    let cancelled = false
    setStatus('loading')
    getDocument(_params.docId)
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
  () => [_params.docId]
)
</script>

<template>
  <div class="flex h-screen flex-col bg-white">
    <header class="flex shrink-0 items-center gap-2 border-b border-[#EFEFEF] px-6 py-3.5">
      <FileText class="h-5 w-5 shrink-0 text-[#666666]" />
      <h1 class="truncate text-base font-medium text-[#1A1A1A]" :title="doc?.docName || ''">
        {{ doc?.docName || '文档预览' }}
      </h1>
    </header>
    <div class="flex flex-1 flex-col overflow-hidden">
      <template v-if="status === 'loading'"
        ><div class="flex flex-1 items-center justify-center gap-2 text-sm text-[#999999]">
          <Loader2 class="h-4 w-4 animate-spin" />
          正在加载…
        </div></template
      ><template v-else
        ><template v-if="status === 'error' || !doc || !_params.docId"
          ><div class="flex flex-1 items-center justify-center text-sm text-[#999999]">
            无法加载该文档，可能已被删除。
          </div></template
        ><template v-else
          ><DocumentPreview
            :docId="_params.docId"
            :fileType="doc.fileType"
            :docName="doc.docName" /></template
      ></template>
    </div>
  </div>
</template>
