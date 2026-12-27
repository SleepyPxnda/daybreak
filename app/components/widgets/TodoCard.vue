<script setup lang="ts">
import { groupTodosForToday } from '#shared/utils/todos'
import type { TodoRow } from '~/composables/useTodos'
import TaskGroupHeader from '~/components/todos/TaskGroupHeader.vue'
import TodoAddField from '~/components/todos/TodoAddField.vue'
import TodoDialog from '~/components/todos/TodoDialog.vue'
import TodoItem from '~/components/todos/TodoItem.vue'

const NO_TASK = 'none'

const todayDate = useToday()
const { todayBlocks, currentTaskId } = useCurrentTask()
const { data: openTodos } = useOpenTodos()
const { data: tasks } = useAllTasks()
const { data: accounts } = useAccounts()

const addedToTaskIds = useAddedTodoTaskIds()

const grouped = computed(() => groupTodosForToday({
  todos: openTodos.value as TodoRow[],
  blocks: todayBlocks.value,
  currentTaskId: currentTaskId.value,
  addedToTaskIds: addedToTaskIds.value,
  today: todayDate.value,
}))

const groups = computed(() => grouped.value.groups.flatMap((group) => {
  const task = tasks.value.find(entry => entry.id === group.taskId)
  if (!task) return []
  const color = accounts.value.find(account => account.id === task.accountId)?.color
  return [{ ...group, taskKey: task.key, title: task.title, color }]
}))

const showLoose = computed(() => grouped.value.loose.length > 0 || grouped.value.looseLongCount > 0)

const chosen = ref<string | null>(null)
const selection = computed({
  get: () => chosen.value ?? (currentTaskId.value === null ? NO_TASK : String(currentTaskId.value)),
  set: (value: string) => { chosen.value = value },
})
const selectedTaskId = computed(() => (selection.value === NO_TASK ? null : Number(selection.value)))
const taskOptions = computed(() => tasks.value.filter(task => task.status === 'open' || String(task.id) === selection.value))

const dialog = ref(false)
const edited = ref<TodoRow | null>(null)
function edit(todo: TodoRow) {
  edited.value = todo
  dialog.value = true
}
</script>

<template>
  <Card class="gap-0 py-0">
    <CardHeader>
      <CardTitle class="flex items-center justify-between gap-2">
        Todos
        <NuxtLink to="/todos" class="text-xs font-normal text-primary hover:underline">alle</NuxtLink>
      </CardTitle>
    </CardHeader>
    <TodoAddField :task-id="selectedTaskId" class="px-4 py-2.5">
      <Select v-model="selection">
        <SelectTrigger class="w-48 rounded-md data-[size=default]:h-8" aria-label="Aufgabe">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem :value="NO_TASK">
            Ohne Aufgabe
          </SelectItem>
          <SelectItem v-for="task in taskOptions" :key="task.id" :value="String(task.id)">
            {{ task.key ? `${task.key} ` : '' }}{{ task.title }}
          </SelectItem>
        </SelectContent>
      </Select>
    </TodoAddField>

    <p v-if="!groups.length && !showLoose" class="border-t px-4 py-2.5 text-sm text-muted-foreground">
      Keine offenen Todos.
    </p>

    <template v-for="group in groups" :key="group.taskId">
      <TaskGroupHeader
        :task-id="group.taskId"
        :task-key="group.taskKey"
        :title="group.title"
        :color="group.color"
        :current="group.current"
        class="border-t"
      />
      <TodoItem v-for="todo in group.todos" :key="todo.id" :todo="todo" draggable-on-timeline @edit="edit" />
      <NuxtLink v-if="group.moreCount" :to="`/tasks/${group.taskId}`" class="border-t px-4 py-1.5 text-xs text-muted-foreground hover:underline">
        + {{ group.moreCount }} weitere
      </NuxtLink>
    </template>

    <template v-if="showLoose">
      <div class="flex min-h-9 items-center border-t px-4 py-1 text-sm font-medium">
        Ohne Aufgabe
      </div>
      <TodoItem v-for="todo in grouped.loose" :key="todo.id" :todo="todo" draggable-on-timeline assignable @edit="edit" />
      <NuxtLink v-if="grouped.looseLongCount" to="/todos#long-term" class="border-t px-4 py-2 text-xs text-muted-foreground hover:underline">
        + <span class="font-mono">{{ grouped.looseLongCount }}</span> langfristig
      </NuxtLink>
    </template>

    <TodoDialog v-model:open="dialog" :todo="edited" />
  </Card>
</template>
