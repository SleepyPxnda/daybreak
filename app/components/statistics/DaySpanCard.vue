<script setup lang="ts">
import type { DaySpanSummary } from '#shared/utils/statistics'
import { MIN_SPAN_DAYS } from '#shared/utils/statistics'

// Card "Arbeitszeiten": typical start and end of the working day for the range
const props = defineProps<{ from: string, to: string }>()

const EMPTY_SUMMARY: DaySpanSummary = {
  days: 0,
  bookedDays: 0,
  start: null,
  end: null,
}

const { data: summary } = useFetch('/api/statistics/day-span', {
  key: 'statistics-day-span',
  query: { from: toRef(props, 'from'), to: toRef(props, 'to') },
  default: () => EMPTY_SUMMARY,
})

const hasEnoughDays = computed(() => summary.value.days >= MIN_SPAN_DAYS)
</script>

<template>
  <Card>
    <CardHeader>
      <CardTitle>Arbeitszeiten</CardTitle>
    </CardHeader>
    <CardContent class="grid gap-4">
      <p v-if="!summary.bookedDays" class="text-sm text-muted-foreground">
        Windstill – in diesem Zeitraum ist nichts gebucht.
      </p>
      <p v-else-if="!hasEnoughDays" class="text-sm text-muted-foreground">
        Noch zu wenige Tage.
      </p>
      <template v-else>
        <div class="grid grid-cols-2 gap-4">
          <div>
            <p class="text-sm text-muted-foreground">
              Beginn
            </p>
            <p class="font-mono text-2xl tabular-nums">
              {{ formatTime(summary.start!.median) }}
            </p>
            <p class="text-[13px] text-muted-foreground">
              meist zwischen {{ formatTime(summary.start!.lower) }} und {{ formatTime(summary.start!.upper) }}
            </p>
          </div>
          <div>
            <p class="text-sm text-muted-foreground">
              Ende
            </p>
            <p class="font-mono text-2xl tabular-nums">
              {{ formatTime(summary.end!.median) }}
            </p>
            <p class="text-[13px] text-muted-foreground">
              meist zwischen {{ formatTime(summary.end!.lower) }} und {{ formatTime(summary.end!.upper) }}
            </p>
          </div>
        </div>
        <p class="text-[13px] text-muted-foreground">
          aus {{ summary.days }} Tagen
        </p>
      </template>
    </CardContent>
  </Card>
</template>
