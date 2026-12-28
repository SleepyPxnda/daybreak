<script setup lang="ts">
import { Bell, CalendarDays, Clock, Plus } from '@lucide/vue'
import type { DailyOpenTodosGroup, DailyPlanRow } from '#shared/utils/daily'
import { ageText, daysSince } from '#shared/utils/todos'
import type { TodoRow } from '~/composables/useTodos'
import TaskGroupHeader from '~/components/todos/TaskGroupHeader.vue'
import TodoAddField from '~/components/todos/TodoAddField.vue'
import TodoCheckbox from '~/components/todos/TodoCheckbox.vue'
import EntryLine from '~/components/entries/EntryLine.vue'
import type { EntryView } from '#shared/utils/entries'

const props = defineProps<{ entries: EntryView[], plan: DailyPlanRow[], openTaskTodos: DailyOpenTodosGroup<TodoRow>[], todos: TodoRow[] }>()

const todayDate = useToday()

function taskColor(taskId: number) {
  return props.plan.find(block => block.taskId === taskId)?.accountColor
}

function blockLabel(block: DailyPlanRow): string {
  if (block.taskTitle) return block.taskTitle
  return block.templateName ?? block.note ?? block.accountName ?? ''
}

function reminderText(todoItem: TodoRow): string {
  return todoItem.dueDate !== null && todoItem.dueDate < todayDate.value ? 'überfällig' : 'heute'
}
</script>

<template>
  <Card class="gap-0 pb-0">
    <CardHeader>
      <CardTitle>Heute</CardTitle>
    </CardHeader>
    <CardContent class="grid grid-cols-1 gap-0 px-0">
      <div class="px-4 pt-1.5 pb-1 text-xs font-medium tracking-wide text-muted-foreground uppercase">
        Einträge
      </div>
      <p v-if="!entries.length" class="border-t px-4 py-2 text-sm text-muted-foreground">
        Noch keine Einträge.
      </p>
      <EntryLine v-for="entry in entries" :key="entry.id" :entry="entry" class="border-t px-4 py-1.5" />

      <div class="border-t px-4 pt-1.5 pb-1 text-xs font-medium tracking-wide text-muted-foreground uppercase">
        Plan
      </div>
      <p v-if="!plan.length" class="border-t px-4 py-2 text-sm text-muted-foreground">
        Nichts geplant.
      </p>
      <div v-for="block in plan" :key="block.id" class="flex items-center gap-2.5 border-t px-4 py-1.5 text-sm">
        <span class="w-10 shrink-0 font-mono text-[13px] text-muted-foreground">{{ formatTime(block.start) }}</span>
        <span class="size-2.5 shrink-0 rounded-full" :class="accountColorClasses(block.accountColor).dot" />
        <span class="fade-end min-w-0 flex-1">
          <TaskKey v-if="block.taskKey" :value="block.taskKey" :color="block.accountColor" /> {{ blockLabel(block) }}
        </span>
        <CalendarDays v-if="block.isCalendar" class="size-3.5 shrink-0 text-muted-foreground" />
      </div>

      <div class="border-t px-4 pt-1.5 pb-1 text-xs font-medium tracking-wide text-muted-foreground uppercase">
        Offene Todos
      </div>
      <p v-if="!openTaskTodos.length" class="border-t px-4 py-2 text-sm text-muted-foreground">
        Keine offenen Todos.
      </p>
      <template v-for="group in openTaskTodos" :key="group.taskId">
        <TaskGroupHeader :task-id="group.taskId" :task-key="group.taskKey" :title="group.taskTitle" :color="taskColor(group.taskId)" class="border-t">
          <Popover>
            <PopoverTrigger as-child>
              <Button variant="ghost" size="sm" class="shrink-0">
                <Plus /> Todo
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" class="w-80">
              <TodoAddField :task-id="group.taskId" focus-on-mount />
            </PopoverContent>
          </Popover>
        </TaskGroupHeader>
        <div v-for="todoItem in group.todos" :key="todoItem.id" class="flex items-center gap-2.5 border-t px-4 py-1.5 text-sm">
          <TodoCheckbox :todo="todoItem" />
          <span class="min-w-0 flex-1 wrap-anywhere">{{ todoItem.text }}</span>
        </div>
        <NuxtLink v-if="group.moreCount" :to="`/tasks/${group.taskId}`" class="block border-t px-4 py-1.5 text-xs text-muted-foreground hover:underline">
          + {{ group.moreCount }} weitere
        </NuxtLink>
      </template>

      <div class="border-t px-4 pt-1.5 pb-1 text-xs font-medium tracking-wide text-muted-foreground uppercase">
        Fällig &amp; Warten auf
      </div>
      <p v-if="!todos.length" class="border-t px-4 py-2 text-sm text-muted-foreground">
        Nichts fällig.
      </p>
      <NuxtLink v-for="todoItem in todos" :key="todoItem.id" to="/todos" class="flex items-center gap-2.5 border-t px-4 py-1.5 text-sm hover:bg-raised">
        <Bell v-if="todoItem.kind === 'reminder'" class="size-4 shrink-0 text-muted-foreground" />
        <Clock v-else class="size-4 shrink-0 text-warning" />
        <span class="min-w-0 flex-1 wrap-anywhere">
          {{ todoItem.text }}<span v-if="todoItem.kind === 'waiting_for' && todoItem.person" class="text-muted-foreground"> · {{ todoItem.person }}</span>
        </span>
        <span v-if="todoItem.kind === 'reminder'" class="shrink-0 text-xs" :class="reminderText(todoItem) === 'überfällig' ? 'font-medium text-warning' : 'text-muted-foreground'">
          {{ reminderText(todoItem) }}
        </span>
        <span v-else class="shrink-0 text-xs text-warning">{{ ageText(daysSince(todoItem.createdAt, todayDate)) }}</span>
      </NuxtLink>
    </CardContent>
  </Card>
</template>
