<script setup lang="ts">
// Comment popover for AC2 (ticking a step) and AC4 (editing a done step's comment).
// The parent decides what "save" (with the final comment) and "discard" (closed via Esc/outside) mean.
const props = defineProps<{ open: boolean, initialComment?: string | null }>()
const emit = defineEmits<{
  'update:open': [boolean]
  'save': [comment: string | null]
  'discard': []
}>()

const comment = ref('')
watch(() => props.open, (nowOpen) => {
  if (nowOpen) comment.value = props.initialComment ?? ''
})

const committing = ref(false)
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
      <Label for="step-comment-textarea">Was hast du gemacht?</Label>
      <Textarea id="step-comment-textarea" v-model="comment" rows="2" maxlength="280" @keydown="keydown" />
      <p class="text-xs text-muted-foreground">Enter speichert · Esc ohne Kommentar</p>
    </PopoverContent>
  </Popover>
</template>
