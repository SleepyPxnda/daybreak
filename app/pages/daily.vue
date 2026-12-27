<script setup lang="ts">
import { format } from 'date-fns'
import { de } from 'date-fns/locale'
import DailyYesterday from '~/components/daily/DailyYesterday.vue'
import DailyToday from '~/components/daily/DailyToday.vue'
import DailyUpcoming from '~/components/daily/DailyUpcoming.vue'
import DailyNote from '~/components/daily/DailyNote.vue'
import DailyVacationChip from '~/components/daily/DailyVacationChip.vue'

useHead({ title: 'Daily · daybreak' })

const todayDate = useToday()
const { data } = useDaily()

watch(todayDate, () => refreshNuxtData(DAILY_KEYS))
</script>

<template>
  <div class="grid gap-6">
    <div class="flex flex-wrap items-end justify-between gap-3">
      <div>
        <p class="text-sm text-muted-foreground">
          {{ format(toDate(todayDate), 'EEEE, d. MMMM', { locale: de }) }}
        </p>
        <h1 class="mt-0.5 text-2xl font-semibold tracking-tight">
          Daily
        </h1>
      </div>
      <DailyVacationChip />
    </div>

    <div v-if="data" class="grid gap-6 lg:grid-cols-2">
      <DailyYesterday :date="data.yesterday?.date ?? null" :rows="data.yesterday?.rows ?? []" />
      <DailyToday :plan="data.plan" :open-task-todos="data.openTaskTodos" :todos="data.todos" />
    </div>

    <DailyUpcoming v-if="data" :days="data.upcoming" />

    <DailyNote v-if="data" :note="data.note" />
  </div>
</template>
