<script setup lang="ts">
import { MessageSquare } from '@lucide/vue'
import type { EntryCategory } from '#shared/utils/entries'
import { entryCategoryLabel } from '#shared/utils/entries'

const props = defineProps<{ category: EntryCategory | null }>()

const label = computed(() => (props.category ? entryCategoryLabel(props.category) : 'Ohne Kategorie'))
</script>

<template>
  <span role="img" :aria-label="label" :title="label" class="inline-flex shrink-0">
    <component
      :is="category ? categoryLook(category).icon : MessageSquare"
      class="size-4"
      :class="category ? categoryLook(category).text : 'text-muted-foreground'"
      aria-hidden="true"
    />
  </span>
</template>
