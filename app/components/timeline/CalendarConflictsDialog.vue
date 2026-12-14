<script setup lang="ts">
import type { CalendarConflict } from '~/utils/timeline'

defineProps<{ conflicts: CalendarConflict[] }>()
const open = defineModel<boolean>('open', { default: false })
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent class="sm:max-w-lg">
      <DialogHeader>
        <DialogTitle>Nicht eingetragene Termine</DialogTitle>
        <DialogDescription>
          Diese Kalendertermine überschneiden sich mit einem bestehenden Block und wurden nicht eingetragen.
        </DialogDescription>
      </DialogHeader>
      <ul class="grid gap-2">
        <li v-for="conflict in conflicts" :key="conflict.key" class="rounded-lg border px-3 py-2 text-sm">
          <div class="font-medium">{{ conflict.title }}</div>
          <div class="font-mono text-xs text-muted-foreground">
            {{ formatTime(conflict.start) }}–{{ formatTime(conflict.end) }} <span class="font-sans">· belegt durch {{ conflict.occupiedBy || '–' }}</span>
          </div>
        </li>
      </ul>
    </DialogContent>
  </Dialog>
</template>
