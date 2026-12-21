<script setup lang="ts">
import { format } from 'date-fns'
import { useDebounceFn } from '@vueuse/core'

const props = defineProps<{ note: { id: number, title: string, content: string, updatedAt: string } | null }>()

const content = ref('')
const saving = ref(false)
const savedNote = ref<{ id: number, title: string, updatedAt: string } | null>(null)
let lastSaved = ''
let saveAgain = false

function copyFromProps() {
  content.value = props.note?.content ?? ''
  savedNote.value = props.note ? { id: props.note.id, title: props.note.title, updatedAt: props.note.updatedAt } : null
  lastSaved = content.value
}

watch(() => props.note, () => {
  if (content.value === lastSaved) copyFromProps()
}, { immediate: true })

async function save() {
  if (saving.value) {
    saveAgain = true
    return
  }
  if (content.value === lastSaved) return
  saving.value = true
  const sent = content.value
  const saved = await runAction(() => api<{ id: number, title: string, content: string, updatedAt: string }>(
    '/api/daily/note', { method: 'PUT', body: { content: sent } },
  ), [...DAILY_KEYS, ...NOTE_KEYS])
  saving.value = false
  if (saved) {
    lastSaved = saved.content
    savedNote.value = { id: saved.id, title: saved.title, updatedAt: saved.updatedAt }
  }
  if (saveAgain) {
    saveAgain = false
    if (content.value !== sent) await save()
  }
}

const saveDebounced = useDebounceFn(save, 800)

watch(content, () => {
  if (content.value !== lastSaved) saveDebounced()
})

const statusText = computed(() => {
  if (saving.value) return 'Speichert …'
  return savedNote.value ? `Gespeichert · ${format(new Date(savedNote.value.updatedAt), 'HH:mm')}` : ''
})
</script>

<template>
  <Card class="gap-0 pb-0">
    <CardHeader>
      <CardTitle>Daily-Notiz</CardTitle>
    </CardHeader>
    <CardContent class="grid gap-1.5 px-4 pb-4">
      <Textarea v-model="content" rows="4" class="min-h-24" placeholder="Was willst du im Daily sagen?" @blur="save" />
      <p class="h-5 text-xs text-muted-foreground">
        {{ statusText }}
        <template v-if="!saving && savedNote">
          · in <NuxtLink :to="`/notes?id=${savedNote.id}`" class="underline decoration-line-strong underline-offset-3 hover:decoration-foreground">Notizen</NuxtLink> als „{{ savedNote.title }}“
        </template>
      </p>
    </CardContent>
  </Card>
</template>
