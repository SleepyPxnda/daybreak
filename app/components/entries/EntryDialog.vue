<script setup lang="ts">
import { ENTRY_TEXT_MAX_LENGTH } from '#shared/utils/entries'
import type { EntryCategory } from '#shared/utils/entries'
import type { EditableEntry } from '~/composables/useEntries'
import EntryCategoryToggle from './EntryCategoryToggle.vue'
import EntryTaskSelect from './EntryTaskSelect.vue'

const props = defineProps<{ entry: EditableEntry | null }>()
const open = defineModel<boolean>('open', { default: false })

const text = ref('')
const category = ref<string | null>(null)
const taskId = ref<number | null>(null)

watch(open, (nowOpen) => {
  if (!nowOpen || !props.entry) return
  text.value = props.entry.text
  category.value = props.entry.category
  taskId.value = props.entry.taskId
})

async function save() {
  if (!props.entry || !text.value.trim()) return
  const ok = await runAction(() => api(`/api/entries/${props.entry!.id}`, {
    method: 'PATCH',
    body: { text: text.value, category: category.value as EntryCategory | null, taskId: taskId.value },
  }), ENTRY_KEYS)
  if (ok) open.value = false
}
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent class="sm:max-w-md">
      <DialogHeader>
        <DialogTitle>Eintrag bearbeiten</DialogTitle>
        <DialogDescription class="sr-only">
          Text, Kategorie und Aufgabe des Eintrags
        </DialogDescription>
      </DialogHeader>
      <form class="grid grid-cols-1 gap-4" @submit.prevent="save">
        <div class="grid gap-1.5">
          <Label for="entry-text" class="text-xs font-normal text-muted-foreground">Text</Label>
          <Input id="entry-text" v-model="text" :maxlength="ENTRY_TEXT_MAX_LENGTH" class="h-9 rounded-md" />
        </div>
        <div class="grid justify-items-start gap-1.5">
          <Label class="text-xs font-normal text-muted-foreground">Kategorie (optional)</Label>
          <EntryCategoryToggle v-model="category" />
        </div>
        <div class="grid grid-cols-1 gap-1.5">
          <Label class="text-xs font-normal text-muted-foreground">Aufgabe (optional)</Label>
          <EntryTaskSelect v-model="taskId" class="w-full min-w-0" />
        </div>
        <DialogFooter>
          <Button type="button" variant="ghost" @click="open = false">
            Abbrechen
          </Button>
          <Button type="submit" :disabled="!text.trim()">
            Speichern
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>
</template>
