<script setup lang="ts">
import type { ComponentPublicInstance } from 'vue'
import { Plus } from '@lucide/vue'
import { parseQuickInput } from '#shared/utils/quickInput'
import { TODO_TEXT_MAX_LENGTH } from '#shared/utils/todos'

const props = defineProps<{ taskId: number | null, focusOnMount?: boolean }>()

const field = useTemplateRef<ComponentPublicInstance>('field')
const draft = ref('')
const saving = ref(false)

async function add() {
  (field.value?.$el as HTMLInputElement | undefined)?.focus()
  const submitted = draft.value
  if (!submitted.trim() || saving.value) return
  const parsed = parseQuickInput(`t ${submitted}`, { today: today(), tasks: [], accounts: [] })
  if (parsed.type !== 'todo') return
  saving.value = true
  await runAction(async () => {
    try {
      await api('/api/todos', { method: 'POST', body: todoBodyFromInput(parsed, props.taskId) })
      if (draft.value.startsWith(submitted)) draft.value = draft.value.slice(submitted.length)
    }
    finally {
      saving.value = false
    }
  }, TODO_KEYS)
}
</script>

<template>
  <form class="flex flex-wrap items-center gap-2" @submit.prevent="add">
    <Input
      ref="field"
      v-model="draft"
      :autofocus="focusOnMount"
      :maxlength="TODO_TEXT_MAX_LENGTH"
      placeholder="Neues Todo … (bis fr)"
      aria-label="Neues Todo"
      class="h-8 min-w-40 flex-1"
    />
    <slot />
    <Button type="submit" variant="outline" size="sm" class="h-8 shrink-0">
      <Plus /> Hinzufügen
    </Button>
  </form>
</template>
