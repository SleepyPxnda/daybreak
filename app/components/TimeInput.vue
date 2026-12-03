<script setup lang="ts">
// Time input on the 15-minute grid, value in minutes since midnight
import { formatTime, resolveTypedTime } from '#shared/utils/time'

const minutes = defineModel<number>({ required: true })

const text = ref(formatTime(minutes.value))

watch(minutes, (value) => {
  text.value = formatTime(value)
})

function onInput(value: string | number) {
  text.value = String(value)
  const resolved = resolveTypedTime(text.value, false)
  if (resolved !== undefined) minutes.value = resolved
}

function commit() {
  const resolved = resolveTypedTime(text.value, true)
  if (resolved === undefined) {
    text.value = formatTime(minutes.value)
    return
  }
  minutes.value = resolved
  text.value = formatTime(resolved)
}
</script>

<template>
  <!-- wide enough for "HH:MM" plus the browser's clock icon (w-28 clipped it) -->
  <Input
    :model-value="text"
    type="time"
    step="900"
    class="h-9 w-36 rounded-md font-mono"
    @update:model-value="onInput"
    @blur="commit"
    @keydown.enter="commit"
  />
</template>
