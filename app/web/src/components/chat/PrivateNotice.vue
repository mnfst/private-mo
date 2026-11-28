<script setup lang="ts">
import IncognitoIcon from '../shared/IncognitoIcon.vue';

/** System line in the conversation, like WhatsApp's "X added Y": smaller than a bubble, always visible. */
defineProps<{ fromStart: boolean }>();
</script>

<template>
  <p
    role="status"
    class="mx-auto flex max-w-bubble-max items-center gap-1.5 rounded-full bg-surface-tint px-bubble-x py-1 text-center text-meta text-text-muted transition-colors duration-700"
  >
    <IncognitoIcon class="size-icon-sm shrink-0 text-primary" />
    {{ fromStart ? 'Private chat. Nothing here is saved.' : 'The conversation moved to a private chat.' }}
  </p>
</template>
