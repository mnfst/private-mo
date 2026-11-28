<script setup lang="ts">
import BotBubble from './BotBubble.vue';
</script>

<template>
  <BotBubble aria-live="polite" aria-label="Mo is typing">
    <span class="flex h-[var(--text-message--line-height)] items-center gap-1 px-1">
      <span
        v-for="i in 3"
        :key="i"
        class="size-typing-dot animate-typing rounded-full bg-text-placeholder"
        :style="{ animationDelay: `calc(var(--typing-step) * ${i - 1})` }"
      />
    </span>
  </BotBubble>
</template>
