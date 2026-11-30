import { resolveElement } from "@/composables/component";
import { defineComponent, shallowRef } from "vue";
import { cn } from "@/lib/utils";
const Table = defineComponent((componentProps: any, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  expose({
    get element() {
      return resolveElement(forwardedElement.value);
    }
  });
  const forwardedElement = shallowRef();
  return () => {
    return <div class="ui-table-wrap relative w-full overflow-auto">
    <table ref={forwardedElement} class={cn("ui-table w-full caption-bottom text-sm", componentProps.className)} {...componentAttrs}>{componentSlots.default?.()}</table>
  </div>;
  };
}, {
  name: "Table",
  inheritAttrs: false,
  props: ["className"]
});
Table;
const TableHeader = defineComponent((componentProps: any, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  expose({
    get element() {
      return resolveElement(forwardedElement.value);
    }
  });
  const forwardedElement = shallowRef();
  return () => {
    return <thead ref={forwardedElement} class={cn("ui-table-header [&_tr]:border-b", componentProps.className)} {...componentAttrs}>{componentSlots.default?.()}</thead>;
  };
}, {
  name: "TableHeader",
  inheritAttrs: false,
  props: ["className"]
});
TableHeader;
const TableBody = defineComponent((componentProps: any, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  expose({
    get element() {
      return resolveElement(forwardedElement.value);
    }
  });
  const forwardedElement = shallowRef();
  return () => {
    return <tbody ref={forwardedElement} class={cn("ui-table-body [&_tr:last-child]:border-0", componentProps.className)} {...componentAttrs}>{componentSlots.default?.()}</tbody>;
  };
}, {
  name: "TableBody",
  inheritAttrs: false,
  props: ["className"]
});
TableBody;
const TableFooter = defineComponent((componentProps: any, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  expose({
    get element() {
      return resolveElement(forwardedElement.value);
    }
  });
  const forwardedElement = shallowRef();
  return () => {
    return <tfoot ref={forwardedElement} class={cn("ui-table-footer border-t bg-muted/50 font-medium [&>tr]:last:border-b-0", componentProps.className)} {...componentAttrs}>{componentSlots.default?.()}</tfoot>;
  };
}, {
  name: "TableFooter",
  inheritAttrs: false,
  props: ["className"]
});
TableFooter;
const TableRow = defineComponent((componentProps: any, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  expose({
    get element() {
      return resolveElement(forwardedElement.value);
    }
  });
  const forwardedElement = shallowRef();
  return () => {
    return <tr ref={forwardedElement} class={cn("ui-table-row border-b transition-colors hover:bg-muted/50 data-[state=selected]:bg-muted", componentProps.className)} {...componentAttrs}>{componentSlots.default?.()}</tr>;
  };
}, {
  name: "TableRow",
  inheritAttrs: false,
  props: ["className"]
});
TableRow;
const TableHead = defineComponent((componentProps: any, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  expose({
    get element() {
      return resolveElement(forwardedElement.value);
    }
  });
  const forwardedElement = shallowRef();
  return () => {
    return <th ref={forwardedElement} class={cn("ui-table-head h-12 px-4 text-left align-middle font-medium text-muted-foreground [&:has([role=checkbox])]:pr-0", componentProps.className)} {...componentAttrs}>{componentSlots.default?.()}</th>;
  };
}, {
  name: "TableHead",
  inheritAttrs: false,
  props: ["className"]
});
TableHead;
const TableCell = defineComponent((componentProps: any, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  expose({
    get element() {
      return resolveElement(forwardedElement.value);
    }
  });
  const forwardedElement = shallowRef();
  return () => {
    return <td ref={forwardedElement} class={cn("ui-table-cell p-4 align-middle [&:has([role=checkbox])]:pr-0", componentProps.className)} {...componentAttrs}>{componentSlots.default?.()}</td>;
  };
}, {
  name: "TableCell",
  inheritAttrs: false,
  props: ["className"]
});
TableCell;
const TableCaption = defineComponent((componentProps: any, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  expose({
    get element() {
      return resolveElement(forwardedElement.value);
    }
  });
  const forwardedElement = shallowRef();
  return () => {
    return <caption ref={forwardedElement} class={cn("ui-table-caption mt-4 text-sm text-muted-foreground", componentProps.className)} {...componentAttrs}>{componentSlots.default?.()}</caption>;
  };
}, {
  name: "TableCaption",
  inheritAttrs: false,
  props: ["className"]
});
TableCaption;
export { Table, TableHeader, TableBody, TableFooter, TableHead, TableRow, TableCell, TableCaption };
