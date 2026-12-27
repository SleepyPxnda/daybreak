<script setup lang="ts">
import { format } from 'date-fns'
import { de } from 'date-fns/locale'
import { CircleCheck, CirclePlus, FileText } from '@lucide/vue'
import type { TaskTimelineDay, TaskTimelineItem } from '#shared/utils/taskLog'
import { ENTRY_TEXT_MAX_LENGTH, ENTRY_TOO_LONG_MESSAGE, entryCategoryLabel } from '#shared/utils/entries'
import type { EditableEntry } from '~/composables/useEntries'
import EntryCategoryIcon from '~/components/entries/EntryCategoryIcon.vue'
import EntryDialog from '~/components/entries/EntryDialog.vue'
import EntryMenu from '~/components/entries/EntryMenu.vue'

type EntryItem = Extract<TaskTimelineItem, { kind: 'entry' }>

const props = defineProps<{ taskId: number, days: TaskTimelineDay[] }>()

const newText = ref('')
const formRef = ref<HTMLFormElement>()

async function add() {
  const text = newText.value.trim()
  if (!text) return
  const ok = await runAction(async () => {
    if (text.length > ENTRY_TEXT_MAX_LENGTH) throw new Error(ENTRY_TOO_LONG_MESSAGE)
    return api('/api/entries', { method: 'POST', body: { text, taskId: props.taskId } })
  }, ENTRY_KEYS)
  if (ok) newText.value = ''
  formRef.value?.querySelector('input')?.focus()
}

const dialog = ref(false)
const edited = ref<EditableEntry | null>(null)
watch(() => props.taskId, () => {
  dialog.value = false
})

function edit(item: EntryItem) {
  edited.value = { id: item.id, text: item.text, category: item.category, taskId: props.taskId }
  dialog.value = true
}

function dayHeader(date: string): string {
  const weekdayDate = format(toDate(date), 'EEEE, d. MMMM', { locale: de })
  const base = date === today() ? `Heute, ${weekdayDate}` : weekdayDate
  const year = toDate(date).getFullYear()
  return year === toDate(today()).getFullYear() ? base : `${base} ${year}`
}

const rowTime = (item: TaskTimelineItem) => format(new Date(item.time), 'HH:mm')

const ROW_ICONS: Record<Exclude<TaskTimelineItem['kind'], 'entry'>, typeof CircleCheck> = {
  todoDone: CircleCheck,
  note: FileText,
  taskCreated: CirclePlus,
  taskClosed: CircleCheck,
}

function rowIconClass(item: TaskTimelineItem): string {
  if (item.kind === 'todoDone') return 'text-positive'
  if (item.kind === 'note') return 'text-primary'
  return 'text-muted-foreground'
}

function rowText(item: TaskTimelineItem): string {
  switch (item.kind) {
    case 'entry': return item.text
    case 'todoDone': return `Todo erledigt: ${item.text}`
    case 'taskCreated': return 'Aufgabe angelegt'
    case 'taskClosed': return 'Aufgabe abgeschlossen'
    case 'note': return ''
  }
}

const isMuted = (item: TaskTimelineItem) => item.kind === 'taskCreated' || item.kind === 'taskClosed'
</script>

<template>
  <Card class="gap-0 py-0">
    <CardHeader>
      <CardTitle>Verlauf</CardTitle>
    </CardHeader>
    <form ref="formRef" class="border-b px-4 py-2" @submit.prevent="add">
      <Input
        v-model="newText"
        placeholder="Was ist passiert?"
        aria-label="Was ist passiert?"
        class="h-8"
      />
      <p class="mt-1.5 text-xs text-muted-foreground">
        Enter speichert · Uhrzeit ist jetzt
      </p>
    </form>
    <p v-if="!days.length" class="px-4 py-3 text-sm text-muted-foreground">
      Noch kein Verlauf.
    </p>
    <div v-for="day in days" :key="day.date" class="border-b last:border-b-0">
      <div class="flex items-baseline justify-between gap-4 px-4 py-2 text-sm font-medium">
        <span>{{ dayHeader(day.date) }}</span>
        <span v-if="day.bookedMin" class="font-mono text-[13px] font-normal text-muted-foreground">{{ formatDuration(day.bookedMin) }} h gebucht</span>
      </div>
      <div
        v-for="item in day.items"
        :key="`${item.kind}-${'id' in item ? item.id : item.time}`"
        class="flex min-h-10 items-start gap-2.5 border-t px-4 py-2 text-sm"
      >
        <span class="w-10 shrink-0 pt-0.5 font-mono text-[13px] text-muted-foreground">{{ rowTime(item) }}</span>
        <EntryCategoryIcon v-if="item.kind === 'entry'" :category="item.category" class="mt-0.5" />
        <component :is="ROW_ICONS[item.kind]" v-else class="mt-0.5 size-4 shrink-0" :class="rowIconClass(item)" />
        <div class="min-w-0 flex-1">
          <span v-if="item.kind === 'entry'" class="wrap-anywhere">
            <span v-if="item.category" class="mr-1.5 text-xs font-medium" :class="categoryLook(item.category).text">{{ entryCategoryLabel(item.category) }}</span>{{ item.text }}
          </span>
          <span v-else-if="item.kind === 'note'" class="wrap-anywhere">
            Notiz: <NuxtLink :to="`/notes?id=${item.noteId}`" class="text-foreground underline decoration-line-strong underline-offset-3 hover:decoration-foreground">{{ item.title }}</NuxtLink>
          </span>
          <span v-else class="wrap-anywhere" :class="{ 'text-muted-foreground': isMuted(item) }">{{ rowText(item) }}</span>
          <p v-if="item.kind === 'todoDone' && item.comment" class="mt-0.5 text-xs text-muted-foreground wrap-anywhere">
            {{ item.comment }}
          </p>
        </div>
        <EntryMenu v-if="item.kind === 'entry'" @edit="edit(item)" @remove="removeEntry(item.id)" />
      </div>
    </div>
    <EntryDialog v-model:open="dialog" :entry="edited" />
  </Card>
</template>
