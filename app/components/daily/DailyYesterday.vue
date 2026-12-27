<script setup lang="ts">
import { format } from 'date-fns'
import { de } from 'date-fns/locale'
import { CircleCheck } from '@lucide/vue'
import type { DailyYesterdayRow } from '#shared/utils/daily'
import { isoToBerlinMinutes } from '#shared/utils/time'
import EntryCategoryIcon from '~/components/entries/EntryCategoryIcon.vue'

const props = defineProps<{ date: string | null, rows: DailyYesterdayRow[] }>()

const taskCount = computed(() => props.rows.filter(row => row.kind !== 'loose').length)

const headerDate = computed(() => (props.date ? format(toDate(props.date), 'EEEE, d.M.', { locale: de }) : ''))
</script>

<template>
  <Card class="gap-0 pb-0">
    <CardHeader>
      <CardTitle class="flex items-baseline justify-between gap-2">
        <span>Gestern <span v-if="date" class="text-sm font-normal text-muted-foreground">· {{ headerDate }}</span></span>
        <span v-if="date" class="text-sm font-normal text-muted-foreground">{{ taskCount }} Aufgabe{{ taskCount === 1 ? '' : 'n' }}</span>
      </CardTitle>
    </CardHeader>
    <CardContent class="grid grid-cols-1 gap-0 px-0">
      <p v-if="!date" class="px-4 py-2 text-sm text-muted-foreground">
        Kein Arbeitstag in den letzten 31 Tagen.
      </p>
      <p v-else-if="!rows.length" class="px-4 py-2 text-sm text-muted-foreground">
        Keine Aktivität.
      </p>
      <div v-for="row in rows" :key="`${row.kind}-${row.id}`" class="border-b px-4 py-2 last:border-b-0">
        <NuxtLink
          v-if="row.kind === 'task'"
          :to="`/tasks/${row.id}`"
          class="flex items-center gap-1.5 text-sm font-medium hover:underline"
        >
          <span class="size-2.5 shrink-0 rounded-full" :class="accountColorClasses(row.accountColor).dot" />
          <TaskKey v-if="row.key" :value="row.key" :color="row.accountColor" />
          <span class="fade-end min-w-0 flex-1">{{ row.title }}</span>
          <Badge v-if="row.closed" variant="outline" class="border-transparent bg-success-subtle text-positive">
            abgeschlossen
          </Badge>
        </NuxtLink>
        <div v-else class="flex items-center gap-1.5 text-sm font-medium">
          <span v-if="row.kind === 'account'" class="size-2.5 shrink-0 rounded-full" :class="accountColorClasses(row.accountColor).dot" />
          <span class="fade-end min-w-0 flex-1">{{ row.title }}</span>
        </div>
        <div v-for="(item, index) in row.items" :key="index" class="mt-1 flex items-start gap-2.5 py-0.5 pl-[22px] text-sm">
          <CircleCheck v-if="item.kind === 'todo'" class="mt-0.5 size-4 shrink-0 text-positive" />
          <template v-else>
            <span class="w-10 shrink-0 font-mono text-[13px] leading-5 text-muted-foreground">{{ formatTime(isoToBerlinMinutes(item.time)) }}</span>
            <EntryCategoryIcon :category="item.category" class="mt-0.5" />
          </template>
          <span class="min-w-0 flex-1 wrap-anywhere">
            {{ item.text }}
            <span v-if="item.kind === 'todo' && item.comment" class="block text-[13px] text-muted-foreground">{{ item.comment }}</span>
          </span>
        </div>
      </div>
    </CardContent>
  </Card>
</template>
