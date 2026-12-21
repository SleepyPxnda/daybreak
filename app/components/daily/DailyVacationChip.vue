<script setup lang="ts">
import { format } from 'date-fns'
import { de } from 'date-fns/locale'
import { Palmtree } from '@lucide/vue'

const { data } = useFetch('/api/vacation/next', { key: 'next-vacation' })
const vacation = computed(() => data.value?.vacation ?? null)

const f = (d: string) => format(toDate(d), 'EEE d.M.', { locale: de })

const text = computed(() => {
  const u = vacation.value
  if (!u) return 'Kein Urlaub geplant'
  if (u.running) return `Im Urlaub bis ${f(u.to)}`
  if (u.daysUntil === 1) return `Urlaub ab morgen · ${f(u.from)}`
  return `Urlaub in ${u.daysUntil} Tagen · ab ${f(u.from)}`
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
