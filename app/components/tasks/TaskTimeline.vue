<script setup lang="ts">
import { format } from 'date-fns'
import { de } from 'date-fns/locale'
import { CircleCheck, CirclePlus, FileText, MessageSquare, MoreHorizontal, Pencil, Trash2 } from '@lucide/vue'
import { toast } from 'vue-sonner'
import type { TaskTimelineDay, TaskTimelineItem } from '#shared/utils/taskLog'
import { TASK_LOG_TEXT_MAX_LENGTH } from '#shared/utils/taskLog'

type LogEntryItem = Extract<TaskTimelineItem, { kind: 'logEntry' }>

const props = defineProps<{ taskId: number, days: TaskTimelineDay[] }>()

const newText = ref('')
const formRef = ref<HTMLFormElement>()
const listRef = ref<HTMLElement>()

const TOO_LONG_MESSAGE = `Ein Verlaufseintrag darf höchstens ${TASK_LOG_TEXT_MAX_LENGTH} Zeichen haben`

async function add() {
  const text = newText.value.trim()
  if (!text) return
  const ok = await runAction(async () => {
    if (text.length > TASK_LOG_TEXT_MAX_LENGTH) throw new Error(TOO_LONG_MESSAGE)
    return api(`/api/tasks/${props.taskId}/log-entries`, { method: 'POST', body: { text } })
  }, LOG_KEYS)
  if (ok) newText.value = ''
  formRef.value?.querySelector('input')?.focus()
}

const editing = ref<{ id: number, text: string } | null>(null)
const rejectedId = ref<number | null>(null)
watch(() => props.taskId, () => {
  editing.value = null
  rejectedId.value = null
})

async function startEdit(item: LogEntryItem) {
  editing.value = { id: item.id, text: item.text }
  await nextTick()
  listRef.value?.querySelector<HTMLInputElement>('input[aria-label="Verlaufseintrag"]')?.focus()
}

function keepFocusWhileEditing(event: Event) {
  if (editing.value) event.preventDefault()
}

function cancelEdit() {
  editing.value = null
  rejectedId.value = null
}

async function saveEdit(item: LogEntryItem) {
  if (editing.value?.id !== item.id) return
  const text = editing.value.text.trim()
  const saved = await runAction(async () => {
    if (!text) throw new Error('Ein Verlaufseintrag braucht einen Text')
    if (text.length > TASK_LOG_TEXT_MAX_LENGTH) throw new Error(TOO_LONG_MESSAGE)
    return api(`/api/log-entries/${item.id}`, { method: 'PATCH', body: { text } })
  }, LOG_KEYS)
  if (saved === undefined) {
    rejectedId.value = item.id
    if (editing.value?.id === item.id) editing.value.text = item.text
    return
  }
  rejectedId.value = null
  editing.value = null
}

async function remove(item: LogEntryItem) {
  const ok = await runAction(() => api(`/api/log-entries/${item.id}`, { method: 'DELETE' }), LOG_KEYS)
  if (!ok) return
  toast.success('Verlaufseintrag gelöscht', {
    action: {
      label: 'Rückgängig',
      onClick: () => runAction(() => api(`/api/tasks/${props.taskId}/log-entries`, {
        method: 'POST',
        body: { text: item.text, createdAt: item.time },
      }), LOG_KEYS),
    },
  })
}

function dayHeader(date: string): string {
  const weekdayDate = format(toDate(date), 'EEEE, d. MMMM', { locale: de })
  const base = date === today() ? `Heute, ${weekdayDate}` : weekdayDate
  const year = toDate(date).getFullYear()
  return year === toDate(today()).getFullYear() ? base : `${base} ${year}`
}

const rowTime = (item: TaskTimelineItem) => format(new Date(item.time), 'HH:mm')

const ROW_ICONS: Record<TaskTimelineItem['kind'], typeof MessageSquare> = {
  logEntry: MessageSquare,
  stepDone: CircleCheck,
  note: FileText,
  taskCreated: CirclePlus,
  taskClosed: CircleCheck,
}

function rowIconClass(item: TaskTimelineItem): string {
  if (item.kind === 'stepDone') return 'text-positive'
  if (item.kind === 'logEntry' || item.kind === 'note') return 'text-primary'
  return 'text-muted-foreground'
}

function rowText(item: TaskTimelineItem): string {
  switch (item.kind) {
    case 'logEntry': return item.text
    case 'stepDone': return `Schritt erledigt: ${item.text}`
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
    <div ref="listRef">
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
        <component :is="ROW_ICONS[item.kind]" class="mt-0.5 size-4 shrink-0" :class="rowIconClass(item)" />
        <div class="min-w-0 flex-1">
          <Input
            v-if="item.kind === 'logEntry' && editing?.id === item.id"
            v-model="editing.text"
            aria-label="Verlaufseintrag"
            :aria-invalid="rejectedId === item.id || undefined"
            class="h-7"
            @keydown.enter.prevent="saveEdit(item)"
            @keydown.esc="cancelEdit"
          />
          <button
            v-else-if="item.kind === 'logEntry'"
            type="button"
            class="block w-full text-left wrap-anywhere"
            @click="startEdit(item)"
          >
            {{ item.text }}
          </button>
          <span v-else-if="item.kind === 'note'" class="wrap-anywhere">
            Notiz: <NuxtLink :to="`/notes?id=${item.noteId}`" class="text-foreground underline decoration-line-strong underline-offset-3 hover:decoration-foreground">{{ item.title }}</NuxtLink>
          </span>
          <span v-else class="wrap-anywhere" :class="{ 'text-muted-foreground': isMuted(item) }">{{ rowText(item) }}</span>
          <p v-if="item.kind === 'stepDone' && item.comment" class="mt-0.5 text-xs text-muted-foreground wrap-anywhere">
            {{ item.comment }}
          </p>
        </div>
        <DropdownMenu v-if="item.kind === 'logEntry'">
          <DropdownMenuTrigger as-child>
            <Button size="icon-sm" variant="ghost" class="-my-1 shrink-0" aria-label="Mehr">
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" @close-auto-focus="keepFocusWhileEditing">
            <DropdownMenuItem @click="startEdit(item)">
              <Pencil /> Bearbeiten
            </DropdownMenuItem>
            <DropdownMenuItem variant="destructive" @click="remove(item)">
              <Trash2 /> Löschen
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
    </div>
  </Card>
</template>
