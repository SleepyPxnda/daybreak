<script setup lang="ts">
const props = defineProps<{ open: boolean, initialComment?: string | null }>()
const emit = defineEmits<{
  'update:open': [boolean]
  'save': [comment: string | null]
  'discard': []
}>()

const textareaId = useId()
const comment = ref('')
const committing = ref(false)
watch(() => props.open, (nowOpen) => {
  if (!nowOpen) return
  comment.value = props.initialComment ?? ''
  committing.value = false
})

function submit() {
  committing.value = true
  emit('save', comment.value.trim() || null)
  emit('update:open', false)
}

function handleOpenChange(nowOpen: boolean) {
  if (!nowOpen && !committing.value) emit('discard')
  committing.value = false
  emit('update:open', nowOpen)
}

function keydown(e: KeyboardEvent) {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault()
    submit()
  }
}
</script>

<template>
  <Popover :open="open" @update:open="handleOpenChange">
    <PopoverAnchor as-child>
      <slot />
    </PopoverAnchor>
    <PopoverContent class="w-72" @open-auto-focus.prevent="($event.target as HTMLElement).querySelector('textarea')?.focus()">
      <Label :for="textareaId">Was hast du gemacht?</Label>
      <Textarea :id="textareaId" v-model="comment" rows="2" maxlength="280" @keydown="keydown" />
      <p class="text-xs text-muted-foreground">
        Enter speichert · Esc ohne Kommentar
      </p>
    </PopoverContent>
  </Popover>
</template>
