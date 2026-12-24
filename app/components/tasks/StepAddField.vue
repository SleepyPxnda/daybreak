<script setup lang="ts">
import type { ComponentPublicInstance } from 'vue'
import { Plus } from '@lucide/vue'

const props = defineProps<{ taskId: number, focusOnMount?: boolean }>()

const field = useTemplateRef<ComponentPublicInstance>('field')
const draft = ref('')
const saving = ref(false)

async function add() {
  (field.value?.$el as HTMLInputElement | undefined)?.focus()
  const text = draft.value.trim()
  if (!text || saving.value) return
  saving.value = true
  const created = await runAction(() => api(`/api/tasks/${props.taskId}/steps`, { method: 'POST', body: { text } }), STEP_KEYS)
  saving.value = false
  if (created && draft.value.trim() === text) draft.value = ''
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
