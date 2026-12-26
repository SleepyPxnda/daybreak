<script setup lang="ts">
import type { ComponentPublicInstance } from 'vue'
import { Plus } from '@lucide/vue'

const props = defineProps<{ taskId: number, focusOnMount?: boolean }>()

const field = useTemplateRef<ComponentPublicInstance>('field')
const draft = ref('')
const saving = ref(false)

async function add() {
  (field.value?.$el as HTMLInputElement | undefined)?.focus()
  const submitted = draft.value
  const text = submitted.trim()
  if (!text || saving.value) return
  saving.value = true
  await runAction(async () => {
    try {
      await api(`/api/tasks/${props.taskId}/steps`, { method: 'POST', body: { text } })
      if (draft.value.startsWith(submitted)) draft.value = draft.value.slice(submitted.length)
    }
    finally {
      saving.value = false
    }
  }, STEP_KEYS)
}
</script>

<template>
  <form class="flex items-center gap-2" @submit.prevent="add">
    <Input
      ref="field"
      v-model="draft"
      :autofocus="focusOnMount"
      maxlength="200"
      placeholder="Neuer Schritt …"
      aria-label="Neuer Schritt"
      class="h-8 flex-1"
    />
    <Button type="submit" variant="outline" size="sm" class="h-8 shrink-0">
      <Plus /> Hinzufügen
    </Button>
  </form>
</template>
