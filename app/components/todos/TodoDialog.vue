<script setup lang="ts">
import type { TodoHorizon, TodoKind } from '#shared/utils/todos'
import { TODO_KINDS } from '#shared/utils/todos'
import type { TodoRow } from '~/composables/useTodos'

const props = defineProps<{ todo: TodoRow | null }>()
const open = defineModel<boolean>('open', { default: false })

const HORIZON_OPTIONS: { horizon: TodoHorizon, label: string }[] = [
  { horizon: 'near', label: 'Zeitnah' },
  { horizon: 'long', label: 'Langfristig' },
]

const kind = ref<TodoKind>('reminder')
const horizon = ref<TodoHorizon>('near')
const text = ref('')
const person = ref('')
const cutoffDate = ref('')
const assignment = ref('')

watch(open, (nowOpen) => {
  const t = props.todo
  if (!nowOpen || !t) return
  kind.value = t.kind
  horizon.value = t.horizon ?? 'near'
  text.value = t.text
  person.value = t.person ?? ''
  cutoffDate.value = (t.kind === 'waiting_for' ? t.followUpDate : t.dueDate) ?? ''
  assignment.value = assignmentValue(t)
})

async function save() {
  if (!props.todo) return
  const ok = await runAction(() => api(`/api/todos/${props.todo!.id}`, {
    method: 'PATCH',
    body: {
      kind: kind.value,
      horizon: kind.value === 'reminder' ? horizon.value : null,
      text: text.value,
      person: kind.value === 'waiting_for' ? person.value : null,
      followUpDate: kind.value === 'waiting_for' ? cutoffDate.value || null : null,
      dueDate: kind.value === 'reminder' ? cutoffDate.value || null : null,
      ...assignmentFromValue(assignment.value),
    },
  }), TODO_KEYS)
  if (ok) open.value = false
}

async function remove() {
  if (!props.todo) return
  const ok = await runAction(() => api(`/api/todos/${props.todo!.id}`, { method: 'DELETE' }), TODO_KEYS)
  if (ok) open.value = false
}
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent class="sm:max-w-md">
      <DialogHeader>
        <DialogTitle>Eintrag bearbeiten</DialogTitle>
        <DialogDescription class="sr-only">
          Todo oder Warten auf bearbeiten
        </DialogDescription>
      </DialogHeader>
      <form class="grid gap-4" @submit.prevent="save">
        <div class="grid gap-1.5">
          <Label class="text-xs font-normal text-muted-foreground">Art</Label>
          <Select v-model="kind">
            <SelectTrigger class="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent position="popper" align="start">
              <SelectGroup>
                <SelectItem v-for="todoKind in TODO_KINDS" :key="todoKind.kind" :value="todoKind.kind">
                  {{ todoKind.singular }}
                </SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>
        <div v-if="kind === 'waiting_for'" class="grid gap-2">
          <Label for="todo-person" class="text-xs font-normal text-muted-foreground">Auf wen</Label>
          <Input id="todo-person" v-model="person" class="h-9 rounded-md" placeholder="z. B. Tim" />
        </div>
        <div v-if="kind === 'reminder'" class="grid gap-1.5">
          <Label class="text-xs font-normal text-muted-foreground">Horizont</Label>
          <Select v-model="horizon">
            <SelectTrigger class="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent position="popper" align="start">
              <SelectGroup>
                <SelectItem v-for="option in HORIZON_OPTIONS" :key="option.horizon" :value="option.horizon">
                  {{ option.label }}
                </SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>
        <div class="grid gap-1.5">
          <Label for="todo-text" class="text-xs font-normal text-muted-foreground">Text</Label>
          <Textarea id="todo-text" v-model="text" rows="2" required class="rounded-md" />
        </div>
        <div class="grid gap-2">
          <Label for="todo-cutoff-date" class="text-xs font-normal text-muted-foreground">{{ kind === 'waiting_for' ? 'Nachfassen am' : 'Fällig am' }} (optional)</Label>
          <Input id="todo-cutoff-date" v-model="cutoffDate" type="date" class="h-9 w-44 rounded-md font-mono" />
        </div>
        <div class="grid gap-1.5">
          <Label class="text-xs font-normal text-muted-foreground">Bezug (optional)</Label>
          <div class="flex gap-2">
            <AssignmentPicker v-model="assignment" />
            <Button v-if="assignment" type="button" variant="ghost" @click="assignment = ''">
              Entfernen
            </Button>
          </div>
        </div>
        <DialogFooter class="gap-2 sm:justify-between">
          <Button type="button" variant="ghost" @click="remove">
            Löschen
          </Button>
          <Button type="submit" :disabled="!text.trim()">
            Speichern
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>
</template>
