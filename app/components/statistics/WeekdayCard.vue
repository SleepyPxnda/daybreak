<script setup lang="ts">
import type { WeekdaySummary } from '#shared/utils/statistics'
import { WEEKDAYS } from '~/utils/weekdays'

// Card "Wochentage": booked hours per weekday (average and total) for the range
const props = defineProps<{ from: string, to: string }>()

interface WeekdaysResponse {
  bookedMinutes: number
  targetPerDayMin: number
  weekdays: WeekdaySummary[]
}

const EMPTY_SUMMARY: WeekdaysResponse = {
  bookedMinutes: 0,
  targetPerDayMin: 0,
  weekdays: [],
}

const { data: summary } = useFetch('/api/statistics/weekdays', {
  key: 'statistics-weekdays',
  query: { from: toRef(props, 'from'), to: toRef(props, 'to') },
  default: () => EMPTY_SUMMARY,
})

const scale = computed(() => Math.max(
  summary.value.targetPerDayMin,
  ...summary.value.weekdays.map(entry => entry.averageMinutes ?? 0),
  1,
))
const targetPercent = computed(() => Math.min(100, (summary.value.targetPerDayMin / scale.value) * 100))
const formatAverage = (minutes: number | null) => minutes === null ? '–' : formatDuration(Math.round(minutes))
function barPercent(minutes: number): number {
  return Math.min(100, (minutes / scale.value) * 100)
}
</script>

<template>
  <Card>
    <CardHeader>
      <CardTitle>Wochentage</CardTitle>
    </CardHeader>
    <CardContent class="grid gap-4">
      <p v-if="!summary.bookedMinutes" class="text-sm text-muted-foreground">
        Windstill – in diesem Zeitraum ist nichts gebucht.
      </p>
      <template v-else>
        <span class="sr-only">{{ `Soll ${formatDuration(summary.targetPerDayMin)}` }}</span>
        <div class="grid gap-2">
          <div
            v-for="entry in summary.weekdays"
            :key="entry.weekday"
            class="grid grid-cols-[1.5rem_minmax(0,1fr)_3.5rem_3.5rem_2.5rem] items-center gap-2 text-[13px]"
          >
            <span class="text-muted-foreground">{{ WEEKDAYS[entry.weekday - 1]?.short }}</span>
            <span v-if="entry.averageMinutes !== null" class="relative h-2 min-w-0 rounded-full bg-muted">
              <span
                class="absolute inset-y-0 left-0 rounded-full bg-primary/60"
                :style="{ width: `${barPercent(entry.averageMinutes)}%` }"
              />
              <span
                class="absolute inset-y-0 w-px bg-foreground/50"
                aria-hidden="true"
                :style="{ left: `${targetPercent}%` }"
              />
            </span>
            <span v-else class="min-w-0" />
            <span class="text-right font-mono tabular-nums">Ø {{ formatAverage(entry.averageMinutes) }}</span>
            <span class="text-right font-mono tabular-nums">{{ formatDuration(entry.totalMinutes) }}</span>
            <span class="text-right text-muted-foreground tabular-nums">{{ entry.countingDays }} T.</span>
          </div>
        </div>
      </template>
    </CardContent>
  </Card>
</template>
