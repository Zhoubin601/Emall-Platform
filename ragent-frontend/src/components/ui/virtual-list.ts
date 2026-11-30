import { computed, defineComponent, h, nextTick, onBeforeUnmount, onMounted, shallowRef, watch, type Component, type PropType, type VNodeChild } from 'vue'
import { useVirtualizer } from '@tanstack/vue-virtual'

interface IndexOptions {
  index: number | 'LAST'
  align?: 'start' | 'center' | 'end' | 'auto'
  behavior?: ScrollBehavior
}
export interface VirtualListHandle {
  scrollToIndex(options: IndexOptions): void
}
type ListComponents = { List?: Component; Header?: Component; Footer?: Component }
type ListItem = { id?: string }

export const VirtualList = defineComponent({
  inheritAttrs: false,
  props: {
    data: { type: Array as PropType<ListItem[]>, required: true },
    itemContent: { type: Function as PropType<(index: number, item: any) => VNodeChild>, required: true },
    components: Object as PropType<ListComponents>,
    initialTopMostItemIndex: Object as PropType<IndexOptions>,
    followOutput: Boolean,
    scrollerRef: Function as PropType<(element: HTMLElement | null) => void>,
    totalListHeightChanged: Function as PropType<(height: number) => void>,
    rangeChanged: Function as PropType<(range: { startIndex: number; endIndex: number }) => void>
  },
  setup(props, { attrs, expose }) {
    const scroller = shallowRef<HTMLElement | null>(null)
    const list = useVirtualizer<HTMLElement, HTMLElement>(computed(() => ({
      count: props.data.length,
      getScrollElement: () => scroller.value,
      estimateSize: () => 180,
      getItemKey: (index) => props.data[index]?.id ?? index,
      overscan: 7,
      measureElement: (element: HTMLElement) => {
        const style = getComputedStyle(element)
        return element.getBoundingClientRect().height + (parseFloat(style.marginBlockStart) || 0) +
          (parseFloat(style.marginBlockEnd) || 0)
      }
    })))

    function scrollToIndex(options: IndexOptions) {
      const index = options.index === 'LAST' ? props.data.length - 1 : options.index
      if (index < 0 || !scroller.value) return
      list.value.scrollToIndex(index, { align: options.align, behavior: options.behavior })
      if (index === props.data.length - 1 && options.align === 'end') {
        scroller.value.scrollTop = scroller.value.scrollHeight
      }
    }

    expose({ scrollToIndex })
    onMounted(async () => {
      props.scrollerRef?.(scroller.value)
      await nextTick()
      if (props.initialTopMostItemIndex) scrollToIndex(props.initialTopMostItemIndex)
    })
    onBeforeUnmount(() => props.scrollerRef?.(null))
    watch(() => list.value.getTotalSize(), (size) => props.totalListHeightChanged?.(size), { flush: 'post' })
    watch(() => list.value.range, (range) => {
      if (range) props.rangeChanged?.({ startIndex: range.startIndex, endIndex: range.endIndex })
    }, { flush: 'post' })

    return () => {
      const visible = list.value.getVirtualItems()
      const first = visible[0]
      const last = visible[visible.length - 1]
      const List = props.components?.List ?? 'div'
      const Header = props.components?.Header
      const Footer = props.components?.Footer
      const children = visible.map(item => h('div', {
        key: item.key as string | number,
        'data-index': item.index,
        'data-item-index': item.index,
        ref: (element) => { if (element instanceof HTMLElement) list.value.measureElement(element) }
      }, [props.itemContent(item.index, props.data[item.index])]))
      const top = first?.start ?? 0
      const bottom = Math.max(0, list.value.getTotalSize() - (last?.end ?? 0))
      const listAttrs = { style: { paddingTop: top + 'px', paddingBottom: bottom + 'px' } }
      return h('div', {
        ...attrs,
        ref: scroller,
        'data-virtuoso-scroller': '',
        style: { ...attrs.style as object, overflowY: 'auto', position: 'relative' }
      }, [
        Header ? h(Header) : null,
        typeof List === 'string' ? h(List, listAttrs, children) : h(List, listAttrs, { default: () => children }),
        Footer ? h(Footer) : null
      ])
    }
  }
})
