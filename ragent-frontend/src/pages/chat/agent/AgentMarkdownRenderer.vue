<script setup lang="ts">
defineOptions({
  name: 'AgentMarkdownRenderer',
  inheritAttrs: false
})
import { mergeProps, createVNode } from 'vue'
import MarkdownImage from '@/components/markdown/MarkdownImage.vue'
import Markdown, { type MarkdownComponents } from '@/components/markdown/markdown'
import remarkGfm from 'remark-gfm'
import remarkCjkFriendly from 'remark-cjk-friendly'
import rehypeRaw from 'rehype-raw'
import rehypeSanitize from 'rehype-sanitize'
interface AgentMarkdownRendererProps {
  content: string
}

/**
 * 模型文本按 .agent-md 的实验台排版渲染
 * 代码块不做语法高亮 走纸底 mono 素块；rehype-sanitize 兜底防注入
 * 流式半截 markdown 未闭合语法会退化成原文 不会炸
 */
const componentProps = defineProps<AgentMarkdownRendererProps>()
</script>

<template>
  <div class="agent-md">
    <Markdown
      :remarkPlugins="[[remarkGfm, { singleTilde: false }], remarkCjkFriendly]"
      :rehypePlugins="[rehypeRaw, rehypeSanitize]"
      :components="
        {
          img({ src, ...props }) {
            return createVNode(MarkdownImage, mergeProps({ src: src, agent: true }, props), null)
          },
          a({ children, href, ...props }) {
            return createVNode(
              'a',
              mergeProps({ target: '_blank', rel: 'noreferrer', href: href }, props),
              [children]
            )
          }
        } satisfies MarkdownComponents
      "
      :content="componentProps.content"
    />
  </div>
</template>
