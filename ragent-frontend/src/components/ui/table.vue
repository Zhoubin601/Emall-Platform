<script lang="ts">
import { mergeProps, createVNode, defineComponent, shallowRef } from "vue";
import { resolveElement } from "@/composables/component";
import { cn } from "@/lib/utils";
const Table = defineComponent(
  (componentProps: any, { attrs: componentAttrs, slots: componentSlots, expose }) => {
    expose({
      get element() {
        return resolveElement(forwardedElement.value);
      }
    });
    const forwardedElement = shallowRef();
    return () => {
      return createVNode(
        "div",
        {
          class: "ui-table-wrap table-content"
        },
        [
          createVNode(
            "table",
            mergeProps(
              {
                ref: forwardedElement,
                class: cn("ui-table table-table", componentProps.className)
              },
              componentAttrs
            ),
            [componentSlots.default?.()]
          )
        ]
      );
    };
  },
  {
    name: "Table",
    inheritAttrs: false,
    props: ["className"]
  }
);

const TableHeader = defineComponent(
  (componentProps: any, { attrs: componentAttrs, slots: componentSlots, expose }) => {
    expose({
      get element() {
        return resolveElement(forwardedElement.value);
      }
    });
    const forwardedElement = shallowRef();
    return () => {
      return createVNode(
        "thead",
        mergeProps(
          {
            ref: forwardedElement,
            class: cn("ui-table-header table-thead", componentProps.className)
          },
          componentAttrs
        ),
        [componentSlots.default?.()]
      );
    };
  },
  {
    name: "TableHeader",
    inheritAttrs: false,
    props: ["className"]
  }
);

const TableBody = defineComponent(
  (componentProps: any, { attrs: componentAttrs, slots: componentSlots, expose }) => {
    expose({
      get element() {
        return resolveElement(forwardedElement.value);
      }
    });
    const forwardedElement = shallowRef();
    return () => {
      return createVNode(
        "tbody",
        mergeProps(
          {
            ref: forwardedElement,
            class: cn("ui-table-body table-tbody", componentProps.className)
          },
          componentAttrs
        ),
        [componentSlots.default?.()]
      );
    };
  },
  {
    name: "TableBody",
    inheritAttrs: false,
    props: ["className"]
  }
);

const TableFooter = defineComponent(
  (componentProps: any, { attrs: componentAttrs, slots: componentSlots, expose }) => {
    expose({
      get element() {
        return resolveElement(forwardedElement.value);
      }
    });
    const forwardedElement = shallowRef();
    return () => {
      return createVNode(
        "tfoot",
        mergeProps(
          {
            ref: forwardedElement,
            class: cn(
              "ui-table-footer table-tfoot",
              componentProps.className
            )
          },
          componentAttrs
        ),
        [componentSlots.default?.()]
      );
    };
  },
  {
    name: "TableFooter",
    inheritAttrs: false,
    props: ["className"]
  }
);

const TableRow = defineComponent(
  (componentProps: any, { attrs: componentAttrs, slots: componentSlots, expose }) => {
    expose({
      get element() {
        return resolveElement(forwardedElement.value);
      }
    });
    const forwardedElement = shallowRef();
    return () => {
      return createVNode(
        "tr",
        mergeProps(
          {
            ref: forwardedElement,
            class: cn(
              "ui-table-row table-tr",
              componentProps.className
            )
          },
          componentAttrs
        ),
        [componentSlots.default?.()]
      );
    };
  },
  {
    name: "TableRow",
    inheritAttrs: false,
    props: ["className"]
  }
);

const TableHead = defineComponent(
  (componentProps: any, { attrs: componentAttrs, slots: componentSlots, expose }) => {
    expose({
      get element() {
        return resolveElement(forwardedElement.value);
      }
    });
    const forwardedElement = shallowRef();
    return () => {
      return createVNode(
        "th",
        mergeProps(
          {
            ref: forwardedElement,
            class: cn(
              "ui-table-head table-th",
              componentProps.className
            )
          },
          componentAttrs
        ),
        [componentSlots.default?.()]
      );
    };
  },
  {
    name: "TableHead",
    inheritAttrs: false,
    props: ["className"]
  }
);

const TableCell = defineComponent(
  (componentProps: any, { attrs: componentAttrs, slots: componentSlots, expose }) => {
    expose({
      get element() {
        return resolveElement(forwardedElement.value);
      }
    });
    const forwardedElement = shallowRef();
    return () => {
      return createVNode(
        "td",
        mergeProps(
          {
            ref: forwardedElement,
            class: cn(
              "ui-table-cell table-td",
              componentProps.className
            )
          },
          componentAttrs
        ),
        [componentSlots.default?.()]
      );
    };
  },
  {
    name: "TableCell",
    inheritAttrs: false,
    props: ["className"]
  }
);

const TableCaption = defineComponent(
  (componentProps: any, { attrs: componentAttrs, slots: componentSlots, expose }) => {
    expose({
      get element() {
        return resolveElement(forwardedElement.value);
      }
    });
    const forwardedElement = shallowRef();
    return () => {
      return createVNode(
        "caption",
        mergeProps(
          {
            ref: forwardedElement,
            class: cn(
              "ui-table-caption table-caption-text",
              componentProps.className
            )
          },
          componentAttrs
        ),
        [componentSlots.default?.()]
      );
    };
  },
  {
    name: "TableCaption",
    inheritAttrs: false,
    props: ["className"]
  }
);

export { Table, TableHeader, TableBody, TableFooter, TableHead, TableRow, TableCell, TableCaption };
export default Table;
</script>

<style scoped>
:where(.table-content):is(.table-content) {
  position: relative;
  width: 100%;
  overflow: auto;
}

:where(.table-table):is(.table-table) {
  width: 100%;
  caption-side: bottom;
  font-size: 0.875rem;
  line-height: 1.25rem;
}

:global(.table-thead tr) {
  border-bottom-width: 1px;
}

:global(.table-tbody tr:last-child) {
  border-width: 0px;
}

:global(.table-tfoot) {
  border-top-width: 1px;
  background-color: hsl(var(--muted) / 0.5);
  font-weight: 500;
}

:global(.table-tfoot:last-child>tr) {
  border-bottom-width: 0px;
}

:global(.table-tr) {
  border-bottom-width: 1px;
  transition-property: color, background-color, border-color, text-decoration-color, fill, stroke;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;
}

:global(.table-tr:hover) {
  background-color: hsl(var(--muted) / 0.5);
}

:global(.table-tr[data-state="selected"]) {
  background-color: hsl(var(--muted));
}

:global(.table-th) {
  height: 3rem;
  padding-left: 1rem;
  padding-right: 1rem;
  text-align: left;
  vertical-align: middle;
  font-weight: 500;
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:global(.table-th:has([role=checkbox])) {
  padding-right: 0px;
}

:global(.table-td) {
  padding: 1rem;
  vertical-align: middle;
}

:global(.table-td:has([role=checkbox])) {
  padding-right: 0px;
}

:global(.table-caption-text) {
  margin-top: 1rem;
  font-size: 0.875rem;
  line-height: 1.25rem;
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}
</style>
