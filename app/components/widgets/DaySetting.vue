<script setup lang="ts">
import { ChevronDown } from '@lucide/vue'
import type { DayType } from '#shared/utils/target'
import type { WorkLocation } from '#shared/utils/workLocation'
import { allowsWorkLocation, workLocationLabels } from '#shared/utils/workLocation'

const props = defineProps<{
  date: string
  type: DayType
  target: number
  holiday?: string
  isWorkday: boolean
  note: string | null
  location: WorkLocation | null
}>()

const TYPES: { value: DayType, label: string }[] = [
  { value: 'work', label: 'Arbeitstag' },
  { value: 'vacation', label: 'Urlaub' },
  { value: 'half_vacation', label: '½ Urlaub' },
  { value: 'sick', label: 'Krank' },
  { value: 'flex_day', label: 'Gleittag' },
]

const LOCATIONS: { value: 'none' | WorkLocation, label: string }[] = [
  { value: 'none', label: 'Nicht angegeben' },
  { value: 'home', label: workLocationLabels.home },
  { value: 'office', label: workLocationLabels.office },
]

const label = computed(() => {
  if (props.holiday) return props.holiday
  if (!props.isWorkday && props.type === 'work') return 'Frei'
  return TYPES.find(t => t.value === props.type)?.label ?? props.type
})
const locationLabel = computed(() => (props.location ? workLocationLabels[props.location] : null))

const open = ref(false)
const selectedType = ref<DayType>('work')
const selectedLocation = ref<'none' | WorkLocation>('none')
const overrideHours = ref<number | null | undefined>()
const dayNote = ref('')

watch(open, (nowOpen) => {
  if (!nowOpen) return
  selectedType.value = props.type
  selectedLocation.value = props.location ?? 'none'
  overrideHours.value = undefined
  dayNote.value = props.note ?? ''
})

async function save() {
  const ok = await runAction(() => api(`/api/days/${props.date}`, {
    method: 'PUT',
    body: {
      type: selectedType.value,
      targetOverride: overrideHours.value == null ? null : snapToGrid(overrideHours.value * 60),
      note: dayNote.value || null,
      location: selectedLocation.value === 'none' ? null : selectedLocation.value,
    },
  }), DAY_KEYS)
  if (ok) open.value = false
}
</script>

<template>
  <Popover v-model:open="open">
    <PopoverTrigger as-child>
      <Button variant="outline">
        {{ label }}<template v-if="locationLabel"> · {{ locationLabel }}</template> · Soll <span class="font-mono">{{ formatDuration(target) }}</span>
        <ChevronDown />
      </Button>
    </PopoverTrigger>
    <PopoverContent class="w-72">
      <form class="grid gap-3" @submit.prevent="save">
        <div class="grid gap-2">
          <Label>Tagestyp</Label>
          <Select v-model="selectedType">
            <SelectTrigger class="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem v-for="t in TYPES" :key="t.value" :value="t.value">
                {{ t.label }}
              </SelectItem>
            </SelectContent>
          </Select>
          <p v-if="holiday || !isWorkday" class="text-xs text-muted-foreground">
            Kein regulärer Arbeitstag – Abwesenheiten zählen hier nicht.
          </p>
        </div>
        <div class="grid gap-2">
          <Label>Arbeitsort</Label>
          <Select v-model="selectedLocation" :disabled="!allowsWorkLocation(selectedType)">
            <SelectTrigger class="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem v-for="l in LOCATIONS" :key="l.value" :value="l.value">
                {{ l.label }}
              </SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div class="grid gap-2">
          <Label for="target-override">Soll abweichend (Stunden, optional)</Label>
          <NumberInput id="target-override" v-model="overrideHours" :min="0" :max="24" :step="0.25" placeholder="z. B. 4" class="w-36" />
        </div>
        <div class="grid gap-2">
          <Label for="day-note">Notiz</Label>
          <Input id="day-note" v-model="dayNote" />
        </div>
        <Button type="submit">
          Übernehmen
        </Button>
      </form>
    </PopoverContent>
  </Popover>
</template>
