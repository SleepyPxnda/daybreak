<script setup lang="ts">
import { GripVertical, ListPlus } from '@lucide/vue'
import { isDue } from '#shared/utils/todos'
import type { TodoRow } from '~/composables/useTodos'
import TodoCheckbox from './TodoCheckbox.vue'

const props = defineProps<{ todo: TodoRow, draggableOnTimeline?: boolean, assignable?: boolean }>()
const emit = defineEmits<{ edit: [todo: TodoRow] }>()

const todayDate = useToday()
const due = computed(() => isDue(props.todo, todayDate.value))
const accountName = computed(() => (props.todo.taskId === null ? props.todo.accountName : null))

function dragStart(e: DragEvent) {
  if (!e.dataTransfer) return
  e.dataTransfer.setData(DRAG_REMINDER, String(props.todo.id))
  e.dataTransfer.effectAllowed = 'copy'
}
</script>

<template>
  <div
    class="group flex min-h-10 items-start gap-2.5 border-t py-2 pr-3 text-sm"
    :class="[draggableOnTimeline ? 'pl-2' : 'pl-4', due ? 'bg-warning-subtle' : 'hover:bg-raised']"
    :draggable="draggableOnTimeline"
    :title="draggableOnTimeline ? 'Auf die Timeline ziehen → 30 min geplant' : undefined"
    @dragstart="dragStart"
  >
    <GripVertical v-if="draggableOnTimeline" class="mt-0.5 size-4 shrink-0 cursor-grab text-line-strong group-hover:text-muted-foreground" />
    <TodoCheckbox :todo="todo" class="mt-[3px]" />
    <button type="button" class="min-w-0 flex-1 text-left" @click="emit('edit', todo)">
      <div class="wrap-anywhere">
        {{ todo.text }}
        <span v-if="todo.horizon === 'long'" class="ml-1.5 text-xs text-muted-foreground">langfristig</span>
      </div>
      <div v-if="todo.dueDate || accountName" class="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted-foreground">
        <span v-if="todo.dueDate" :class="{ 'font-medium text-warning': due }">{{ cutoffDateText(todo, todayDate) }}</span>
        <span v-if="accountName" class="inline-flex max-w-full min-w-0 items-center gap-1.5" :title="accountName">
          <span class="size-2 shrink-0 rounded-full" :class="accountColorClasses(todo.accountColor).dot" />
          <span class="truncate">{{ accountName }}</span>
        </span>
      </div>
    </button>
    <Button
      v-if="assignable"
      variant="ghost"
      size="icon-sm"
      class="-my-1 shrink-0 text-muted-foreground"
      aria-label="Aufgabe zuweisen"
      title="Aufgabe zuweisen"
      @click="emit('edit', todo)"
    >
      <ListPlus />
    </Button>
  </div>
</template>
