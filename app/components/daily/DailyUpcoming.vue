<script setup lang="ts">
import { format } from 'date-fns'
import { de } from 'date-fns/locale'
import { ArrowRight, Bell, Clock } from '@lucide/vue'
import type { DailyUpcomingAbsence, DailyUpcomingDay } from '#shared/utils/daily'
import { formatTime, toDate } from '#shared/utils/time'
import type { TodoRow } from '~/composables/useTodos'

defineProps<{ days: DailyUpcomingDay<TodoRow>[] }>()

const MAX_TODO_LINES = 2

const ABSENCE_LABEL: Record<DailyUpcomingAbsence, string> = {
  vacation: 'Urlaub',
  half_vacation: '½ Urlaub',
  flex_day: 'Gleittag',
  sick: 'Krank',
}

function shortDate(date: string): string {
  return format(toDate(date), 'EEEEEE d.', { locale: de })
}

function fullDate(date: string): string {
  return format(toDate(date), 'EEEE, d. MMMM', { locale: de })
}

function meetingsText(count: number): string {
  return count === 1 ? '1 Termin' : `${count} Termine`
}
</script>

<template>
  <Card class="gap-0 pb-0">
    <CardHeader>
      <CardTitle>Kommende Tage</CardTitle>
    </CardHeader>
    <CardContent class="px-4 pb-4">
      <div class="grid grid-cols-[repeat(auto-fill,minmax(8.25rem,1fr))] gap-2">
        <Popover v-for="day in days" :key="day.date">
          <PopoverTrigger as-child>
            <button
              type="button"
              class="grid min-h-23 content-start gap-1 rounded-lg border p-2.5 text-left text-sm transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
              :class="[
                day.holiday ? 'border-transparent bg-raised' : day.absence ? 'border-transparent bg-primary/12' : 'hover:border-line-strong',
                'data-[state=open]:border-primary',
              ]"
            >
              <span class="font-mono text-xs text-muted-foreground">{{ shortDate(day.date) }}</span>
              <span v-if="day.holiday" class="truncate font-medium">{{ day.holiday }}</span>
              <span v-else-if="day.absence" class="truncate font-medium text-primary">{{ ABSENCE_LABEL[day.absence] }}</span>
              <span v-if="day.meetings.length" class="text-xs text-muted-foreground">{{ meetingsText(day.meetings.length) }}</span>
              <span v-for="todoItem in day.todos.slice(0, MAX_TODO_LINES)" :key="todoItem.id" class="flex min-w-0 items-center gap-1.5 text-xs">
                <Bell v-if="todoItem.kind === 'reminder'" class="size-3.5 shrink-0 text-muted-foreground" />
                <Clock v-else class="size-3.5 shrink-0 text-warning" />
                <span class="min-w-0 flex-1 truncate">{{ todoItem.text }}</span>
              </span>
              <span v-if="day.todos.length > MAX_TODO_LINES" class="text-xs text-muted-foreground">+ {{ day.todos.length - MAX_TODO_LINES }}</span>
              <span v-if="!day.holiday && !day.absence && !day.meetings.length && !day.todos.length" class="text-muted-foreground">–</span>
            </button>
          </PopoverTrigger>
          <PopoverContent align="start" class="w-72">
            <p class="font-medium">
              {{ fullDate(day.date) }}
            </p>
            <template v-if="day.meetings.length">
              <p class="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                Termine
              </p>
              <p v-for="(meeting, index) in day.meetings" :key="index" class="flex items-center gap-2.5 text-sm">
                <span class="w-10 shrink-0 font-mono text-[13px] text-muted-foreground">{{ formatTime(meeting.start) }}</span>
                <span class="min-w-0 flex-1 truncate">{{ meeting.title }}</span>
              </p>
            </template>
            <template v-if="day.todos.length">
              <p class="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                Fällig
              </p>
              <p v-for="todoItem in day.todos" :key="todoItem.id" class="flex items-center gap-2.5 text-sm">
                <Bell v-if="todoItem.kind === 'reminder'" class="size-4 shrink-0 text-muted-foreground" />
                <Clock v-else class="size-4 shrink-0 text-warning" />
                <span class="min-w-0 flex-1 wrap-anywhere">
                  {{ todoItem.text }}<span v-if="todoItem.kind === 'waiting_for' && todoItem.person" class="text-muted-foreground"> · {{ todoItem.person }}</span>
                </span>
              </p>
            </template>
            <div class="-mx-2.5 flex justify-end border-t px-2.5 pt-2">
              <Button variant="ghost" size="sm" as-child>
                <NuxtLink :to="`/?date=${day.date}`">
                  Tag öffnen
                  <ArrowRight />
                </NuxtLink>
              </Button>
            </div>
          </PopoverContent>
        </Popover>
      </div>
    </CardContent>
  </Card>
</template>
