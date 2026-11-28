<script setup lang="ts">
import { Check, CheckCheck } from 'lucide-vue-next';

/** Under the last user message only: "sent" while Mo works, "read" once Mo answered. */
defineProps<{ status: 'sent' | 'read' }>();
</script>

<template>
  <p class="mt-receipt flex items-center justify-end gap-2 self-end text-meta text-text-muted" role="status">
    {{ status }}
    <component :is="status === 'read' ? CheckCheck : Check" class="size-icon-sm text-icon-grey" :stroke-width="1.8" />
  </p>
</template>
