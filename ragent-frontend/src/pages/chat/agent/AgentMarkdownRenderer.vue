<script setup lang="ts">
defineOptions({
  name: 'AgentMarkdownRenderer',
  inheritAttrs: false
})
import { mergeProps, createVNode } from 'vue'
import { getMallOrigin } from '@/utils/mall'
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
// 本地两种回环主机名的登录状态彼此独立，商城链接沿用进入客服时的主机名。
function mallHref(href?: string) {
  if (!href || !/^https?:\/\/(localhost|127\.0\.0\.1):5173\/(orders|address)([?#]|$)/i.test(href)) return href
  const url = new URL(href)
  return new URL(url.pathname + url.search + url.hash, getMallOrigin()).href
}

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
              mergeProps({ target: '_blank', rel: 'noreferrer', href: mallHref(href) }, props),
              [children]
            )
          }
        } satisfies MarkdownComponents
      "
      :content="componentProps.content"
    />
  </div>
</template>
