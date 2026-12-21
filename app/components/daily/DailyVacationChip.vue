<script setup lang="ts">
import { format } from 'date-fns'
import { de } from 'date-fns/locale'
import { Palmtree } from '@lucide/vue'

const { data } = useFetch('/api/vacation/next', { key: 'next-vacation' })
const vacation = computed(() => data.value?.vacation ?? null)

const formatDay = (date: string) => format(toDate(date), 'EEE d.M.', { locale: de })

const text = computed(() => {
  const next = vacation.value
  if (!next) return 'Kein Urlaub geplant'
  if (next.running) return `Im Urlaub bis ${formatDay(next.to)}`
  if (next.daysUntil === 1) return `Urlaub ab morgen · ${formatDay(next.from)}`
  return `Urlaub in ${next.daysUntil} Tagen · ab ${formatDay(next.from)}`
})
</script>

<template>
  <Badge v-if="vacation" variant="outline" class="h-8 shrink-0 gap-1.5 rounded-full px-3 text-sm font-normal">
    <Palmtree class="size-[18px] text-info" />
    {{ text }}
  </Badge>
  <NuxtLink v-else to="/calendar" class="inline-flex shrink-0">
    <Badge variant="outline" class="h-8 gap-1.5 rounded-full px-3 text-sm font-normal text-muted-foreground">
      <Palmtree class="size-[18px] text-info" />
      {{ text }}
    </Badge>
  </NuxtLink>
</template>
