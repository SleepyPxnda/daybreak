<script setup lang="ts">
defineOptions({ inheritAttrs: false })

const NO_TASK = 'none'

const taskId = defineModel<number | null>({ required: true })

const { data: tasks } = useAllTasks()
const { data: accounts } = useAccounts()

const selection = computed({
  get: () => (taskId.value === null ? NO_TASK : String(taskId.value)),
  set: (value: string) => { taskId.value = value === NO_TASK ? null : Number(value) },
})
const options = computed(() => tasks.value
  .filter(task => task.status === 'open' || task.id === taskId.value)
  .map(task => ({ ...task, color: accounts.value.find(account => account.id === task.accountId)?.color })))
const selectedTask = computed(() => options.value.find(task => task.id === taskId.value))
</script>

<template>
  <Select v-model="selection">
    <SelectTrigger aria-label="Aufgabe" :title="selectedTask?.title" v-bind="$attrs">
      <SelectValue class="min-w-0 flex-1 contain-inline-size !flex items-center gap-2">
        <template v-if="selectedTask">
          <TaskKey v-if="selectedTask.key" :value="selectedTask.key" :color="selectedTask.color" />
          <span v-else class="size-2.5 shrink-0 rounded-full" :class="accountColorClasses(selectedTask.color).dot" />
          <span class="fade-end min-w-0 flex-1 text-left">{{ selectedTask.title }}</span>
        </template>
        <span v-else class="fade-end min-w-0 flex-1 text-left">Ohne Aufgabe</span>
      </SelectValue>
    </SelectTrigger>
    <SelectContent position="popper" align="start" class="max-w-[min(36rem,calc(100vw-2rem))]">
      <SelectGroup>
        <SelectItem :value="NO_TASK">
          Ohne Aufgabe
        </SelectItem>
        <SelectItem v-for="task in options" :key="task.id" :value="String(task.id)" :title="task.title" class="*:[span]:last:min-w-0">
          <TaskKey v-if="task.key" :value="task.key" :color="task.color" />
          <span v-else class="size-2.5 shrink-0 rounded-full" :class="accountColorClasses(task.color).dot" />
          <span class="min-w-0 truncate">{{ task.title }}</span>
        </SelectItem>
      </SelectGroup>
    </SelectContent>
  </Select>
</template>
