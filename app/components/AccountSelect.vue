<script setup lang="ts">
defineOptions({ inheritAttrs: false })

const accountId = defineModel<number | null>({ required: true })

const { data: accounts } = useAccounts()

const selection = computed({
  get: () => (accountId.value === null ? '' : String(accountId.value)),
  set: (value: string) => { accountId.value = value ? Number(value) : null },
})
const options = computed(() => accounts.value.filter(account => account.status === 'active' || account.id === accountId.value))
const selectedAccount = computed(() => options.value.find(account => account.id === accountId.value))
</script>

<template>
  <Select v-model="selection">
    <SelectTrigger aria-label="Konto" :title="selectedAccount?.name" v-bind="$attrs">
      <SelectValue placeholder="Konto wählen" class="min-w-0 flex-1 contain-inline-size !flex items-center gap-2">
        <template v-if="selectedAccount">
          <span class="size-2.5 shrink-0 rounded-full" :class="accountColorClasses(selectedAccount.color).dot" />
          <span class="fade-end min-w-0 flex-1 text-left">{{ selectedAccount.name }}</span>
        </template>
      </SelectValue>
    </SelectTrigger>
    <SelectContent position="popper" align="start" class="max-w-[min(36rem,calc(100vw-2rem))]">
      <SelectGroup>
        <SelectItem v-for="account in options" :key="account.id" :value="String(account.id)" :title="account.name" class="*:[span]:last:min-w-0">
          <span class="size-2.5 shrink-0 rounded-full" :class="accountColorClasses(account.color).dot" />
          <span class="min-w-0 truncate">{{ account.name }}</span>
        </SelectItem>
      </SelectGroup>
    </SelectContent>
  </Select>
</template>
