<script setup lang="ts">
import { MoreHorizontal, Pencil, Trash2 } from '@lucide/vue'

const emit = defineEmits<{ edit: [], remove: [] }>()
</script>

<template>
  <DropdownMenu>
    <DropdownMenuTrigger as-child>
      <Button size="icon-sm" variant="ghost" class="-my-1 shrink-0 text-muted-foreground" aria-label="Mehr">
        <MoreHorizontal />
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end">
      <DropdownMenuItem @click="emit('edit')">
        <Pencil /> Bearbeiten
      </DropdownMenuItem>
      <DropdownMenuItem variant="destructive" @click="emit('remove')">
        <Trash2 /> Löschen
      </DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>
</template>
