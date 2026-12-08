import { computed, defineComponent, h, type PropType, type VNodeChild } from 'vue'
import { unified, type PluggableList } from 'unified'
import remarkParse from 'remark-parse'
import remarkRehype from 'remark-rehype'
import rehypeSanitize from 'rehype-sanitize'
import type { Element, RootContent } from 'hast'

interface MarkdownNodeProps extends Record<string, unknown> {
  children: VNodeChild
  class?: string
  src?: string
  href?: string
  alt?: string
}

export type MarkdownComponents = Record<string, (props: MarkdownNodeProps) => VNodeChild>

function childrenText(children: RootContent[]): string {
  return children.map((node) => node.type === 'text' ? node.value : node.type === 'element' ? childrenText(node.children) : '').join('')
}

function htmlAttributes(node: Element) {
  const attrs: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(node.properties)) {
    const name = key === 'className' ? 'class' : key === 'htmlFor' ? 'for' :
      key.startsWith('data') || key.startsWith('aria') ? key.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase()) : key
    attrs[name] = Array.isArray(value) ? value.join(' ') : value
  }
  return attrs
}

function renderNode(node: RootContent, components: MarkdownComponents, key: string): VNodeChild {
  if (node.type === 'text') return node.value
  if (node.type !== 'element') return null
  const attrs = htmlAttributes(node)
  const children = node.children.map((child, index) => renderNode(child, components, key + '.' + index))
  const render = components[node.tagName]
  if (render) {
    return render({
      ...attrs,
      key,
      children: node.tagName === 'code' || node.children.every(child => child.type === 'text') ? childrenText(node.children) : children
    })
  }
  const element = h(node.tagName, { ...attrs, key }, children)
  return element
}

export default defineComponent({
  inheritAttrs: false,
  props: {
    content: { type: String, default: '' },
    remarkPlugins: Array as PropType<PluggableList>,
    rehypePlugins: Array as PropType<PluggableList>,
    components: Object as PropType<MarkdownComponents>
  },
  setup(props, { attrs }) {
    const tree = computed(() => {
      const processor = unified().use(remarkParse).use(props.remarkPlugins ?? [])
        .use(remarkRehype, { allowDangerousHtml: true })
        .use(props.rehypePlugins ?? []).use(rehypeSanitize)
      return processor.runSync(processor.parse(props.content))
    })
    return () => {
      const nodes = tree.value.children.map((node, index) => renderNode(node, props.components ?? {}, String(index)))
      return attrs.class ? h("div", attrs, nodes) : nodes
    }
  }
})
