<script setup lang="ts">
import { Plus } from '@lucide/vue'
import type { TimelineBlock } from '~/utils/timeline'
import type { TaskStepRow } from '~/composables/useTaskSteps'
import { currentTaskId } from '#shared/utils/taskSteps'
import StepDonePopover from '~/components/tasks/StepDonePopover.vue'

// "Heute" card: open steps of the task whose work block covers the current time today (AC6)
const props = defineProps<{ date: string, blocks: TimelineBlock[] }>()

const MAX_SHOWN = 6

const todayDate = useToday()
const isToday = computed(() => props.date === todayDate.value)
const currentMinute = useCurrentMinute()

const taskId = computed(() => {
  if (!isToday.value || currentMinute.value === undefined) return null
  return currentTaskId(props.blocks, currentMinute.value)
})

const { data: tasks } = useAllTasks()
const { data: accounts } = useAccounts()
const task = computed(() => tasks.value.find(t => t.id === taskId.value))
const accountColor = computed(() => accounts.value.find(a => a.id === task.value?.accountId)?.color)

// A dynamic-id useFetch does not reliably refetch once the id changes after hydration
// (the SSR payload for a null task is reused), so the steps of the current task are loaded manually.
const steps = ref<TaskStepRow[]>([])
async function loadSteps() {
  steps.value = taskId.value === null ? [] : await $fetch<TaskStepRow[]>(`/api/tasks/${taskId.value}/steps`)
}
watch(taskId, loadSteps, { immediate: true })

const openSteps = computed(() => steps.value.filter(s => s.doneAt === null))
const shownSteps = computed(() => openSteps.value.slice(0, MAX_SHOWN))
const moreCount = computed(() => Math.max(0, openSteps.value.length - MAX_SHOWN))

// --- Ticking (AC2) ---
const popoverStepId = ref<number | null>(null)

function toggle(step: TaskStepRow) {
  popoverStepId.value = step.id
}

async function popoverSave(step: TaskStepRow, comment: string | null) {
  popoverStepId.value = null
  await runAction(() => api(`/api/steps/${step.id}`, { method: 'PATCH', body: { done: true, comment } }), STEP_KEYS)
  await loadSteps()
}

async function popoverDiscard(step: TaskStepRow) {
  popoverStepId.value = null
  await runAction(() => api(`/api/steps/${step.id}`, { method: 'PATCH', body: { done: true } }), STEP_KEYS)
  await loadSteps()
}

// --- Add (AC1) ---
const newText = ref('')
async function add() {
  const text = newText.value.trim()
  if (!text || !taskId.value) return
  const ok = await runAction(() => api(`/api/tasks/${taskId.value}/steps`, { method: 'POST', body: { text } }), STEP_KEYS)
  if (ok) {
    newText.value = ''
    await loadSteps()
  }
}
</script>

<template>
  <Card class="gap-0 pb-0">
    <CardHeader>
      <CardTitle>Schritte</CardTitle>
    </CardHeader>
    <CardContent class="grid grid-cols-1 gap-0 px-0">
      <p v-if="!isToday" class="px-4 py-2 text-sm text-muted-foreground">
        Nur für heute.
      </p>
      <p v-else-if="!task" class="px-4 py-2 text-sm text-muted-foreground">
        Gerade keine Aufgabe.
      </p>
      <template v-else>
        <NuxtLink :to="`/tasks/${task.id}`" class="flex items-center gap-1.5 border-b px-4 py-2 text-sm font-medium hover:underline">
          <TaskKey v-if="task.key" :value="task.key" :color="accountColor" />
          <span class="min-w-0 truncate">{{ task.title }}</span>
        </NuxtLink>
        <div
          v-for="step in shownSteps"
          :key="step.id"
          class="flex min-h-9 items-center gap-2.5 border-b px-4 py-1.5 text-sm last:border-b-0 hover:bg-raised"
        >
          <StepDonePopover
            :open="popoverStepId === step.id"
            @update:open="value => { if (!value) popoverStepId = null }"
            @save="comment => popoverSave(step, comment)"
            @discard="popoverDiscard(step)"
          >
            <Checkbox aria-label="Erledigt" title="Erledigt" @update:model-value="toggle(step)" />
          </StepDonePopover>
          <span class="min-w-0 flex-1 wrap-anywhere">{{ step.text }}</span>
        </div>
        <NuxtLink v-if="moreCount" :to="`/tasks/${task.id}`" class="border-b px-4 py-1.5 text-xs text-muted-foreground hover:underline">
          + {{ moreCount }} weitere
        </NuxtLink>
        <form class="flex h-10 items-center gap-2 px-4 focus-within:bg-raised" @submit.prevent="add">
          <Plus class="size-3.5 shrink-0 text-muted-foreground" />
          <input
            v-model="newText"
            placeholder="Schritt hinzufügen …"
            aria-label="Schritt hinzufügen"
            class="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          >
        </form>
      </template>
    </CardContent>
  </Card>
</template>
