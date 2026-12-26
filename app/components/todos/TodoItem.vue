<script setup lang="ts">
import { GripVertical, ListPlus } from '@lucide/vue'
import { isDue } from '#shared/utils/todos'
import type { TodoRow } from '~/composables/useTodos'
import TodoCheckbox from './TodoCheckbox.vue'

const props = defineProps<{ todo: TodoRow, draggableOnTimeline?: boolean, assignable?: boolean }>()
const emit = defineEmits<{ edit: [todo: TodoRow] }>()

const todayDate = useToday()
const due = computed(() => isDue(props.todo, todayDate.value))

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
      <div v-if="todo.dueDate" class="mt-0.5 text-xs" :class="due ? 'font-medium text-warning' : 'text-muted-foreground'">
        {{ cutoffDateText(todo, todayDate) }}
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
