<script setup lang="ts">
defineProps<{ taskId: number, taskKey?: string | null, title: string, color?: string | null, current?: boolean }>()
</script>

<template>
  <div class="flex min-h-9 items-center gap-2 px-4 py-1 text-sm font-medium">
    <NuxtLink :to="`/tasks/${taskId}`" class="flex min-w-0 flex-1 items-center gap-1.5 hover:underline">
      <TaskKey v-if="taskKey" :value="taskKey" :color="color" />
      <span class="min-w-0 truncate" :title="title">{{ title }}</span>
    </NuxtLink>
    <Badge v-if="current" variant="outline" class="border-transparent bg-primary/12 text-primary">
      jetzt
    </Badge>
    <slot />
  </div>
</template>
