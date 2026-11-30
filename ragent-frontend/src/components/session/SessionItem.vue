<script setup lang="ts">
import { Trash2 } from 'lucide-vue-next'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { formatTimestamp, truncate } from '@/utils/helpers'
import type { Session } from '@/types'
interface SessionItemProps {
  session: Session
  active: boolean
  onSelect: () => void
  onDelete: () => void
}
const componentProps = defineProps<SessionItemProps>()
</script>

<template>
  <div
    :class="
      cn(
        'group flex cursor-pointer items-center justify-between rounded-2xl border border-transparent px-3 py-2 transition',
        componentProps.active ? 'border-border bg-background/80' : 'hover:bg-muted/50'
      )
    "
    @click="componentProps.onSelect"
    role="button"
    :tabindex="0"
    @keydown="
      (event) => {
        if (event.key === 'Enter') componentProps.onSelect()
      }
    "
  >
    <div class="min-w-0">
      <p class="truncate text-sm font-medium">
        {{ truncate(componentProps.session.title || '新对话', 36) }}
      </p>
      <p class="text-xs text-muted-foreground">
        {{ formatTimestamp(componentProps.session.lastTime) }}
      </p>
    </div>
    <AlertDialog
      ><AlertDialogTrigger :asChild="true"
        ><Button
          variant="ghost"
          size="icon"
          className="opacity-0 transition group-hover:opacity-100"
          @click="(event) => event.stopPropagation()"
          aria-label="删除会话"
          ><Trash2 class="h-4 w-4" /></Button></AlertDialogTrigger
      ><AlertDialogContent
        ><AlertDialogHeader
          ><AlertDialogTitle>删除该会话？</AlertDialogTitle
          ><AlertDialogDescription
            >会话与消息将被永久删除，无法恢复。</AlertDialogDescription
          ></AlertDialogHeader
        ><AlertDialogFooter
          ><AlertDialogCancel>取消</AlertDialogCancel
          ><AlertDialogAction
            @click="
              (event: MouseEvent) => {
                event.stopPropagation()
                componentProps.onDelete()
              }
            "
            >删除</AlertDialogAction
          ></AlertDialogFooter
        ></AlertDialogContent
      ></AlertDialog
    >
  </div>
</template>
