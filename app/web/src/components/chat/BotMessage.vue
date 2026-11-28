<script setup lang="ts">
import { marked } from 'marked';
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import MarkdownContent from './MarkdownContent.vue';
import BotBubble from './BotBubble.vue';

/** One bot answer as short bubbles: each top-level markdown block gets its own bubble. */
const props = defineProps<{ content: string; animate?: boolean }>();

const blocks = computed(() =>
  marked
    .lexer(props.content, { gfm: true })
    .filter((t) => t.type !== 'space')
    .map((t) => t.raw.trim())
    .filter(Boolean),
);

// New answers reveal their bubbles one by one, 400ms apart. History shows them all at once.
const STAGGER = 400;
const shown = ref(props.animate ? 1 : Number.POSITIVE_INFINITY);
let timer: ReturnType<typeof setInterval> | undefined;

onMounted(() => {
  if (!props.animate) return;
  timer = setInterval(() => {
    shown.value += 1;
    if (shown.value >= blocks.value.length) clearInterval(timer);
  }, STAGGER);
});
onBeforeUnmount(() => clearInterval(timer));
</script>

<template>
  <div class="flex flex-col items-start gap-bubble-gap">
    <BotBubble v-for="(block, i) in blocks.slice(0, shown)" :key="i" :class="{ 'animate-reveal': animate }">
      <MarkdownContent :content="block" />
    </BotBubble>
  </div>
</template>
