<script setup lang="ts">
import { addMonths, addYears, endOfMonth, endOfYear, format, startOfMonth, startOfYear } from 'date-fns'
import { de } from 'date-fns/locale'
import AccountMonthsCard from '~/components/statistics/AccountMonthsCard.vue'
import DaySpanCard from '~/components/statistics/DaySpanCard.vue'
import StatisticsRange from '~/components/statistics/StatisticsRange.vue'
import WeekdayCard from '~/components/statistics/WeekdayCard.vue'
import WorkLocationCard from '~/components/statistics/WorkLocationCard.vue'

// Statistics: dashboard-like cards on top of what is already booked, computed on request
useHead({ title: 'Statistiken · daybreak' })

type Mode = 'month' | 'year' | 'custom'
const MODES: { mode: Mode, label: string }[] = [
  { mode: 'month', label: 'Monat' },
  { mode: 'year', label: 'Jahr' },
  { mode: 'custom', label: 'Frei' },
]

const route = useRoute()
const mode = computed<Mode>(() => (['year', 'custom'].includes(String(route.query.mode)) ? route.query.mode as Mode : 'month'))
const anchor = computed(() => {
  const date = String(route.query.date ?? '')
  return toDate(isIsoDate(date) ? date : today())
})

const range = computed(() => {
  if (mode.value === 'year') return { from: toIsoDate(startOfYear(anchor.value)), to: toIsoDate(endOfYear(anchor.value)) }
  if (mode.value !== 'custom') return { from: toIsoDate(startOfMonth(anchor.value)), to: toIsoDate(endOfMonth(anchor.value)) }
  const from = String(route.query.from ?? '')
  const to = String(route.query.to ?? '')
  return {
    from: isIsoDate(from) ? from : toIsoDate(startOfMonth(new Date())),
    to: isIsoDate(to) ? to : today(),
  }
})
const rangeError = computed(() => {
  const { from, to } = range.value
  if (from > to) return '„Von“ muss vor „Bis“ liegen.'
  if (daysBetween(from, to) > 366) return 'Höchstens ein Jahr auswählen.'
  return ''
})

const title = computed(() => {
  const { from } = range.value
  if (mode.value === 'year') return format(toDate(from), 'yyyy')
  if (mode.value === 'month') return format(toDate(from), 'MMMM yyyy', { locale: de })
  return `${format(toDate(range.value.from), 'd. MMM yyyy', { locale: de })} – ${format(toDate(range.value.to), 'd. MMM yyyy', { locale: de })}`
})

function setQuery(part: Record<string, string | undefined>) {
  navigateTo({ query: { ...route.query, ...part } }, { replace: true })
}
function modeSwitch(newMode: Mode) {
  // A custom range starts with the currently shown one
  if (newMode === 'custom') setQuery({ mode: newMode, date: undefined, from: range.value.from, to: range.value.to })
  else setQuery({ mode: newMode, from: undefined, to: undefined })
}
function browse(direction: number) {
  const destination = mode.value === 'year' ? toIsoDate(addYears(anchor.value, direction)) : toIsoDate(addMonths(anchor.value, direction))
  setQuery({ date: destination })
}
</script>

<template>
  <div class="grid gap-6">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <h1 class="text-2xl font-semibold tracking-tight">
        Statistiken
      </h1>
      <StatisticsRange
        :mode="mode"
        :modes="MODES"
        :title="title"
        :from="range.from"
        :to="range.to"
        @browse="browse"
        @mode-switch="modeSwitch"
        @set-from="setQuery({ from: $event })"
        @set-to="setQuery({ to: $event })"
      />
    </div>

    <p v-if="rangeError" class="text-sm text-negative">
      {{ rangeError }}
    </p>

    <div v-else class="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <WorkLocationCard :from="range.from" :to="range.to" />
      <DaySpanCard :from="range.from" :to="range.to" />
      <WeekdayCard :from="range.from" :to="range.to" />
      <AccountMonthsCard :from="range.from" :to="range.to" :mode="mode" />
    </div>
  </div>
</template>
