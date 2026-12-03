<script setup lang="ts">
import { ChevronLeft, ChevronRight } from '@lucide/vue'

type Mode = 'month' | 'year' | 'custom'

const props = defineProps<{
  mode: Mode
  modes: { mode: Mode, label: string }[]
  title: string
  from: string
  to: string
}>()

const emit = defineEmits<{
  browse: [direction: number]
  'mode-switch': [mode: Mode]
  'set-from': [value: string | undefined]
  'set-to': [value: string | undefined]
}>()

const browseLabel = computed(() => props.mode === 'year' ? 'Jahr' : 'Monat')
</script>

<template>
  <div class="flex flex-wrap items-center gap-2">
    <template v-if="mode !== 'custom'">
      <Button size="icon" variant="ghost" :aria-label="`Vorheriger ${browseLabel}`" @click="emit('browse', -1)">
        <ChevronLeft />
      </Button>
      <h2 class="w-48 shrink-0 text-center text-lg font-semibold tabular-nums max-sm:w-auto">
        {{ title }}
      </h2>
      <Button size="icon" variant="ghost" :aria-label="`Nächster ${browseLabel}`" @click="emit('browse', 1)">
        <ChevronRight />
      </Button>
    </template>
    <template v-else>
      <Input type="date" class="w-40" aria-label="Von" :model-value="from" @change="emit('set-from', ($event.target as HTMLInputElement).value || undefined)" />
      <span class="text-muted-foreground">–</span>
      <Input type="date" class="w-40" aria-label="Bis" :model-value="to" @change="emit('set-to', ($event.target as HTMLInputElement).value || undefined)" />
    </template>

    <div class="ml-2 inline-flex gap-0.5 rounded-md border bg-raised p-[3px]" role="group" aria-label="Zeitraum">
      <button
        v-for="option in modes"
        :key="option.mode"
        type="button"
        class="h-[30px] rounded-[6px] px-3 text-[13px] font-medium transition-colors"
        :class="mode === option.mode ? 'bg-primary/12 text-primary' : 'text-muted-foreground hover:text-foreground'"
        :aria-pressed="mode === option.mode"
        @click="emit('mode-switch', option.mode)"
      >
        {{ option.label }}
      </button>
    </div>
  </div>
</template>
