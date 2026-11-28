<script setup lang="ts">
defineProps<{ content: string }>();
</script>

<template>
  <div
    class="max-w-bubble-max self-end whitespace-pre-wrap break-words rounded-bubble-user bg-bubble-user px-bubble-x py-bubble-y text-message text-text-on-primary transition-colors duration-700"
  >
    {{ content }}
  </div>
</template>
