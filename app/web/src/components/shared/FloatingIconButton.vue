<script setup lang="ts">
/** 38px white rounded square with the soft floating shadow. */
defineProps<{ label: string }>();
</script>

<template>
  <button
    type="button"
    :aria-label="label"
    :title="label"
    class="flex size-floating shrink-0 items-center justify-center rounded-icon-button bg-bubble-bot text-icon-grey shadow-floating transition-[opacity,background-color] duration-200 hover:opacity-80 active:opacity-60 focus-visible:outline-2 focus-visible:outline-primary"
  >
    <slot />
  </button>
</template>
