<script setup lang="ts">
import { ListTodo } from '@lucide/vue'
import { ENTRY_CATEGORIES } from '#shared/utils/entries'

defineProps<{ withTodo?: boolean }>()
const choice = defineModel<string | null>({ required: true })

const ITEM_CLASS = 'h-[34px] grow gap-1.5 bg-raised font-normal focus-visible:ring-inset data-[variant=outline]:border-0'
</script>

<template>
  <ToggleGroup
    type="single"
    variant="outline"
    aria-label="Kategorie"
    :model-value="choice ?? ''"
    class="max-w-full flex-wrap gap-px overflow-hidden rounded-md border border-input bg-border"
    @update:model-value="value => choice = value ? String(value) : null"
  >
    <ToggleGroupItem
      v-for="entry in ENTRY_CATEGORIES"
      :key="entry.category"
      :value="entry.category"
      :class="[ITEM_CLASS, categoryLook(entry.category).selected]"
    >
      <component :is="categoryLook(entry.category).icon" :class="categoryLook(entry.category).text" aria-hidden="true" />
      {{ entry.label }}
    </ToggleGroupItem>
    <ToggleGroupItem v-if="withTodo" value="todo" :class="[ITEM_CLASS, 'data-[state=on]:bg-muted']">
      <ListTodo aria-hidden="true" />
      Todo
    </ToggleGroupItem>
  </ToggleGroup>
</template>
