<script setup lang="ts">
import { format } from 'date-fns'
import { GripVertical, MoreHorizontal, Plus, Trash2 } from '@lucide/vue'
import { toast } from 'vue-sonner'
import type { TaskStepRow } from '~/composables/useTaskSteps'
import StepDonePopover from './StepDonePopover.vue'

const props = defineProps<{ taskId: number, steps: TaskStepRow[] }>()

const list = ref<TaskStepRow[]>([])
watch(() => props.steps, (next) => { list.value = [...next] }, { immediate: true })
const dragged = ref<number | null>(null)

function dragStart(e: DragEvent, id: number) {
  if (!e.dataTransfer) return
  dragged.value = id
  e.dataTransfer.setData('text/plain', '')
  e.dataTransfer.effectAllowed = 'move'
}

function dragOver(e: DragEvent, stepId: number) {
  if (dragged.value === null || dragged.value === stepId) return
  e.preventDefault()
  const from = list.value.findIndex(s => s.id === dragged.value)
  const after = list.value.findIndex(s => s.id === stepId)
  if (from < 0 || after < 0) return
  const copy = [...list.value]
  copy.splice(after, 0, copy.splice(from, 1)[0]!)
  list.value = copy
}

async function dragEnd() {
  if (dragged.value === null) return
  dragged.value = null
  const ids = list.value.map(s => s.id)
  if (ids.join() === props.steps.map(s => s.id).join()) return
  await runAction(() => api('/api/steps/reorder', { method: 'POST', body: { ids } }), STEP_KEYS)
}

const popover = ref<{ stepId: number, mode: 'tick' | 'edit' } | null>(null)
const popoverOpen = (step: TaskStepRow) => popover.value?.stepId === step.id

async function toggle(step: TaskStepRow, checked: boolean) {
  if (checked) {
    popover.value = { stepId: step.id, mode: 'tick' }
    return
  }
  popover.value = null
  await runAction(() => api(`/api/steps/${step.id}`, { method: 'PATCH', body: { done: false } }), STEP_KEYS)
}

function editComment(step: TaskStepRow) {
  popover.value = { stepId: step.id, mode: 'edit' }
}

async function popoverSave(step: TaskStepRow, comment: string | null) {
  const mode = popover.value?.mode
  popover.value = null
  const body = mode === 'tick' ? { done: true, comment } : { comment }
  await runAction(() => api(`/api/steps/${step.id}`, { method: 'PATCH', body }), STEP_KEYS)
}

async function popoverDiscard(step: TaskStepRow) {
  const mode = popover.value?.mode
  popover.value = null
  if (mode === 'tick') await runAction(() => api(`/api/steps/${step.id}`, { method: 'PATCH', body: { done: true } }), STEP_KEYS)
}

const editing = ref<{ id: number, text: string } | null>(null)
const rejectedId = ref<number | null>(null)
watch(() => props.taskId, () => {
  editing.value = null
  rejectedId.value = null
})

function startEdit(step: TaskStepRow) {
  editing.value = { id: step.id, text: step.text }
}

function cancelEdit() {
  editing.value = null
  rejectedId.value = null
}

async function saveEdit(step: TaskStepRow) {
  if (editing.value?.id !== step.id) return
  const text = editing.value.text.trim()
  const saved = await runAction(async () => {
    if (!text) throw new Error('Ein Schritt braucht einen Text')
    return api(`/api/steps/${step.id}`, { method: 'PATCH', body: { text } })
  }, STEP_KEYS)
  if (saved === undefined) {
    rejectedId.value = step.id
    if (editing.value?.id === step.id) editing.value.text = step.text
    return
  }
  rejectedId.value = null
  editing.value = null
}

const newText = ref('')
async function add() {
  const text = newText.value.trim()
  if (!text) return
  const ok = await runAction(() => api(`/api/tasks/${props.taskId}/steps`, { method: 'POST', body: { text } }), STEP_KEYS)
  if (ok) newText.value = ''
}

async function remove(step: TaskStepRow) {
  const order = list.value.map(s => s.id)
  const ok = await runAction(() => api(`/api/steps/${step.id}`, { method: 'DELETE' }), STEP_KEYS)
  if (!ok) return
  toast.success('Schritt gelöscht', {
    action: {
      label: 'Rückgängig',
      onClick: () => runAction(async () => {
        const created = await api<TaskStepRow>(`/api/tasks/${props.taskId}/steps`, { method: 'POST', body: { text: step.text } })
        if (step.doneAt !== null || step.comment !== null) {
          await api(`/api/steps/${created.id}`, { method: 'PATCH', body: { done: step.doneAt !== null, comment: step.comment } })
        }
        await api('/api/steps/reorder', { method: 'POST', body: { ids: order.map(id => (id === step.id ? created.id : id)) } })
      }, STEP_KEYS),
    },
  })
}

const doneAtText = (step: TaskStepRow) => format(new Date(step.doneAt!), 'd.M. HH:mm')
</script>

<template>
  <Card class="gap-0 py-0">
    <CardHeader>
      <CardTitle>Schritte</CardTitle>
    </CardHeader>
    <div class="grid grid-cols-1">
      <p v-if="!list.length" class="border-b px-4 py-2.5 text-sm text-muted-foreground last:border-b-0">
        Noch keine Schritte.
      </p>
      <div
        v-for="step in list"
        :key="step.id"
        class="group flex min-h-10 items-start gap-2.5 border-b py-2.5 pr-2 pl-2 text-sm last:border-b-0 hover:bg-raised"
        :class="{ 'opacity-40': dragged === step.id }"
        draggable="true"
        @dragstart="dragStart($event, step.id)"
        @dragover="dragOver($event, step.id)"
        @dragend="dragEnd"
        @drop.prevent
      >
        <GripVertical class="mt-0.5 size-4 shrink-0 cursor-grab text-line-strong group-hover:text-muted-foreground" />
        <StepDonePopover
          :open="popoverOpen(step)"
          :initial-comment="step.comment"
          @update:open="(value) => { if (!value) popover = null }"
          @save="comment => popoverSave(step, comment)"
          @discard="popoverDiscard(step)"
        >
          <Checkbox
            class="mt-[3px]"
            :model-value="step.doneAt !== null"
            aria-label="Erledigt"
            title="Erledigt"
            @update:model-value="toggle(step, $event === true)"
          />
        </StepDonePopover>
        <div class="min-w-0 flex-1">
          <Input
            v-if="editing?.id === step.id"
            v-model="editing.text"
            autofocus
            maxlength="200"
            aria-label="Schritt"
            :aria-invalid="rejectedId === step.id || undefined"
            class="h-7"
            @keydown.enter.prevent="saveEdit(step)"
            @keydown.esc="cancelEdit"
          />
          <button
            v-else
            type="button"
            class="block w-full text-left wrap-anywhere"
            :class="{ 'text-muted-foreground line-through': step.doneAt !== null }"
            @click="startEdit(step)"
          >
            {{ step.text }}
          </button>
          <button
            v-if="step.doneAt !== null"
            type="button"
            class="mt-0.5 block text-left text-xs text-muted-foreground wrap-anywhere hover:underline"
            @click="editComment(step)"
          >
            {{ doneAtText(step) }}<template v-if="step.comment"> · {{ step.comment }}</template>
          </button>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger as-child>
            <Button size="icon-sm" variant="ghost" class="-my-1 shrink-0 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 data-[state=open]:opacity-100" aria-label="Mehr">
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem variant="destructive" @click="remove(step)">
              <Trash2 /> Löschen
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
    <form class="flex h-11 items-center gap-2 border-t px-4 focus-within:bg-raised" @submit.prevent="add">
      <Plus class="size-3.5 shrink-0 text-muted-foreground" />
      <input
        v-model="newText"
        maxlength="200"
        placeholder="Schritt hinzufügen …"
        aria-label="Schritt hinzufügen"
        class="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
      >
    </form>
  </Card>
</template>
