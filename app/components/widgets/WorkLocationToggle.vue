<script setup lang="ts">
import { Building2, House } from '@lucide/vue'
import type { DayType } from '#shared/utils/target'
import type { WorkLocation } from '#shared/utils/workLocation'
import { allowsWorkLocation, nextWorkLocation, workLocationLabels } from '#shared/utils/workLocation'

const props = defineProps<{
  date: string
  location: WorkLocation | null
  type: DayType
  note: string | null
  targetOverride: number | null
  compact?: boolean
}>()

const SEGMENTS: { value: WorkLocation, icon: typeof House, tint: string }[] = [
  { value: 'home', icon: House, tint: 'data-[state=on]:bg-account-lavender/20 data-[state=on]:ring-1 data-[state=on]:ring-account-lavender data-[state=on]:[&_svg]:text-account-lavender' },
  { value: 'office', icon: Building2, tint: 'data-[state=on]:bg-account-sage/20 data-[state=on]:ring-1 data-[state=on]:ring-account-sage data-[state=on]:[&_svg]:text-account-sage' },
]

const disabled = computed(() => !allowsWorkLocation(props.type))
const shownLocation = ref(props.location)
const rejected = ref(false)
watch(() => props.location, (location) => {
  shownLocation.value = location
})
watch(() => props.date, () => {
  rejected.value = false
})
const activeLocation = computed(() => (disabled.value ? null : shownLocation.value))

async function select(clicked: WorkLocation) {
  if (disabled.value) return
  const next = nextWorkLocation(shownLocation.value, clicked)
  const previous = shownLocation.value
  shownLocation.value = next
  const result = await runAction(() => api(`/api/days/${props.date}`, {
    method: 'PUT',
    body: {
      type: props.type,
      targetOverride: props.targetOverride,
      note: props.note,
      location: next,
    },
  }), DAY_KEYS)
  if (!result) shownLocation.value = previous
  rejected.value = !result
}
</script>

<template>
  <ToggleGroup
    type="single"
    :model-value="activeLocation ?? ''"
    :disabled="disabled"
    :aria-invalid="rejected || undefined"
    :class="[
      'inline-flex overflow-hidden rounded-md border bg-background dark:border-input dark:bg-raised aria-invalid:border-destructive dark:aria-invalid:border-destructive',
      compact ? 'h-8' : 'h-9',
    ]"
  >
    <ToggleGroupItem
      v-for="(segment, index) in SEGMENTS"
      :key="segment.value"
      :value="segment.value"
      :aria-label="workLocationLabels[segment.value]"
      :title="workLocationLabels[segment.value]"
      :class="[
        'flex h-full items-center justify-center gap-1.5 whitespace-nowrap text-sm font-medium text-foreground outline-none ring-inset transition-colors hover:bg-accent focus-visible:z-10 focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50',
        compact ? 'px-2' : 'px-3',
        index > 0 && 'border-l border-border dark:border-input',
        segment.tint,
      ]"
      @click="select(segment.value)"
    >
      <component :is="segment.icon" class="size-4 shrink-0" />
      <span v-if="!compact">{{ workLocationLabels[segment.value] }}</span>
    </ToggleGroupItem>
  </ToggleGroup>
</template>
