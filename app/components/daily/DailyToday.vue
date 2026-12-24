<script setup lang="ts">
import { Bell, CalendarDays, Clock, Plus } from '@lucide/vue'
import type { DailyOpenStepsGroup, DailyPlanRow } from '#shared/utils/daily'
import { ageText, daysSince } from '#shared/utils/todos'
import type { TodoRow } from '~/composables/useTodos'
import StepAddField from '~/components/tasks/StepAddField.vue'
import StepDonePopover from '~/components/tasks/StepDonePopover.vue'

const props = defineProps<{ plan: DailyPlanRow[], openSteps: DailyOpenStepsGroup[], todos: TodoRow[] }>()

const todayDate = useToday()

function taskColor(taskId: number) {
  return props.plan.find(block => block.taskId === taskId)?.accountColor
}

function blockLabel(block: DailyPlanRow): string {
  if (block.taskTitle) return block.taskTitle
  return block.templateName ?? block.note ?? block.accountName ?? ''
}

const popoverStepId = ref<number | null>(null)

async function popoverSave(stepId: number, comment: string | null) {
  popoverStepId.value = null
  await runAction(() => api(`/api/steps/${stepId}`, { method: 'PATCH', body: { done: true, comment } }), STEP_KEYS)
}

async function popoverDiscard(stepId: number) {
  popoverStepId.value = null
  await runAction(() => api(`/api/steps/${stepId}`, { method: 'PATCH', body: { done: true } }), STEP_KEYS)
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
        Offene Schritte
      </div>
      <p v-if="!openSteps.length" class="border-t px-4 py-2 text-sm text-muted-foreground">
        Keine offenen Schritte.
      </p>
      <template v-for="group in openSteps" :key="group.taskId">
        <div class="flex items-center gap-2 border-t px-4 py-1 text-sm font-medium">
          <NuxtLink :to="`/tasks/${group.taskId}`" class="flex min-w-0 flex-1 items-center gap-1.5 hover:underline">
            <TaskKey v-if="group.taskKey" :value="group.taskKey" :color="taskColor(group.taskId)" />
            <span class="min-w-0 truncate" :title="group.taskTitle">{{ group.taskTitle }}</span>
          </NuxtLink>
          <Popover>
            <PopoverTrigger as-child>
              <Button variant="ghost" size="sm" class="shrink-0">
                <Plus /> Schritt
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" class="w-80">
              <StepAddField :task-id="group.taskId" focus-on-mount />
            </PopoverContent>
          </Popover>
        </div>
        <div v-for="step in group.steps" :key="step.id" class="flex items-center gap-2.5 border-t px-4 py-1.5 text-sm">
          <StepDonePopover
            :open="popoverStepId === step.id"
            :initial-comment="null"
            @update:open="value => { if (!value) popoverStepId = null }"
            @save="comment => popoverSave(step.id, comment)"
            @discard="popoverDiscard(step.id)"
          >
            <Checkbox :model-value="false" aria-label="Erledigt" title="Erledigt" @update:model-value="popoverStepId = step.id" />
          </StepDonePopover>
          <span class="min-w-0 flex-1 wrap-anywhere">{{ step.text }}</span>
        </div>
        <NuxtLink v-if="group.moreCount" :to="`/tasks/${group.taskId}`" class="block border-t px-4 py-1.5 text-xs text-muted-foreground hover:underline">
          + {{ group.moreCount }} weitere
        </NuxtLink>
      </template>

      <div class="border-t px-4 pt-1.5 pb-1 text-xs font-medium tracking-wide text-muted-foreground uppercase">
        Erinnerungen &amp; Warten auf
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
