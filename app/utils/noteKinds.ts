import type { Component } from 'vue'
import { Info, Lightbulb, TriangleAlert, Users } from '@lucide/vue'
import type { EntryCategory } from '#shared/utils/entries'
import type { NoteKind } from '#shared/utils/notes'

interface CategoryLook {
  icon: Component
  /** Icon and label text */
  text: string
  /** Subtle surface for chips and the active editor control */
  surface: string
  /** Left rail of a task page section */
  rail: string
  selected: string
}

// The one definition of how a note kind or entry category looks. The colors mark the category only, never a status.
// Full class names so Tailwind finds them when scanning.
const LOOKS: Record<EntryCategory, CategoryLook> = {
  meeting: { icon: Users, text: 'text-info', surface: 'bg-info-subtle', rail: 'border-l-info', selected: 'data-[state=on]:bg-info-subtle data-[state=on]:text-info' },
  problem: { icon: TriangleAlert, text: 'text-destructive', surface: 'bg-error-subtle', rail: 'border-l-destructive', selected: 'data-[state=on]:bg-error-subtle data-[state=on]:text-destructive' },
  info: { icon: Info, text: 'text-positive', surface: 'bg-success-subtle', rail: 'border-l-positive', selected: 'data-[state=on]:bg-success-subtle data-[state=on]:text-positive' },
  learned: { icon: Lightbulb, text: 'text-learned', surface: 'bg-learned-subtle', rail: 'border-l-learned', selected: 'data-[state=on]:bg-learned-subtle data-[state=on]:text-learned' },
}

export function categoryLook(category: EntryCategory): CategoryLook {
  return LOOKS[category]
}

export function noteKindLook(kind: NoteKind): CategoryLook {
  return LOOKS[kind]
}
