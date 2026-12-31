<script setup lang="ts">
import { toast } from 'vue-sonner'
import type { TodoRow } from '~/composables/useTodos'
import TodoDonePopover from './TodoDonePopover.vue'

defineOptions({ inheritAttrs: false })

const props = defineProps<{ todo: Pick<TodoRow, 'id' | 'kind' | 'taskId' | 'comment'> }>()

const popoverOpen = ref(false)
const withComment = computed(() => props.todo.kind === 'reminder' && props.todo.taskId !== null)

async function complete(body: { comment?: string | null } = {}) {
  const { id, comment: previousComment } = props.todo
  const saved = await runAction(() => api(`/api/todos/${id}`, { method: 'PATCH', body: { done: true, ...body } }), TODO_KEYS)
  if (!saved) return
  toast.success('Erledigt', {
    action: {
      label: 'Rückgängig',
      onClick: () => runAction(() => api(`/api/todos/${id}`, { method: 'PATCH', body: { done: false, comment: previousComment } }), TODO_KEYS),
    },
  })
}

async function tick() {
  if (withComment.value) {
    popoverOpen.value = true
    return
  }
  await complete()
}

async function save(comment: string | null) {
  popoverOpen.value = false
  await complete({ comment })
}

async function discard() {
  popoverOpen.value = false
  await complete()
}
</script>

<template>
  <TodoDonePopover v-model:open="popoverOpen" :initial-comment="todo.comment" @save="save" @discard="discard">
    <Checkbox v-bind="$attrs" :model-value="false" aria-label="Erledigt" title="Erledigt" @update:model-value="tick" />
  </TodoDonePopover>
</template>
