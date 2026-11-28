<script setup lang="ts">
/** White, left-aligned bubble. No tail, no shadow, no avatar. */
</script>

<template>
  <div
    class="max-w-bubble-max self-start rounded-bubble bg-bubble-bot px-bubble-x py-bubble-y text-message text-text-strong transition-colors duration-700"
  >
    <slot />
  </div>
</template>
