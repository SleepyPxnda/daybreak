<script setup lang="ts">
import { appVersionReleaseUrl, formatAppVersion } from '#shared/utils/version'

const props = defineProps<{ repo: string }>()

const config = useRuntimeConfig()
const text = formatAppVersion(config.public.appVersion, config.public.appCommit)
const href = appVersionReleaseUrl(props.repo, config.public.appVersion)
</script>

<template>
  <a
    v-if="href"
    :href="href"
    target="_blank"
    rel="noopener noreferrer"
    class="block rounded-sm px-2 font-mono text-[13px] text-muted-foreground outline-none transition-colors hover:text-primary focus-visible:text-primary focus-visible:ring-3 focus-visible:ring-ring/50"
  >
    {{ text }}
  </a>
  <span v-else class="block px-2 font-mono text-[13px] text-muted-foreground">
    {{ text }}
  </span>
</template>
