<script setup lang="ts">
import { CornerDownLeft } from '@lucide/vue'
import { toast } from 'vue-sonner'
import type { QuickInputAssignment } from '#shared/utils/quickInput'
import EntryCategoryIcon from '~/components/entries/EntryCategoryIcon.vue'

// Quick input line on the today page; logic in useQuickInput
const props = defineProps<{ date: string }>()

const { text, result, preview, assignmentText, candidateLabel, running, run } = useQuickInput(() => props.date)

const entryCategory = computed(() => (result.value.type === 'entry' ? result.value.category : null))

const candidates = computed<QuickInputAssignment[]>(() => (result.value.type === 'block' ? result.value.candidates : undefined) ?? [])
const dismissed = ref(false)
const popoverOpen = computed(() => candidates.value.length > 0 && !dismissed.value)
const highlightedIndex = ref(0)

watch(text, () => {
  dismissed.value = false
})
watch(candidates, () => {
  highlightedIndex.value = 0
})

const feedback = computed(() => {
  const current = result.value
  if (current.type === 'error') return { text: current.message, note: null, class: 'text-destructive' }
  if (current.type === 'search') return { text: `Dauer oder Präfix voranstellen, z. B. „1h ${current.text}“ oder „t ${current.text}“ – suchen mit Strg+K`, note: null, class: 'text-muted-foreground' }
  if (preview.value) return { text: preview.value.text, note: preview.value.note ? ` · „${preview.value.note}“` : null, class: '' }
  return null
})

async function chooseCandidate(candidate: QuickInputAssignment) {
  await run(candidate)
}

async function enter() {
  if (popoverOpen.value) {
    await chooseCandidate(candidates.value[highlightedIndex.value]!)
    return
  }
  if (result.value.type === 'search') {
    toast.info('Suchen geht mit Strg+K')
    return
  }
  await run()
}

function moveHighlight(step: number) {
  if (!popoverOpen.value) return
  const count = candidates.value.length
  highlightedIndex.value = (highlightedIndex.value + step + count) % count
}

function escape() {
  if (popoverOpen.value) {
    dismissed.value = true
    return
  }
  text.value = ''
}
</script>

<template>
  <div class="grid gap-2">
    <Label for="quick-input" class="text-[13px] font-normal text-muted-foreground">Schnelleingabe</Label>
    <div class="flex flex-wrap gap-2">
      <Popover :open="popoverOpen" @update:open="(value) => { if (!value) dismissed = true }">
        <PopoverAnchor as-child>
          <div class="relative flex-[1_1_480px]">
            <span class="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 font-mono text-primary">›</span>
            <Input
              id="quick-input"
              v-model="text"
              placeholder="2h PROJ-123 Review · 9:00-10:30 mtg · p 30m · t Todo · tl Langzeit-Todo · w Tim: PR-Review bis fr"
              class="h-11 rounded-md border-line-strong pr-12 pl-7 font-mono text-sm"
              :disabled="running"
              role="combobox"
              :aria-expanded="popoverOpen"
              aria-controls="quick-input-candidates"
              :aria-activedescendant="popoverOpen ? `quick-input-candidate-${highlightedIndex}` : undefined"
              @keydown.enter.prevent="enter"
              @keydown.esc="escape"
              @keydown.down.prevent="moveHighlight(1)"
              @keydown.up.prevent="moveHighlight(-1)"
            />
            <kbd class="pointer-events-none absolute top-1/2 right-3 flex -translate-y-1/2 items-center rounded-sm border px-1.5 text-muted-foreground">
              <CornerDownLeft class="size-3" />
            </kbd>
          </div>
        </PopoverAnchor>
        <PopoverContent
          class="w-(--reka-popover-trigger-width) p-1"
          align="start"
          :side-offset="4"
          @open-auto-focus.prevent
          @close-auto-focus.prevent
        >
          <Command>
            <CommandList id="quick-input-candidates">
              <CommandGroup>
                <CommandItem
                  v-for="(candidate, index) in candidates"
                  :id="`quick-input-candidate-${index}`"
                  :key="index"
                  :value="`candidate-${index}`"
                  :class="index === highlightedIndex ? 'bg-muted text-foreground' : 'data-highlighted:bg-transparent data-highlighted:text-popover-foreground'"
                  :title="assignmentText(candidate)"
                  @select="chooseCandidate(candidate)"
                  @pointermove="highlightedIndex = index"
                >
                  <span class="size-2.5 shrink-0 rounded-full" :class="accountColorClasses(candidateLabel(candidate).color).dot" />
                  <TaskKey v-if="candidateLabel(candidate).key" :value="candidateLabel(candidate).key!" :color="candidateLabel(candidate).color" />
                  <span class="min-w-0 truncate">{{ candidateLabel(candidate).title }}</span>
                </CommandItem>
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
      <!-- Actions next to the field (e.g. same as yesterday, day closing) -->
      <slot />
    </div>

    <p class="h-5 truncate text-[13px] leading-5" :class="feedback?.class" :title="feedback ? `${feedback.text}${feedback.note ?? ''}` : undefined">
      <EntryCategoryIcon v-if="entryCategory" :category="entryCategory" class="mr-1.5 inline size-3.5 align-[-2px]" />
      {{ feedback?.text }}<span v-if="feedback?.note" class="text-muted-foreground">{{ feedback.note }}</span>
    </p>
  </div>
</template>
