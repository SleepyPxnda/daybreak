<script setup lang="ts">
import { format } from 'date-fns'
import { de } from 'date-fns/locale'
import type { AccountMonthsSummary, AccountSegment } from '#shared/utils/statistics'

// Card "Konten": share of booked work minutes per account, month by month
const props = defineProps<{ from: string, to: string, mode: 'month' | 'year' | 'custom' }>()

const EMPTY_SUMMARY: AccountMonthsSummary = { totalMinutes: 0, segments: [], months: [] }

const includeArchived = ref(true)

const { data: summary } = useFetch('/api/statistics/account-months', {
  key: 'statistics-account-months',
  query: {
    from: toRef(props, 'from'),
    to: toRef(props, 'to'),
    mode: toRef(props, 'mode'),
    includeArchived,
  },
  default: () => EMPTY_SUMMARY,
})

const openTooltip = ref<string | null>(null)
function tooltipKey(month: string, segmentKey: string): string {
  return `${month}:${segmentKey}`
}
function toggleTooltip(key: string) {
  openTooltip.value = openTooltip.value === key ? null : key
}
function setTooltipOpen(key: string, open: boolean) {
  if (open) openTooltip.value = key
  else if (openTooltip.value === key) openTooltip.value = null
}

const segmentByKey = computed(() => new Map(summary.value.segments.map(segment => [segment.key, segment])))

function segmentClasses(segment: AccountSegment): string {
  if (segment.kind === 'account') return accountColorClasses(segment.color).dot
  if (segment.kind === 'other') return 'bg-muted-foreground/50'
  return 'border border-dashed border-line-strong'
}

function formatPercent(share: number): string {
  return `${Math.round(share * 100)} %`
}

function monthLabel(month: string): string {
  return format(toDate(`${month}-01`), 'MMM yy', { locale: de })
}

function tooltipText(segment: AccountSegment, part: { minutes: number, share: number }): string {
  return `${segment.name} · ${formatDuration(part.minutes)} h · ${formatPercent(part.share)}`
}
</script>

<template>
  <Card class="lg:col-span-2">
    <CardHeader class="flex flex-row items-center justify-between gap-3">
      <CardTitle>Konten</CardTitle>
      <div class="flex items-center gap-2">
        <Switch id="account-months-archived" v-model="includeArchived" size="sm" />
        <Label for="account-months-archived" class="text-xs font-normal text-muted-foreground">Archivierte einbeziehen</Label>
      </div>
    </CardHeader>
    <CardContent class="grid gap-4">
      <p v-if="!summary.totalMinutes" class="text-sm text-muted-foreground">
        Windstill – in diesem Zeitraum ist nichts gebucht.
      </p>
      <template v-else>
        <TooltipProvider :delay-duration="150">
          <div class="grid gap-1.5">
            <div
              v-for="row in summary.months"
              :key="row.month"
              class="grid grid-cols-[3.5rem_minmax(0,1fr)_3.5rem] items-center gap-2 text-[13px]"
            >
              <span class="text-muted-foreground">{{ monthLabel(row.month) }}</span>
              <span class="flex h-3 min-w-0 overflow-hidden rounded-full bg-muted">
                <template v-for="part in row.parts" :key="part.segmentKey">
                  <Tooltip
                    v-if="part.minutes > 0"
                    :open="openTooltip === tooltipKey(row.month, part.segmentKey)"
                    disable-closing-trigger
                    @update:open="setTooltipOpen(tooltipKey(row.month, part.segmentKey), $event)"
                  >
                    <TooltipTrigger as-child>
                      <button
                        type="button"
                        class="h-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
                        :class="segmentClasses(segmentByKey.get(part.segmentKey)!)"
                        :style="{ width: `${part.share * 100}%` }"
                        :aria-label="tooltipText(segmentByKey.get(part.segmentKey)!, part)"
                        @click="toggleTooltip(tooltipKey(row.month, part.segmentKey))"
                      />
                    </TooltipTrigger>
                    <TooltipContent>
                      {{ tooltipText(segmentByKey.get(part.segmentKey)!, part) }}
                    </TooltipContent>
                  </Tooltip>
                </template>
              </span>
              <span class="text-right font-mono tabular-nums">{{ formatDuration(row.totalMinutes) }}</span>
            </div>
          </div>
        </TooltipProvider>

        <div class="grid gap-1.5 border-t pt-3 text-[13px] text-muted-foreground">
          <div v-for="segment in summary.segments" :key="segment.key" class="grid grid-cols-[0.625rem_minmax(0,1fr)_3.5rem_2.5rem] items-center gap-2">
            <span class="size-2.5 shrink-0 rounded-full" :class="segmentClasses(segment)" />
            <span class="truncate" :title="segment.name">{{ segment.name }}</span>
            <span class="text-right font-mono tabular-nums">{{ formatDuration(segment.minutes) }}</span>
            <span class="text-right font-mono tabular-nums">{{ formatPercent(segment.share) }}</span>
          </div>
        </div>
      </template>
    </CardContent>
  </Card>
</template>
