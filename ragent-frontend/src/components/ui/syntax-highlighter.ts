import { defineComponent, h, type CSSProperties, type PropType } from 'vue'
import PrismJs from 'prismjs'
import 'prismjs/components/prism-json'
import 'prismjs/components/prism-yaml'
import 'prismjs/components/prism-bash'
import 'prismjs/components/prism-java'
import 'prismjs/components/prism-typescript'
import 'prismjs/components/prism-python'
import 'prismjs/components/prism-sql'
import 'prismjs/components/prism-c'
import 'prismjs/components/prism-cpp'
import 'prismjs/components/prism-csharp'
import 'prismjs/components/prism-go'
import 'prismjs/components/prism-rust'
import 'prismjs/components/prism-powershell'
import 'prismjs/components/prism-docker'
import 'prismjs/components/prism-properties'
import './syntax-highlighter.css'

export const oneDark = 'dark'
export const oneLight = 'light'

export const Prism = defineComponent({
  inheritAttrs: false,
  props: {
    language: { type: String, default: 'text' },
    theme: String,
    PreTag: { type: String, default: 'pre' },
    customStyle: Object as PropType<CSSProperties>,
    showLineNumbers: Boolean,
    codeTagProps: Object as PropType<Record<string, unknown>>,
    lineNumberStyle: Object as PropType<CSSProperties>,
    wrapLines: Boolean
  },
  setup(props, { slots, attrs }) {
    return () => {
      const text = (slots.default?.() ?? []).map(node => typeof node.children === 'string' ? node.children : '').join('')
      const grammar = Object.hasOwn(PrismJs.languages, props.language) ? PrismJs.languages[props.language] : undefined
      const code = grammar ? h('code', { ...props.codeTagProps, innerHTML: PrismJs.highlight(text, grammar, props.language) }) : h('code', props.codeTagProps, text)
      const numbers = props.showLineNumbers ? h('span', { class: 'code-line-numbers', style: props.lineNumberStyle, 'aria-hidden': 'true' }, text.split('\n').map((_, index) => h('span', String(index + 1)))) : null
      return h(props.PreTag, { ...attrs, class: [attrs.class, 'code-highlight', props.theme, numbers && 'code-highlight-numbered'], style: props.customStyle }, [numbers, code])
    }
  }
})
