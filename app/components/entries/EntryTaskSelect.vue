<script setup lang="ts">
defineOptions({ inheritAttrs: false })

const NO_TASK = 'none'

const taskId = defineModel<number | null>({ required: true })

const { data: tasks } = useAllTasks()

const selection = computed({
  get: () => (taskId.value === null ? NO_TASK : String(taskId.value)),
  set: (value: string) => { taskId.value = value === NO_TASK ? null : Number(value) },
})
const options = computed(() => tasks.value.filter(task => task.status === 'open' || task.id === taskId.value))
</script>

<template>
  <Select v-model="selection">
    <SelectTrigger v-bind="$attrs" class="rounded-md" aria-label="Aufgabe">
      <SelectValue />
    </SelectTrigger>
    <SelectContent>
      <SelectItem :value="NO_TASK">
        Ohne Aufgabe
      </SelectItem>
      <SelectItem v-for="task in options" :key="task.id" :value="String(task.id)">
        {{ task.key ? `${task.key} ` : '' }}{{ task.title }}
      </SelectItem>
    </SelectContent>
  </Select>
</template>
