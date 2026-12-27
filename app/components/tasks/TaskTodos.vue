<script setup lang="ts">
import { format } from 'date-fns'
import { GripVertical, MoreHorizontal, Trash2 } from '@lucide/vue'
import { toast } from 'vue-sonner'
import { TODO_TEXT_MAX_LENGTH, isDue } from '#shared/utils/todos'
import type { TodoRow } from '~/composables/useTodos'
import TodoAddField from '~/components/todos/TodoAddField.vue'
import TodoDonePopover from '~/components/todos/TodoDonePopover.vue'

const props = defineProps<{ taskId: number, todos: TodoRow[] }>()

const todayDate = useToday()

const list = ref<TodoRow[]>([])
watch(() => props.todos, (next) => { list.value = [...next] }, { immediate: true })
const dragged = ref<number | null>(null)

function dragStart(e: DragEvent, id: number) {
  if (!e.dataTransfer) return
  dragged.value = id
  e.dataTransfer.setData('text/plain', '')
  e.dataTransfer.effectAllowed = 'move'
}

function dragOver(e: DragEvent, todoId: number) {
  if (dragged.value === null || dragged.value === todoId) return
  e.preventDefault()
  const from = list.value.findIndex(t => t.id === dragged.value)
  const after = list.value.findIndex(t => t.id === todoId)
  if (from < 0 || after < 0) return
  const copy = [...list.value]
  copy.splice(after, 0, copy.splice(from, 1)[0]!)
  list.value = copy
}

async function dragEnd() {
  if (dragged.value === null) return
  dragged.value = null
  const ids = list.value.map(t => t.id)
  if (ids.join() === props.todos.map(t => t.id).join()) return
  await runAction(() => api('/api/todos/reorder', { method: 'POST', body: { ids } }), TODO_KEYS)
}

const popover = ref<{ todoId: number, mode: 'tick' | 'edit' } | null>(null)
const popoverOpen = (todo: TodoRow) => popover.value?.todoId === todo.id

async function toggle(todo: TodoRow, checked: boolean) {
  if (checked) {
    popover.value = { todoId: todo.id, mode: 'tick' }
    return
  }
  popover.value = null
  await runAction(() => api(`/api/todos/${todo.id}`, { method: 'PATCH', body: { done: false } }), TODO_KEYS)
}

function editComment(todo: TodoRow) {
  popover.value = { todoId: todo.id, mode: 'edit' }
}

async function popoverSave(todo: TodoRow, comment: string | null) {
  const mode = popover.value?.mode
  popover.value = null
  const body = mode === 'tick' ? { done: true, comment } : { comment }
  await runAction(() => api(`/api/todos/${todo.id}`, { method: 'PATCH', body }), TODO_KEYS)
}

async function popoverDiscard(todo: TodoRow) {
  const mode = popover.value?.mode
  popover.value = null
  if (mode === 'tick') await runAction(() => api(`/api/todos/${todo.id}`, { method: 'PATCH', body: { done: true } }), TODO_KEYS)
}

const editing = ref<{ id: number, text: string } | null>(null)
const rejectedId = ref<number | null>(null)
watch(() => props.taskId, () => {
  editing.value = null
  rejectedId.value = null
})

function startEdit(todo: TodoRow) {
  editing.value = { id: todo.id, text: todo.text }
}

function cancelEdit() {
  editing.value = null
  rejectedId.value = null
}

async function saveEdit(todo: TodoRow) {
  if (editing.value?.id !== todo.id) return
  const text = editing.value.text.trim()
  const saved = await runAction(async () => {
    if (!text) throw new Error('Ein Todo braucht einen Text')
    return api(`/api/todos/${todo.id}`, { method: 'PATCH', body: { text } })
  }, TODO_KEYS)
  if (saved === undefined) {
    rejectedId.value = todo.id
    if (editing.value?.id === todo.id) editing.value.text = todo.text
    return
  }
  rejectedId.value = null
  editing.value = null
}

async function remove(todo: TodoRow) {
  const order = list.value.map(t => t.id)
  const ok = await runAction(() => api(`/api/todos/${todo.id}`, { method: 'DELETE' }), TODO_KEYS)
  if (!ok) return
  toast.success('Todo gelöscht', {
    action: {
      label: 'Rückgängig',
      onClick: () => runAction(async () => {
        const created = await api<TodoRow>('/api/todos', {
          method: 'POST',
          body: {
            kind: todo.kind,
            horizon: todo.horizon,
            text: todo.text,
            comment: todo.comment,
            dueDate: todo.dueDate,
            taskId: todo.taskId,
            createdAt: todo.createdAt,
            ...(todo.doneAt === null ? {} : { doneAt: todo.doneAt }),
          },
        })
        await api('/api/todos/reorder', { method: 'POST', body: { ids: order.map(id => (id === todo.id ? created.id : id)) } })
      }, TODO_KEYS),
    },
  })
}

const doneAtText = (todo: TodoRow) => format(new Date(todo.doneAt!), 'd.M. HH:mm')
</script>

<template>
  <Card class="gap-0 py-0">
    <CardHeader>
      <CardTitle>Todos</CardTitle>
    </CardHeader>
    <TodoAddField :key="taskId" :task-id="taskId" class="border-b px-4 py-2.5" />
    <div class="grid grid-cols-1">
      <p v-if="!list.length" class="border-b px-4 py-2.5 text-sm text-muted-foreground last:border-b-0">
        Noch keine Todos.
      </p>
      <div
        v-for="todo in list"
        :key="todo.id"
        class="group flex min-h-10 items-start gap-2.5 border-b py-2.5 pr-2 pl-2 text-sm last:border-b-0 hover:bg-raised"
        :class="{ 'opacity-40': dragged === todo.id }"
        draggable="true"
        @dragstart="dragStart($event, todo.id)"
        @dragover="dragOver($event, todo.id)"
        @dragend="dragEnd"
        @drop.prevent
      >
        <GripVertical class="mt-0.5 size-4 shrink-0 cursor-grab text-line-strong group-hover:text-muted-foreground" />
        <TodoDonePopover
          :open="popoverOpen(todo)"
          :initial-comment="todo.comment"
          @update:open="(value) => { if (!value) popover = null }"
          @save="comment => popoverSave(todo, comment)"
          @discard="popoverDiscard(todo)"
        >
          <Checkbox
            class="mt-[3px]"
            :model-value="todo.doneAt !== null"
            aria-label="Erledigt"
            title="Erledigt"
            @update:model-value="toggle(todo, $event === true)"
          />
        </TodoDonePopover>
        <div class="min-w-0 flex-1">
          <Input
            v-if="editing?.id === todo.id"
            v-model="editing.text"
            autofocus
            :maxlength="TODO_TEXT_MAX_LENGTH"
            aria-label="Todo"
            :aria-invalid="rejectedId === todo.id || undefined"
            class="h-7"
            @keydown.enter.prevent="saveEdit(todo)"
            @keydown.esc="cancelEdit"
          />
          <button
            v-else
            type="button"
            class="block w-full text-left wrap-anywhere"
            :class="{ 'text-muted-foreground line-through': todo.doneAt !== null }"
            @click="startEdit(todo)"
          >
            {{ todo.text }}
          </button>
          <div
            v-if="todo.dueDate"
            class="mt-0.5 text-xs"
            :class="todo.doneAt === null && isDue(todo, todayDate) ? 'font-medium text-warning' : 'text-muted-foreground'"
          >
            {{ cutoffDateText(todo, todayDate) }}
          </div>
          <button
            v-if="todo.doneAt !== null"
            type="button"
            class="mt-0.5 block text-left text-xs text-muted-foreground wrap-anywhere hover:underline"
            @click="editComment(todo)"
          >
            {{ doneAtText(todo) }}<template v-if="todo.comment"> · {{ todo.comment }}</template>
          </button>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger as-child>
            <Button size="icon-sm" variant="ghost" class="-my-1 shrink-0 text-muted-foreground" aria-label="Mehr">
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem variant="destructive" @click="remove(todo)">
              <Trash2 /> Löschen
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  </Card>
</template>
