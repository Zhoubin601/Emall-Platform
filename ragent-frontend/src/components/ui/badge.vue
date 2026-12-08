<script lang="ts">
import type { NativeAttributes } from "@/composables/component";
import { defineComponent, computed, mergeProps, createVNode } from "vue";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
const badgeVariants = cva(
  "ui-badge badge-base",
  {
    variants: {
      variant: {
        default: "badge-variant-default",
        secondary:
          "badge-variant-secondary",
        destructive:
          "badge-variant-destructive",
        outline: "badge-variant-outline"
      }
    },
    defaultVariants: {
      variant: "default"
    }
  }
);
export interface BadgeProps
  extends NativeAttributes<HTMLDivElement>, VariantProps<typeof badgeVariants> {}
const Badge = defineComponent(
  (componentProps: any, { attrs: componentAttrs, slots: componentSlots }) => {
    const resolvedVariant = computed(() => componentProps.variant ?? "default");
    return () => {
      return createVNode(
        "div",
        mergeProps(
          {
            "data-variant": resolvedVariant.value,
            class: cn(
              badgeVariants({
                variant: resolvedVariant.value
              }),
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
    name: "Badge",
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
      "onTransitionEndCapture",
      "variant"
    ]
  }
);
export { Badge, badgeVariants };
export default Badge;
</script>

<style scoped>
:global(.badge-base) {
  display: inline-flex;
  align-items: center;
  border-radius: 9999px;
  border-width: 1px;
  padding-left: 0.625rem;
  padding-right: 0.625rem;
  padding-top: 0.125rem;
  padding-bottom: 0.125rem;
  font-size: 0.75rem;
  line-height: 1rem;
  font-weight: 600;
  transition-property: color, background-color, border-color, text-decoration-color, fill, stroke;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;
}

:global(.badge-base:focus) {
  outline: 2px solid transparent;
  outline-offset: 2px;
  --tw-ring-offset-shadow: var(--tw-ring-inset) 0 0 0 var(--tw-ring-offset-width) var(--tw-ring-offset-color);
  --tw-ring-shadow: var(--tw-ring-inset) 0 0 0 calc(2px + var(--tw-ring-offset-width)) var(--tw-ring-color);
  box-shadow: var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow, 0 0 #0000);
  --tw-ring-color: hsl(var(--ring));
  --tw-ring-offset-width: 2px;
}

:global(.badge-variant-default) {
  border-color: transparent;
  background-color: hsl(var(--primary));
  color: hsl(var(--primary-foreground));
}

:global(.badge-variant-default:hover) {
  background-color: hsl(var(--primary) / 0.8);
}

:global(.badge-variant-secondary) {
  border-color: transparent;
  background-color: hsl(var(--secondary));
  color: hsl(var(--secondary-foreground));
}

:global(.badge-variant-secondary:hover) {
  background-color: hsl(var(--secondary) / 0.8);
}

:global(.badge-variant-destructive) {
  border-color: transparent;
  background-color: hsl(var(--destructive));
  color: hsl(var(--destructive-foreground));
}

:global(.badge-variant-destructive:hover) {
  background-color: hsl(var(--destructive) / 0.8);
}

:global(.badge-variant-outline) {
  color: hsl(var(--foreground));
}
</style>
