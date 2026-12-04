<script setup lang="ts">
import { VisDonut, VisSingleContainer } from '@unovis/vue'
import { ChartContainer } from '@/components/ui/chart'
import type { WorkLocationSummary } from '#shared/utils/workLocation'
import { describeLocationDifference, MIN_COMPARISON_DAYS, workLocationLabels } from '#shared/utils/workLocation'

// Card "Arbeitsort": donut + legend of booked hours per work location, "ohne Angabe" separately
const props = defineProps<{ from: string, to: string }>()

const EMPTY_SUMMARY: WorkLocationSummary = {
  home: { minutes: 0, days: 0, averageDays: 0, averageMinutes: null },
  office: { minutes: 0, days: 0, averageDays: 0, averageMinutes: null },
  unknown: { minutes: 0, days: 0, averageDays: 0, averageMinutes: null },
  bookedMinutes: 0,
  homeShare: null,
  officeShare: null,
  homeDifferenceMinutes: null,
}

const { data: summary } = useFetch('/api/statistics/work-location', {
  key: 'statistics-work-location',
  query: { from: toRef(props, 'from'), to: toRef(props, 'to') },
  default: () => EMPTY_SUMMARY,
})

const hasLocatedHours = computed(() => summary.value.homeShare !== null)
const homePercent = computed(() => summary.value.homeShare === null ? null : Math.round(summary.value.homeShare * 100))

interface Segment { key: 'home' | 'office', minutes: number, percent: number | null, days: number, averageMinutes: number | null, color: string }
const segments = computed<Segment[]>(() => [
  { key: 'home', minutes: summary.value.home.minutes, percent: homePercent.value, days: summary.value.home.days, averageMinutes: summary.value.home.averageMinutes, color: 'var(--account-lavender)' },
  { key: 'office', minutes: summary.value.office.minutes, percent: homePercent.value === null ? null : 100 - homePercent.value, days: summary.value.office.days, averageMinutes: summary.value.office.averageMinutes, color: 'var(--account-sage)' },
])

const donutData = computed(() => segments.value.filter(segment => segment.minutes > 0))
const formatPercent = (percent: number | null) => percent === null ? '–' : `${percent} %`
const formatAverage = (minutes: number | null) => minutes === null ? '–' : formatDuration(Math.round(minutes))

const comparisonText = computed(() => {
  const { home, office, homeDifferenceMinutes } = summary.value
  if (homeDifferenceMinutes !== null) {
    const { kind, minutes } = describeLocationDifference(homeDifferenceMinutes)
    if (kind === 'equal') return 'Im Homeoffice und im Büro arbeitest du im Schnitt etwa gleich lang.'
    const comparison = kind === 'more' ? 'mehr' : 'weniger'
    return `Im Homeoffice arbeitest du im Schnitt ${formatDuration(minutes)} ${comparison} pro Tag.`
  }
  if (home.averageDays < MIN_COMPARISON_DAYS || office.averageDays < MIN_COMPARISON_DAYS) return 'Noch zu wenige Tage für einen Vergleich.'
  return null
})
</script>

<template>
  <Card>
    <CardHeader>
      <CardTitle>Arbeitsort</CardTitle>
    </CardHeader>
    <CardContent class="@container grid gap-4">
      <p v-if="!summary.bookedMinutes" class="text-sm text-muted-foreground">
        Windstill – in diesem Zeitraum ist nichts gebucht.
      </p>
      <template v-else>
        <template v-if="hasLocatedHours">
          <div class="flex flex-col items-center gap-6 @sm:flex-row">
            <ClientOnly>
              <ChartContainer :config="{}" class="aspect-square h-32 w-32 shrink-0">
                <VisSingleContainer :data="donutData">
                  <VisDonut :value="(d: Segment) => d.minutes" :color="(d: Segment) => d.color" :corner-radius="2" :pad-angle="0.02" :show-background="false" />
                </VisSingleContainer>
              </ChartContainer>
            </ClientOnly>

            <div class="grid w-full min-w-0 flex-1 gap-2 text-[13px]">
              <div v-for="segment in segments" :key="segment.key" class="grid grid-cols-[0.625rem_minmax(0,1fr)_3.5rem_2.5rem_2.5rem_2.75rem] items-center gap-1 @xs:gap-2">
                <span class="size-2.5 shrink-0 rounded-full" :style="{ backgroundColor: segment.color }" />
                <span class="truncate">{{ workLocationLabels[segment.key] }}</span>
                <span class="text-right font-mono tabular-nums">{{ formatDuration(segment.minutes) }}</span>
                <span class="text-right font-mono text-muted-foreground tabular-nums">{{ formatPercent(segment.percent) }}</span>
                <span class="text-right text-muted-foreground tabular-nums">{{ segment.days }} T.</span>
                <span class="text-right font-mono text-muted-foreground tabular-nums" title="Durchschnitt pro Tag" aria-label="Durchschnitt pro Tag">{{ formatAverage(segment.averageMinutes) }}</span>
              </div>
            </div>
          </div>
          <p v-if="comparisonText" class="text-sm text-muted-foreground">
            {{ comparisonText }}
          </p>
        </template>
        <p v-else class="text-sm text-muted-foreground">
          Noch keine Arbeitsorte erfasst.
        </p>

        <div class="grid grid-cols-[0.625rem_minmax(0,1fr)_3.5rem_2.5rem_2.5rem_2.75rem] items-center gap-1 @xs:gap-2 border-t pt-3 text-[13px] text-muted-foreground">
          <span class="size-2.5 shrink-0 rounded-full border border-dashed border-line-strong" />
          <span class="truncate">ohne Angabe</span>
          <span class="text-right font-mono tabular-nums">{{ formatDuration(summary.unknown.minutes) }}</span>
          <span class="text-right font-mono tabular-nums">–</span>
          <span class="text-right tabular-nums">{{ summary.unknown.days }} T.</span>
          <span class="text-right font-mono tabular-nums" title="Durchschnitt pro Tag" aria-label="Durchschnitt pro Tag">–</span>
        </div>
      </template>
    </CardContent>
  </Card>
</template>
