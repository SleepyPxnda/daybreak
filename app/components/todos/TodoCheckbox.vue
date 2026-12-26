<script setup lang="ts">
import { toast } from 'vue-sonner'
import type { TodoRow } from '~/composables/useTodos'
import TodoDonePopover from './TodoDonePopover.vue'

defineOptions({ inheritAttrs: false })

const props = defineProps<{ todo: Pick<TodoRow, 'id' | 'kind' | 'taskId' | 'comment'> }>()

const popoverOpen = ref(false)
const withComment = computed(() => props.todo.kind === 'reminder' && props.todo.taskId !== null)

async function patch(body: { done: boolean, comment?: string | null }) {
  return runAction(() => api(`/api/todos/${props.todo.id}`, { method: 'PATCH', body }), TODO_KEYS)
}

async function tick() {
  if (withComment.value) {
    popoverOpen.value = true
    return
  }
  const id = props.todo.id
  if (!await patch({ done: true })) return
  toast.success('Erledigt', {
    action: { label: 'Rückgängig', onClick: () => runAction(() => api(`/api/todos/${id}`, { method: 'PATCH', body: { done: false } }), TODO_KEYS) },
  })
}

async function save(comment: string | null) {
  popoverOpen.value = false
  await patch({ done: true, comment })
}

async function discard() {
  popoverOpen.value = false
  await patch({ done: true })
}
</script>

<template>
  <TodoDonePopover v-model:open="popoverOpen" :initial-comment="todo.comment" @save="save" @discard="discard">
    <Checkbox v-bind="$attrs" :model-value="false" aria-label="Erledigt" title="Erledigt" @update:model-value="tick" />
  </TodoDonePopover>
</template>
