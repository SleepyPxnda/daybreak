<script setup lang="ts">
import { format } from 'date-fns'
import { de } from 'date-fns/locale'
import { countWorkLocations, workLocationLabels } from '#shared/utils/workLocation'

// Month closing: day by day start, end, break, actual/target and booked time per account with keys
const props = defineProps<{ from: string, to: string }>()

const { data: days } = useFetch('/api/overview/month-closing', {
  key: 'month-closing',
  query: { from: toRef(props, 'from'), to: toRef(props, 'to') },
  default: () => [],
})

const TYPE_LABELS: Record<string, string> = { vacation: 'Urlaub', half_vacation: '½ Urlaub', sick: 'Krank', flex_day: 'Gleittag' }
function dayLabel(t: { holiday?: string, type: string, isWorkday: boolean }) {
  if (t.holiday) return t.holiday
  if (t.isWorkday && t.type !== 'work') return TYPE_LABELS[t.type]
  return undefined
}

// Hide free days without bookings (weekend); holidays, absences and location days stay visible
const visibleDays = computed(() => days.value.filter(t => t.actual || t.target || dayLabel(t) || t.location))

const todayDate = today()

function hasLabel(t: { actual: number, target: number, date: string, location?: string | null, note?: string | null, holiday?: string, type: string, isWorkday: boolean }) {
  return !!(dayLabel(t) || t.location || (!t.actual && t.target && t.date < todayDate) || t.note)
}

const { data: accountList } = useAccounts()

const accountPosition = (accountId: number) => accountList.value.findIndex(entry => entry.id === accountId)

const locationCounts = computed(() => countWorkLocations(days.value))

const sum = computed(() => {
  const accounts = new Map<number, { accountId: number, name: string, color: string | null, minutes: number }>()
  for (const account of days.value.flatMap(t => t.accounts)) {
    const s = accounts.get(account.accountId) ?? { accountId: account.accountId, name: account.name, color: account.color, minutes: 0 }
    s.minutes += account.minutes
    accounts.set(account.accountId, s)
  }
  return {
    actual: days.value.reduce((s, t) => s + t.actual, 0),
    target: days.value.reduce((s, t) => s + t.target, 0),
    isBreak: days.value.reduce((s, t) => s + t.isBreak, 0),
    accounts: [...accounts.values()].sort((a, b) => accountPosition(a.accountId) - accountPosition(b.accountId)),
  }
})

const time = (min: number | null) => (min == null ? '–' : formatTime(min))

// Durations as h:mm or decimal hours (1:15 -> 1.25); start/end stay clock times
const decimal = useCookie<boolean>('daybreak-month-closing-decimal', { default: () => false, maxAge: 60 * 60 * 24 * 365 })
const duration = (min: number) => (decimal.value ? formatDecimal(min) : formatDuration(min))
</script>

<template>
  <!-- Month total -->
  <div class="grid grid-cols-3 gap-px overflow-hidden rounded-xl border bg-border">
    <div class="bg-background p-4">
      <div class="text-sm text-muted-foreground">
        Gebucht
      </div>
      <div class="font-mono text-2xl font-medium tabular-nums">
        {{ duration(sum.actual) }}
      </div>
    </div>
    <div class="bg-background p-4">
      <div class="text-sm text-muted-foreground">
        Soll
      </div>
      <div class="font-mono text-2xl font-medium text-muted-foreground tabular-nums">
        {{ duration(sum.target) }}
      </div>
    </div>
    <div class="bg-background p-4">
      <div class="text-sm text-muted-foreground">
        Differenz
      </div>
      <div class="font-mono text-2xl font-medium tabular-nums" :class="sum.actual - sum.target >= 0 ? 'text-positive' : 'text-negative'">
        {{ formatBalance(sum.actual - sum.target, duration) }}
      </div>
    </div>
  </div>

  <div class="flex flex-wrap items-center justify-between gap-3">
    <span class="font-mono text-[13px] text-muted-foreground tabular-nums">
      Pausen <span class="text-foreground">{{ duration(sum.isBreak) }}</span>
      · {{ workLocationLabels.home }} <span class="text-foreground">{{ locationCounts.home }}</span>
      · {{ workLocationLabels.office }} <span class="text-foreground">{{ locationCounts.office }}</span>
    </span>
    <div class="inline-flex gap-0.5 rounded-md border bg-raised p-[3px]" role="group" aria-label="Darstellung der Dauer">
      <button
        type="button"
        class="h-[30px] rounded-[6px] px-3 text-[13px] font-medium transition-colors"
        :class="decimal ? 'text-muted-foreground hover:text-foreground' : 'bg-primary/12 text-primary'"
        :aria-pressed="!decimal"
        @click="decimal = false"
      >
        h:mm
      </button>
      <button
        type="button"
        class="h-[30px] rounded-[6px] px-3 text-[13px] font-medium transition-colors"
        :class="decimal ? 'bg-primary/12 text-primary' : 'text-muted-foreground hover:text-foreground'"
        :aria-pressed="decimal"
        @click="decimal = true"
      >
        Dezimal
      </button>
    </div>
  </div>

  <section class="@container min-w-0 overflow-hidden rounded-xl border bg-background text-sm">
    <div class="grid min-h-9 grid-cols-[9rem_7.5rem_5rem_minmax(0,1fr)_7rem] items-center gap-3 border-b bg-card px-4 text-xs text-muted-foreground">
      <span>Tag</span><span>Start – Ende</span><span class="text-right">Pause</span><span /><span class="text-right">Ist / Soll</span>
    </div>

    <div
      v-for="t in visibleDays"
      :key="t.date"
      class="grid min-h-11 content-center gap-1 border-b px-4 py-2.5 last:border-b-0 hover:bg-raised"
      :class="{ 'opacity-60': t.date > todayDate }"
    >
      <div class="grid grid-cols-[9rem_7.5rem_5rem_minmax(0,1fr)_7rem] items-baseline gap-x-3 gap-y-1">
        <NuxtLink :to="t.date === todayDate ? '/' : `/?date=${t.date}`" class="font-medium hover:text-primary">
          {{ format(toDate(t.date), 'EEE d.M.', { locale: de }) }}
        </NuxtLink>
        <span class="font-mono tabular-nums">{{ time(t.start) }} – {{ time(t.end) }}</span>
        <span class="text-right font-mono tabular-nums">{{ t.start == null ? '–' : duration(t.isBreak) }}</span>
        <span
          v-if="hasLabel(t)"
          class="col-span-4 col-start-2 row-start-2 flex min-w-0 flex-wrap items-baseline gap-2 @min-[44.5rem]:col-span-1 @min-[44.5rem]:col-start-4 @min-[44.5rem]:row-start-1"
        >
          <Badge v-if="dayLabel(t)" variant="secondary">{{ dayLabel(t) }}</Badge>
          <Badge v-if="t.location" variant="outline">{{ workLocationLabels[t.location] }}</Badge>
          <span v-if="!t.actual && t.target && t.date < todayDate" class="text-xs text-negative">keine Buchung</span>
          <span v-if="t.note" class="truncate text-xs text-muted-foreground">{{ t.note }}</span>
        </span>
        <span class="col-start-5 row-start-1 text-right font-mono tabular-nums">
          {{ duration(t.actual) }}<span class="text-muted-foreground"> / {{ duration(t.target) }}</span>
        </span>
      </div>

      <div
        v-for="account in t.accounts"
        :key="account.accountId"
        class="grid grid-cols-[9rem_7.5rem_5rem_minmax(0,1fr)_7rem] items-baseline gap-3 text-[13px] text-muted-foreground"
      >
        <span class="col-span-2 flex min-w-0 items-center gap-2 pl-3 text-foreground">
          <span class="size-2 shrink-0 rounded-full" :class="accountColorClasses(account.color).dot" />
          <span class="truncate">{{ account.name }}</span>
        </span>
        <span class="text-right font-mono text-foreground tabular-nums">{{ duration(account.minutes) }}</span>
        <span class="col-span-2 min-w-0 truncate" :title="account.labels.join(', ')">{{ account.labels.join(', ') }}</span>
      </div>
    </div>

    <!-- Month total per account -->
    <div v-if="sum.accounts.length" class="grid gap-1 border-t bg-card px-4 py-2.5">
      <span class="text-xs text-muted-foreground">Monat je Konto</span>
      <div v-for="account in sum.accounts" :key="account.accountId" class="grid grid-cols-[9rem_7.5rem_5rem_minmax(0,1fr)_7rem] items-baseline gap-3">
        <span class="col-span-2 flex min-w-0 items-center gap-2 pl-3">
          <span class="size-2 shrink-0 rounded-full" :class="accountColorClasses(account.color).dot" />
          <span class="truncate">{{ account.name }}</span>
        </span>
        <span class="text-right font-mono font-medium tabular-nums">{{ duration(account.minutes) }}</span>
      </div>
    </div>
  </section>
</template>
