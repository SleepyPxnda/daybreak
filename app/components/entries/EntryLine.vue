<script setup lang="ts">
import type { EntryView } from '#shared/utils/entries'
import { formatTime, isoToBerlinMinutes } from '#shared/utils/time'
import EntryCategoryIcon from './EntryCategoryIcon.vue'

defineProps<{ entry: EntryView }>()
</script>

<template>
  <div class="flex items-start gap-2.5 text-sm">
    <span class="w-10 shrink-0 font-mono text-[13px] leading-5 text-muted-foreground">{{ formatTime(isoToBerlinMinutes(entry.createdAt)) }}</span>
    <EntryCategoryIcon :category="entry.category" class="mt-0.5" />
    <span class="min-w-0 flex-1 wrap-anywhere">
      {{ entry.text }}
      <NuxtLink v-if="entry.taskId !== null" :to="`/tasks/${entry.taskId}`" class="ml-1.5 inline-block max-w-full align-top hover:underline">
        <TaskKey v-if="entry.taskKey" class="align-top" :value="entry.taskKey" :color="entry.accountColor" />
        <span v-else class="block truncate text-[13px] text-muted-foreground">{{ entry.taskTitle }}</span>
      </NuxtLink>
    </span>
    <slot />
  </div>
</template>
