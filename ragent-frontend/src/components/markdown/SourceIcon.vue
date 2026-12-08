<script setup lang="ts">
defineOptions({
  name: 'SourceIcon',
  inheritAttrs: false
})
import { computed, shallowRef } from 'vue'
import { refSetter } from '@/composables/component'
import { File, FileText, Globe, Image as ImageIcon, Presentation, Sheet } from 'lucide-vue-next'
import { fileExt, isExternal } from '@/lib/source'
import { cn } from '@/lib/utils'
import type { SourceRef } from '@/types'
const IMAGE_EXTS = ['png', 'jpg', 'jpeg', 'svg', 'gif', 'webp', 'bmp']

// favicon 取来源站点根目录的 /favicon.ico（浏览器标签页上的站点图标）失败回退地球
function faviconUrl(url?: string | null): string | null {
  if (!url) return null
  try {
    return `${new URL(url).origin}/favicon.ico`
  } catch {
    return null
  }
}

// 本地文件按扩展名选类型图标与配色
function fileGlyph(ext: string): {
  Icon: typeof File
  color: string
} {
  if (ext === 'pdf')
    return {
      Icon: FileText,
      color: 'source-icon-pdf'
    }
  if (ext === 'xlsx' || ext === 'xls' || ext === 'csv')
    return {
      Icon: Sheet,
      color: 'source-icon-spreadsheet'
    }
  if (ext === 'doc' || ext === 'docx')
    return {
      Icon: FileText,
      color: 'source-icon-document'
    }
  if (ext === 'ppt' || ext === 'pptx')
    return {
      Icon: Presentation,
      color: 'source-icon-presentation'
    }
  if (ext === 'md' || ext === 'markdown')
    return {
      Icon: FileText,
      color: 'source-icon-document'
    }
  if (ext === 'txt')
    return {
      Icon: FileText,
      color: 'source-icon-plain-text'
    }
  if (IMAGE_EXTS.includes(ext))
    return {
      Icon: ImageIcon,
      color: 'source-icon-image'
    }
  return {
    Icon: File,
    color: 'source-icon-file'
  }
}
interface SourceIconProps {
  source: SourceRef
  /** 控制字形尺寸 如 "h-3.5 w-3.5" */
  className?: string
}

/**
 * 来源字形：有链接的来源出真实站点 favicon（失败回退地球），本地文件出文件类型图标
 */
const componentProps = defineProps<SourceIconProps>()
const failed = shallowRef(false),
  setFailed = refSetter(failed)
const external = computed(() => isExternal(componentProps.source))
const favicon = computed(() => (external.value ? faviconUrl(componentProps.source.url) : null))
const _derived = computed(() => fileGlyph(fileExt(componentProps.source)))
</script>

<template>
  <template v-if="external && favicon && !failed">
    <img
      :src="favicon"
      alt=""
      referrerpolicy="no-referrer"
      @error="() => setFailed(true)"
      :class="cn('source-icon-img', componentProps.className)"
    />
  </template>
  <template v-else-if="external">
    <Globe :class="cn('source-icon-globe', componentProps.className)" />
  </template>
  <template v-else>
    <component :is="_derived.Icon" :class="cn(_derived.color, componentProps.className)" />
  </template>
</template>

<style scoped>
:where(.source-icon-img):is(.source-icon-img) {
  border-radius: 3px;
  object-fit: contain;
}

:where(.source-icon-globe):is(.source-icon-globe) {
  --tw-text-opacity: 1;
  color: rgb(154 160 166 / var(--tw-text-opacity, 1));
}

.source-icon-pdf {
  color: #e5484d;
}

.source-icon-spreadsheet {
  color: #12a150;
}

.source-icon-document {
  color: #2563eb;
}

.source-icon-presentation {
  color: #ea7b2c;
}

.source-icon-plain-text {
  color: #666;
}

.source-icon-image {
  color: #8b5cf6;
}

.source-icon-file {
  color: #9aa0a6;
}
</style>
