<script lang="ts">
import { createVNode, defineComponent, h, mergeProps, shallowRef } from "vue";
import { resolveElement } from "@/composables/component";
import { injectDialogRootContext, Primitive } from "reka-ui";
import * as AlertDialogPrimitive from "@/components/ui/primitives/alert-dialog";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button.vue";
const AlertDialog = AlertDialogPrimitive.Root;
const AlertDialogTrigger = AlertDialogPrimitive.Trigger;
const AlertDialogPortal = AlertDialogPrimitive.Portal;
const AlertDialogOverlay = defineComponent(
  (componentProps: any, { attrs: componentAttrs, slots: componentSlots, expose }) => {
    expose({
      get element() {
        return resolveElement(forwardedElement.value);
      }
    });
    const forwardedElement = shallowRef();
    return () => {
      return createVNode(
        AlertDialogPrimitive.Overlay,
        mergeProps(
          {
            ref: forwardedElement,
            class: cn(
              "ui-alert-dialog-overlay data-[state=open]:animate-in data-[state=closed]:animate-out alert-dialog-alert-dialog-overlay",
              componentProps.className
            )
          },
          componentAttrs
        ),
        {
          default: () => [componentSlots.default?.()]
        }
      );
    };
  },
  {
    name: "AlertDialogOverlay",
    inheritAttrs: false,
    props: ["className"]
  }
);

const AlertDialogContent = defineComponent(
  (componentProps: any, { attrs: componentAttrs, slots: componentSlots, expose }) => {
    expose({
      get element() {
        return resolveElement(forwardedElement.value);
      }
    });
    const forwardedElement = shallowRef();
    return () => {
      return createVNode(AlertDialogPortal, null, {
        default: () => [
          createVNode(AlertDialogOverlay, null, null),
          createVNode(
            AlertDialogPrimitive.Content,
            mergeProps(
              {
                ref: forwardedElement,
                class: cn(
                  "ui-alert-dialog-content alert-dialog-alert-dialog-content",
                  componentProps.className
                )
              },
              componentAttrs
            ),
            {
              default: () => [componentSlots.default?.()]
            }
          )
        ]
      });
    };
  },
  {
    name: "AlertDialogContent",
    inheritAttrs: false,
    props: ["className"]
  }
);

const AlertDialogHeader = defineComponent(
  (componentProps: any, { attrs: componentAttrs, slots: componentSlots }) => {
    return () => {
      return createVNode(
        "div",
        mergeProps(
          {
            class: cn("alert-dialog-stack", componentProps.className)
          },
          componentAttrs
        ),
        [componentSlots.default?.()]
      );
    };
  },
  {
    name: "AlertDialogHeader",
    inheritAttrs: false,
    props: [
      "defaultChecked",
      "defaultValue",
      "suppressContentEditableWarning",
      "suppressHydrationWarning",
      "accessKey",
      "autoCapitalize",
      "autoFocus",
      "className",
      "contentEditable",
      "contextMenu",
      "dir",
      "draggable",
      "enterKeyHint",
      "hidden",
      "id",
      "lang",
      "nonce",
      "slot",
      "spellCheck",
      "style",
      "tabIndex",
      "title",
      "translate",
      "radioGroup",
      "role",
      "about",
      "content",
      "datatype",
      "inlist",
      "prefix",
      "property",
      "rel",
      "resource",
      "rev",
      "typeof",
      "vocab",
      "autoCorrect",
      "autoSave",
      "color",
      "itemProp",
      "itemScope",
      "itemType",
      "itemID",
      "itemRef",
      "results",
      "security",
      "unselectable",
      "inputMode",
      "is",
      "exportparts",
      "part",
      "aria-activedescendant",
      "aria-atomic",
      "aria-autocomplete",
      "aria-braillelabel",
      "aria-brailleroledescription",
      "aria-busy",
      "aria-checked",
      "aria-colcount",
      "aria-colindex",
      "aria-colindextext",
      "aria-colspan",
      "aria-controls",
      "aria-current",
      "aria-describedby",
      "aria-description",
      "aria-details",
      "aria-disabled",
      "aria-dropeffect",
      "aria-errormessage",
      "aria-expanded",
      "aria-flowto",
      "aria-grabbed",
      "aria-haspopup",
      "aria-hidden",
      "aria-invalid",
      "aria-keyshortcuts",
      "aria-label",
      "aria-labelledby",
      "aria-level",
      "aria-live",
      "aria-modal",
      "aria-multiline",
      "aria-multiselectable",
      "aria-orientation",
      "aria-owns",
      "aria-placeholder",
      "aria-posinset",
      "aria-pressed",
      "aria-readonly",
      "aria-relevant",
      "aria-required",
      "aria-roledescription",
      "aria-rowcount",
      "aria-rowindex",
      "aria-rowindextext",
      "aria-rowspan",
      "aria-selected",
      "aria-setsize",
      "aria-sort",
      "aria-valuemax",
      "aria-valuemin",
      "aria-valuenow",
      "aria-valuetext",
      "dangerouslySetInnerHTML",
      "onCopy",
      "onCopyCapture",
      "onCut",
      "onCutCapture",
      "onPaste",
      "onPasteCapture",
      "onCompositionEnd",
      "onCompositionEndCapture",
      "onCompositionStart",
      "onCompositionStartCapture",
      "onCompositionUpdate",
      "onCompositionUpdateCapture",
      "onFocus",
      "onFocusCapture",
      "onBlur",
      "onBlurCapture",
      "onChange",
      "onChangeCapture",
      "onBeforeInput",
      "onBeforeInputCapture",
      "onInput",
      "onInputCapture",
      "onReset",
      "onResetCapture",
      "onSubmit",
      "onSubmitCapture",
      "onInvalid",
      "onInvalidCapture",
      "onLoad",
      "onLoadCapture",
      "onError",
      "onErrorCapture",
      "onKeyDown",
      "onKeyDownCapture",
      "onKeyPress",
      "onKeyPressCapture",
      "onKeyUp",
      "onKeyUpCapture",
      "onAbort",
      "onAbortCapture",
      "onCanPlay",
      "onCanPlayCapture",
      "onCanPlayThrough",
      "onCanPlayThroughCapture",
      "onDurationChange",
      "onDurationChangeCapture",
      "onEmptied",
      "onEmptiedCapture",
      "onEncrypted",
      "onEncryptedCapture",
      "onEnded",
      "onEndedCapture",
      "onLoadedData",
      "onLoadedDataCapture",
      "onLoadedMetadata",
      "onLoadedMetadataCapture",
      "onLoadStart",
      "onLoadStartCapture",
      "onPause",
      "onPauseCapture",
      "onPlay",
      "onPlayCapture",
      "onPlaying",
      "onPlayingCapture",
      "onProgress",
      "onProgressCapture",
      "onRateChange",
      "onRateChangeCapture",
      "onSeeked",
      "onSeekedCapture",
      "onSeeking",
      "onSeekingCapture",
      "onStalled",
      "onStalledCapture",
      "onSuspend",
      "onSuspendCapture",
      "onTimeUpdate",
      "onTimeUpdateCapture",
      "onVolumeChange",
      "onVolumeChangeCapture",
      "onWaiting",
      "onWaitingCapture",
      "onAuxClick",
      "onAuxClickCapture",
      "onClick",
      "onClickCapture",
      "onContextMenu",
      "onContextMenuCapture",
      "onDoubleClick",
      "onDoubleClickCapture",
      "onDrag",
      "onDragCapture",
      "onDragEnd",
      "onDragEndCapture",
      "onDragEnter",
      "onDragEnterCapture",
      "onDragExit",
      "onDragExitCapture",
      "onDragLeave",
      "onDragLeaveCapture",
      "onDragOver",
      "onDragOverCapture",
      "onDragStart",
      "onDragStartCapture",
      "onDrop",
      "onDropCapture",
      "onMouseDown",
      "onMouseDownCapture",
      "onMouseEnter",
      "onMouseLeave",
      "onMouseMove",
      "onMouseMoveCapture",
      "onMouseOut",
      "onMouseOutCapture",
      "onMouseOver",
      "onMouseOverCapture",
      "onMouseUp",
      "onMouseUpCapture",
      "onSelect",
      "onSelectCapture",
      "onTouchCancel",
      "onTouchCancelCapture",
      "onTouchEnd",
      "onTouchEndCapture",
      "onTouchMove",
      "onTouchMoveCapture",
      "onTouchStart",
      "onTouchStartCapture",
      "onPointerDown",
      "onPointerDownCapture",
      "onPointerMove",
      "onPointerMoveCapture",
      "onPointerUp",
      "onPointerUpCapture",
      "onPointerCancel",
      "onPointerCancelCapture",
      "onPointerEnter",
      "onPointerLeave",
      "onPointerOver",
      "onPointerOverCapture",
      "onPointerOut",
      "onPointerOutCapture",
      "onGotPointerCapture",
      "onGotPointerCaptureCapture",
      "onLostPointerCapture",
      "onLostPointerCaptureCapture",
      "onScroll",
      "onScrollCapture",
      "onWheel",
      "onWheelCapture",
      "onAnimationStart",
      "onAnimationStartCapture",
      "onAnimationEnd",
      "onAnimationEndCapture",
      "onAnimationIteration",
      "onAnimationIterationCapture",
      "onTransitionEnd",
      "onTransitionEndCapture"
    ]
  }
);

const AlertDialogFooter = defineComponent(
  (componentProps: any, { attrs: componentAttrs, slots: componentSlots }) => {
    return () => {
      return createVNode(
        "div",
        mergeProps(
          {
            class: cn(
              "alert-dialog-row",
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
    name: "AlertDialogFooter",
    inheritAttrs: false,
    props: [
      "defaultChecked",
      "defaultValue",
      "suppressContentEditableWarning",
      "suppressHydrationWarning",
      "accessKey",
      "autoCapitalize",
      "autoFocus",
      "className",
      "contentEditable",
      "contextMenu",
      "dir",
      "draggable",
      "enterKeyHint",
      "hidden",
      "id",
      "lang",
      "nonce",
      "slot",
      "spellCheck",
      "style",
      "tabIndex",
      "title",
      "translate",
      "radioGroup",
      "role",
      "about",
      "content",
      "datatype",
      "inlist",
      "prefix",
      "property",
      "rel",
      "resource",
      "rev",
      "typeof",
      "vocab",
      "autoCorrect",
      "autoSave",
      "color",
      "itemProp",
      "itemScope",
      "itemType",
      "itemID",
      "itemRef",
      "results",
      "security",
      "unselectable",
      "inputMode",
      "is",
      "exportparts",
      "part",
      "aria-activedescendant",
      "aria-atomic",
      "aria-autocomplete",
      "aria-braillelabel",
      "aria-brailleroledescription",
      "aria-busy",
      "aria-checked",
      "aria-colcount",
      "aria-colindex",
      "aria-colindextext",
      "aria-colspan",
      "aria-controls",
      "aria-current",
      "aria-describedby",
      "aria-description",
      "aria-details",
      "aria-disabled",
      "aria-dropeffect",
      "aria-errormessage",
      "aria-expanded",
      "aria-flowto",
      "aria-grabbed",
      "aria-haspopup",
      "aria-hidden",
      "aria-invalid",
      "aria-keyshortcuts",
      "aria-label",
      "aria-labelledby",
      "aria-level",
      "aria-live",
      "aria-modal",
      "aria-multiline",
      "aria-multiselectable",
      "aria-orientation",
      "aria-owns",
      "aria-placeholder",
      "aria-posinset",
      "aria-pressed",
      "aria-readonly",
      "aria-relevant",
      "aria-required",
      "aria-roledescription",
      "aria-rowcount",
      "aria-rowindex",
      "aria-rowindextext",
      "aria-rowspan",
      "aria-selected",
      "aria-setsize",
      "aria-sort",
      "aria-valuemax",
      "aria-valuemin",
      "aria-valuenow",
      "aria-valuetext",
      "dangerouslySetInnerHTML",
      "onCopy",
      "onCopyCapture",
      "onCut",
      "onCutCapture",
      "onPaste",
      "onPasteCapture",
      "onCompositionEnd",
      "onCompositionEndCapture",
      "onCompositionStart",
      "onCompositionStartCapture",
      "onCompositionUpdate",
      "onCompositionUpdateCapture",
      "onFocus",
      "onFocusCapture",
      "onBlur",
      "onBlurCapture",
      "onChange",
      "onChangeCapture",
      "onBeforeInput",
      "onBeforeInputCapture",
      "onInput",
      "onInputCapture",
      "onReset",
      "onResetCapture",
      "onSubmit",
      "onSubmitCapture",
      "onInvalid",
      "onInvalidCapture",
      "onLoad",
      "onLoadCapture",
      "onError",
      "onErrorCapture",
      "onKeyDown",
      "onKeyDownCapture",
      "onKeyPress",
      "onKeyPressCapture",
      "onKeyUp",
      "onKeyUpCapture",
      "onAbort",
      "onAbortCapture",
      "onCanPlay",
      "onCanPlayCapture",
      "onCanPlayThrough",
      "onCanPlayThroughCapture",
      "onDurationChange",
      "onDurationChangeCapture",
      "onEmptied",
      "onEmptiedCapture",
      "onEncrypted",
      "onEncryptedCapture",
      "onEnded",
      "onEndedCapture",
      "onLoadedData",
      "onLoadedDataCapture",
      "onLoadedMetadata",
      "onLoadedMetadataCapture",
      "onLoadStart",
      "onLoadStartCapture",
      "onPause",
      "onPauseCapture",
      "onPlay",
      "onPlayCapture",
      "onPlaying",
      "onPlayingCapture",
      "onProgress",
      "onProgressCapture",
      "onRateChange",
      "onRateChangeCapture",
      "onSeeked",
      "onSeekedCapture",
      "onSeeking",
      "onSeekingCapture",
      "onStalled",
      "onStalledCapture",
      "onSuspend",
      "onSuspendCapture",
      "onTimeUpdate",
      "onTimeUpdateCapture",
      "onVolumeChange",
      "onVolumeChangeCapture",
      "onWaiting",
      "onWaitingCapture",
      "onAuxClick",
      "onAuxClickCapture",
      "onClick",
      "onClickCapture",
      "onContextMenu",
      "onContextMenuCapture",
      "onDoubleClick",
      "onDoubleClickCapture",
      "onDrag",
      "onDragCapture",
      "onDragEnd",
      "onDragEndCapture",
      "onDragEnter",
      "onDragEnterCapture",
      "onDragExit",
      "onDragExitCapture",
      "onDragLeave",
      "onDragLeaveCapture",
      "onDragOver",
      "onDragOverCapture",
      "onDragStart",
      "onDragStartCapture",
      "onDrop",
      "onDropCapture",
      "onMouseDown",
      "onMouseDownCapture",
      "onMouseEnter",
      "onMouseLeave",
      "onMouseMove",
      "onMouseMoveCapture",
      "onMouseOut",
      "onMouseOutCapture",
      "onMouseOver",
      "onMouseOverCapture",
      "onMouseUp",
      "onMouseUpCapture",
      "onSelect",
      "onSelectCapture",
      "onTouchCancel",
      "onTouchCancelCapture",
      "onTouchEnd",
      "onTouchEndCapture",
      "onTouchMove",
      "onTouchMoveCapture",
      "onTouchStart",
      "onTouchStartCapture",
      "onPointerDown",
      "onPointerDownCapture",
      "onPointerMove",
      "onPointerMoveCapture",
      "onPointerUp",
      "onPointerUpCapture",
      "onPointerCancel",
      "onPointerCancelCapture",
      "onPointerEnter",
      "onPointerLeave",
      "onPointerOver",
      "onPointerOverCapture",
      "onPointerOut",
      "onPointerOutCapture",
      "onGotPointerCapture",
      "onGotPointerCaptureCapture",
      "onLostPointerCapture",
      "onLostPointerCaptureCapture",
      "onScroll",
      "onScrollCapture",
      "onWheel",
      "onWheelCapture",
      "onAnimationStart",
      "onAnimationStartCapture",
      "onAnimationEnd",
      "onAnimationEndCapture",
      "onAnimationIteration",
      "onAnimationIterationCapture",
      "onTransitionEnd",
      "onTransitionEndCapture"
    ]
  }
);

const AlertDialogTitle = defineComponent(
  (componentProps: any, { attrs: componentAttrs, slots: componentSlots, expose }) => {
    expose({
      get element() {
        return resolveElement(forwardedElement.value);
      }
    });
    const forwardedElement = shallowRef();
    return () => {
      return createVNode(
        AlertDialogPrimitive.Title,
        mergeProps(
          {
            ref: forwardedElement,
            class: cn("alert-dialog-alert-dialog-title", componentProps.className)
          },
          componentAttrs
        ),
        {
          default: () => [componentSlots.default?.()]
        }
      );
    };
  },
  {
    name: "AlertDialogTitle",
    inheritAttrs: false,
    props: ["className"]
  }
);

const AlertDialogDescription = defineComponent(
  (componentProps: any, { attrs: componentAttrs, slots: componentSlots, expose }) => {
    expose({
      get element() {
        return resolveElement(forwardedElement.value);
      }
    });
    const forwardedElement = shallowRef();
    return () => {
      return createVNode(
        AlertDialogPrimitive.Description,
        mergeProps(
          {
            ref: forwardedElement,
            class: cn("alert-dialog-alert-dialog-description", componentProps.className)
          },
          componentAttrs
        ),
        {
          default: () => [componentSlots.default?.()]
        }
      );
    };
  },
  {
    name: "AlertDialogDescription",
    inheritAttrs: false,
    props: ["className"]
  }
);

const AlertDialogAction = defineComponent({
  name: "AlertDialogAction",
  inheritAttrs: false,
  props: {
    className: String
  },
  emits: {
    click: (_event: MouseEvent) => true
  },
  setup(props, { attrs, slots, expose, emit }) {
    const dialog = injectDialogRootContext();
    const forwardedElement = shallowRef();
    expose({
      get element() {
        return resolveElement(forwardedElement.value);
      }
    });
    function confirm(event: MouseEvent) {
      // 调用方需要先读取确认目标，关闭弹窗时通常会清空该状态。
      emit("click", event);
      if (!event.defaultPrevented) dialog.onOpenChange(false);
    }
    return () =>
      h(
        Primitive,
        mergeProps(
          {
            as: "button",
            type: "button",
            ref: forwardedElement,
            "data-variant": "default",
            class: cn(buttonVariants(), props.className)
          },
          attrs,
          {
            onClick: confirm
          }
        ),
        slots
      );
  }
});
const AlertDialogCancel = defineComponent(
  (componentProps: any, { attrs: componentAttrs, slots: componentSlots, expose }) => {
    expose({
      get element() {
        return resolveElement(forwardedElement.value);
      }
    });
    const forwardedElement = shallowRef();
    return () => {
      return createVNode(
        AlertDialogPrimitive.Cancel,
        mergeProps(
          {
            ref: forwardedElement,
            "data-variant": "outline",
            class: cn(
              buttonVariants({
                variant: "outline"
              }),
              "alert-dialog-alert-dialog-cancel",
              componentProps.className
            )
          },
          componentAttrs
        ),
        {
          default: () => [componentSlots.default?.()]
        }
      );
    };
  },
  {
    name: "AlertDialogCancel",
    inheritAttrs: false,
    props: ["className"]
  }
);

export {
  AlertDialog,
  AlertDialogTrigger,
  AlertDialogPortal,
  AlertDialogOverlay,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogFooter,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogAction,
  AlertDialogCancel
};
export default AlertDialogContent;
</script>

<style scoped>
:global(.alert-dialog-alert-dialog-overlay) {
  position: fixed;
  inset: 0px;
  z-index: 50;
  background-color: rgb(15 23 42 / 0.7);
  --tw-backdrop-blur: blur(4px);
  -webkit-backdrop-filter: var(--tw-backdrop-blur) var(--tw-backdrop-brightness) var(--tw-backdrop-contrast) var(--tw-backdrop-grayscale) var(--tw-backdrop-hue-rotate) var(--tw-backdrop-invert) var(--tw-backdrop-opacity) var(--tw-backdrop-saturate) var(--tw-backdrop-sepia);
  backdrop-filter: var(--tw-backdrop-blur) var(--tw-backdrop-brightness) var(--tw-backdrop-contrast) var(--tw-backdrop-grayscale) var(--tw-backdrop-hue-rotate) var(--tw-backdrop-invert) var(--tw-backdrop-opacity) var(--tw-backdrop-saturate) var(--tw-backdrop-sepia);
}

:where(.alert-dialog-alert-dialog-content):is(.alert-dialog-alert-dialog-content) {
  position: fixed;
  left: 50%;
  top: 50%;
  z-index: 50;
  display: grid;
  width: 100%;
  max-width: 28rem;
  --tw-translate-x: -50%;
  --tw-translate-y: -50%;
  transform: translate(var(--tw-translate-x), var(--tw-translate-y)) rotate(var(--tw-rotate)) skewX(var(--tw-skew-x)) skewY(var(--tw-skew-y)) scaleX(var(--tw-scale-x)) scaleY(var(--tw-scale-y));
  gap: 1rem;
  border-width: 1px;
  border-color: hsl(var(--border) / 0.8);
  background-color: hsl(var(--card));
  padding: 1.5rem;
  --tw-shadow: 0 24px 60px -30px rgba(10, 10, 15, 0.65);
  --tw-shadow-colored: 0 24px 60px -30px var(--tw-shadow-color);
  box-shadow: var(--tw-ring-offset-shadow, 0 0 #0000), var(--tw-ring-shadow, 0 0 #0000), var(--tw-shadow);
  transition-duration: 200ms;
}

:global(.alert-dialog-stack) {
  display: flex;
  flex-direction: column;
  text-align: left;
}

:global(.alert-dialog-stack > :not([hidden]) ~ :not([hidden])) {
  --tw-space-y-reverse: 0;
  margin-top: calc(0.5rem * calc(1 - var(--tw-space-y-reverse)));
  margin-bottom: calc(0.5rem * var(--tw-space-y-reverse));
}

:global(.alert-dialog-row) {
  display: flex;
  flex-direction: column-reverse;
  gap: 0.5rem;
}

:global(.alert-dialog-alert-dialog-title) {
  font-size: 1.125rem;
  line-height: 1.75rem;
  font-weight: 600;
}

:global(.alert-dialog-alert-dialog-description) {
  font-size: 0.875rem;
  line-height: 1.25rem;
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:global(.alert-dialog-alert-dialog-cancel) {
  margin-top: 0.5rem;
}

@media (min-width: 640px) {
  :where(.alert-dialog-alert-dialog-content):is(.alert-dialog-alert-dialog-content) {
    border-radius: 1.5rem;
  }
}

@media (min-width: 640px) {
  :global(.alert-dialog-row) {
    flex-direction: row;
    justify-content: flex-end;
  }
}

@media (min-width: 640px) {
  :global(.alert-dialog-alert-dialog-cancel) {
    margin-top: 0px;
  }
}
</style>
