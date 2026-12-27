<script setup lang="ts">
import type { ComponentPublicInstance } from 'vue'
import { toast } from 'vue-sonner'
import { ENTRY_TEXT_MAX_LENGTH, ENTRY_TOO_LONG_MESSAGE } from '#shared/utils/entries'
import { TODO_TEXT_MAX_LENGTH } from '#shared/utils/todos'
import type { EditableEntry } from '~/composables/useEntries'
import EntryCategoryToggle from './EntryCategoryToggle.vue'
import EntryDialog from './EntryDialog.vue'
import EntryLine from './EntryLine.vue'
import EntryMenu from './EntryMenu.vue'
import EntryTaskSelect from './EntryTaskSelect.vue'

const props = defineProps<{ date: string }>()

const todayDate = useToday()
const isToday = computed(() => props.date === todayDate.value)
const { data: entries } = useEntries(toRef(props, 'date'))
const addedToTaskIds = useAddedTodoTaskIds()

const field = useTemplateRef<ComponentPublicInstance>('field')
const draft = ref('')
const choice = ref<string | null>(null)
const taskId = ref<number | null>(null)
const saving = ref(false)

async function add() {
  (field.value?.$el as HTMLInputElement | undefined)?.focus()
  const submitted = draft.value
  const text = submitted.trim()
  if (!text || saving.value) return
  const asTodo = choice.value === 'todo'
  if (text.length > (asTodo ? TODO_TEXT_MAX_LENGTH : ENTRY_TEXT_MAX_LENGTH)) {
    toast.error(asTodo ? `Ein Todo darf höchstens ${TODO_TEXT_MAX_LENGTH} Zeichen haben` : ENTRY_TOO_LONG_MESSAGE)
    return
  }
  const category = choice.value
  const selectedTaskId = taskId.value
  saving.value = true
  await runAction(async () => {
    try {
      if (asTodo) {
        await api('/api/todos', { method: 'POST', body: todoBodyFromInput({ type: 'todo', todoKind: 'reminder', horizon: 'near', text }, selectedTaskId) })
        if (selectedTaskId !== null) addedToTaskIds.value = [...new Set([...addedToTaskIds.value, selectedTaskId])]
        toast.success('Todo gespeichert')
      }
      else {
        await api('/api/entries', { method: 'POST', body: { text, category, taskId: selectedTaskId } })
      }
      if (draft.value.startsWith(submitted)) draft.value = draft.value.slice(submitted.length)
      choice.value = null
    }
    finally {
      saving.value = false
    }
  }, asTodo ? TODO_KEYS : ENTRY_KEYS)
}

const dialog = ref(false)
const edited = ref<EditableEntry | null>(null)
function edit(entry: EditableEntry) {
  edited.value = entry
  dialog.value = true
}
</script>

<template>
  <Card class="gap-0 py-0">
    <CardHeader>
      <CardTitle class="flex items-center justify-between gap-2">
        Einträge
        <span v-if="isToday && entries.length" class="text-xs font-normal text-muted-foreground">{{ entries.length }} heute</span>
      </CardTitle>
    </CardHeader>
    <form v-if="isToday" class="flex flex-wrap items-center gap-2 px-4 py-2.5" @submit.prevent="add">
      <Input
        ref="field"
        v-model="draft"
        placeholder="Was willst du festhalten?"
        aria-label="Was willst du festhalten?"
        class="h-9 min-w-0 flex-[1_1_20rem] rounded-md"
      />
      <EntryCategoryToggle v-model="choice" with-todo />
      <EntryTaskSelect v-model="taskId" class="max-w-full min-w-40 flex-1" />
      <Button type="submit" class="h-9 shrink-0">
        Speichern
      </Button>
    </form>
    <div :class="{ 'border-t': isToday }">
      <p v-if="!entries.length" class="px-4 py-2.5 text-sm text-muted-foreground">
        Noch keine Einträge.
      </p>
      <EntryLine v-for="entry in entries" :key="entry.id" :entry="entry" class="py-2 pr-2 pl-4 not-first:border-t">
        <EntryMenu @edit="edit(entry)" @remove="removeEntry(entry.id)" />
      </EntryLine>
    </div>
    <EntryDialog v-model:open="dialog" :entry="edited" />
  </Card>
</template>
