<script lang="ts">
import { mergeProps, createVNode, defineComponent, shallowRef } from "vue";
import { resolveElement } from "@/composables/component";
import * as DialogPrimitive from "@/components/ui/primitives/dialog";
import { X } from "lucide-vue-next";
import { cn } from "@/lib/utils";
const Dialog = DialogPrimitive.Root;
const DialogTrigger = DialogPrimitive.Trigger;
const DialogPortal = DialogPrimitive.Portal;
const DialogClose = DialogPrimitive.Close;
const DialogOverlay = defineComponent(
  (componentProps: any, { attrs: componentAttrs, slots: componentSlots, expose }) => {
    expose({
      get element() {
        return resolveElement(forwardedElement.value);
      }
    });
    const forwardedElement = shallowRef();
    return () => {
      return createVNode(
        DialogPrimitive.Overlay,
        mergeProps(
          {
            ref: forwardedElement,
            class: cn(
              "ui-dialog-overlay data-[state=open]:animate-in data-[state=closed]:animate-out dialog-dialog-overlay",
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
    name: "DialogOverlay",
    inheritAttrs: false,
    props: ["className"]
  }
);

type DialogContentProps = InstanceType<typeof DialogPrimitive.Content>["$props"] & {
  className?: string;
  hideClose?: boolean;
};
const DialogContent = defineComponent(
  (
    componentProps: DialogContentProps,
    { attrs: componentAttrs, slots: componentSlots, expose }
  ) => {
    expose({
      get element() {
        return resolveElement(forwardedElement.value);
      }
    });
    const forwardedElement = shallowRef();
    return () => {
      return createVNode(DialogPortal, null, {
        default: () => [
          createVNode(DialogOverlay, null, null),
          createVNode(
            DialogPrimitive.Content,
            mergeProps(
              {
                ref: forwardedElement,
                class: cn(
                  "ui-dialog-content dialog-dialog-content",
                  componentProps.className
                ),
                onOpenAutoFocus: componentProps.onOpenAutoFocus
              },
              componentAttrs
            ),
            {
              default: () => [
                componentSlots.default?.(),
                !componentProps.hideClose
                  ? createVNode(
                      DialogPrimitive.Close,
                      {
                        class:
                          "dialog-dialog-content-2"
                      },
                      {
                        default: () => [
                          createVNode(
                            X,
                            {
                              class: "dialog-x"
                            },
                            null
                          )
                        ]
                      }
                    )
                  : null
              ]
            }
          )
        ]
      });
    };
  },
  {
    name: "DialogContent",
    inheritAttrs: false,
    props: ["className", "onOpenAutoFocus", "hideClose"]
  }
);

const DialogHeader = defineComponent(
  (componentProps: any, { attrs: componentAttrs, slots: componentSlots }) => {
    return () => {
      return createVNode(
        "div",
        mergeProps(
          {
            class: cn("dialog-stack", componentProps.className)
          },
          componentAttrs
        ),
        [componentSlots.default?.()]
      );
    };
  },
  {
    name: "DialogHeader",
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

const DialogFooter = defineComponent(
  (componentProps: any, { attrs: componentAttrs, slots: componentSlots }) => {
    return () => {
      return createVNode(
        "div",
        mergeProps(
          {
            class: cn(
              "dialog-row",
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
    name: "DialogFooter",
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

const DialogTitle = defineComponent(
  (componentProps: any, { attrs: componentAttrs, slots: componentSlots, expose }) => {
    expose({
      get element() {
        return resolveElement(forwardedElement.value);
      }
    });
    const forwardedElement = shallowRef();
    return () => {
      return createVNode(
        DialogPrimitive.Title,
        mergeProps(
          {
            ref: forwardedElement,
            class: cn("dialog-dialog-title", componentProps.className)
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
    name: "DialogTitle",
    inheritAttrs: false,
    props: ["className"]
  }
);

const DialogDescription = defineComponent(
  (componentProps: any, { attrs: componentAttrs, slots: componentSlots, expose }) => {
    expose({
      get element() {
        return resolveElement(forwardedElement.value);
      }
    });
    const forwardedElement = shallowRef();
    return () => {
      return createVNode(
        DialogPrimitive.Description,
        mergeProps(
          {
            ref: forwardedElement,
            class: cn("dialog-dialog-description", componentProps.className)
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
    name: "DialogDescription",
    inheritAttrs: false,
    props: ["className"]
  }
);

export {
  Dialog,
  DialogTrigger,
  DialogPortal,
  DialogClose,
  DialogOverlay,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription
};
export default DialogContent;
</script>

<style scoped>
:global(.dialog-dialog-overlay) {
  position: fixed;
  inset: 0px;
  z-index: 50;
  background-color: rgb(15 23 42 / 0.7);
  --tw-backdrop-blur: blur(4px);
  -webkit-backdrop-filter: var(--tw-backdrop-blur) var(--tw-backdrop-brightness) var(--tw-backdrop-contrast) var(--tw-backdrop-grayscale) var(--tw-backdrop-hue-rotate) var(--tw-backdrop-invert) var(--tw-backdrop-opacity) var(--tw-backdrop-saturate) var(--tw-backdrop-sepia);
  backdrop-filter: var(--tw-backdrop-blur) var(--tw-backdrop-brightness) var(--tw-backdrop-contrast) var(--tw-backdrop-grayscale) var(--tw-backdrop-hue-rotate) var(--tw-backdrop-invert) var(--tw-backdrop-opacity) var(--tw-backdrop-saturate) var(--tw-backdrop-sepia);
}

:where(.dialog-dialog-content):is(.dialog-dialog-content) {
  position: fixed;
  left: 50%;
  top: 50%;
  z-index: 50;
  display: grid;
  width: 100%;
  max-width: 32rem;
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

:where(.dialog-dialog-content):is(.dialog-dialog-content):focus-visible {
  outline: 2px solid transparent;
  outline-offset: 2px;
}

:where(.dialog-dialog-content-2):is(.dialog-dialog-content-2) {
  position: absolute;
  right: 1rem;
  top: 1rem;
  border-radius: 9999px;
  padding: 0.5rem;
  opacity: 0.7;
  transition-property: opacity;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;
}

:where(.dialog-dialog-content-2):is(.dialog-dialog-content-2):hover {
  opacity: 1;
}

:where(.dialog-dialog-content-2):is(.dialog-dialog-content-2):focus-visible {
  outline: 2px solid transparent;
  outline-offset: 2px;
  --tw-ring-offset-shadow: var(--tw-ring-inset) 0 0 0 var(--tw-ring-offset-width) var(--tw-ring-offset-color);
  --tw-ring-shadow: var(--tw-ring-inset) 0 0 0 calc(2px + var(--tw-ring-offset-width)) var(--tw-ring-color);
  box-shadow: var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow, 0 0 #0000);
  --tw-ring-color: hsl(var(--ring));
}

:where(.dialog-x):is(.dialog-x) {
  height: 1rem;
  width: 1rem;
}

:global(.dialog-stack) {
  display: flex;
  flex-direction: column;
  text-align: left;
}

:global(.dialog-stack > :not([hidden]) ~ :not([hidden])) {
  --tw-space-y-reverse: 0;
  margin-top: calc(0.5rem * calc(1 - var(--tw-space-y-reverse)));
  margin-bottom: calc(0.5rem * var(--tw-space-y-reverse));
}

:global(.dialog-row) {
  display: flex;
  flex-direction: column-reverse;
  gap: 0.5rem;
}

:global(.dialog-dialog-title) {
  font-size: 1.125rem;
  line-height: 1.75rem;
  font-weight: 600;
  color: hsl(var(--foreground));
}

:global(.dialog-dialog-description) {
  font-size: 0.875rem;
  line-height: 1.25rem;
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

@media (min-width: 640px) {
  :where(.dialog-dialog-content):is(.dialog-dialog-content) {
    border-radius: 1.5rem;
  }
}

@media (min-width: 640px) {
  :global(.dialog-row) {
    flex-direction: row;
    justify-content: flex-end;
  }
}
</style>
