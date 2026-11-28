<script setup lang="ts">
import { Check, ChevronLeft, ChevronRight, Copy, RefreshCw } from 'lucide-vue-next';
import { computed, ref } from 'vue';
import { useChatStore } from '../../stores/chat';
import type { Message } from '../../types';

/** Copy, regenerate and version arrows. Shown on hover or keyboard focus. */
const props = defineProps<{ message: Message; pinned?: boolean }>();
const chat = useChatStore();
const sibling = computed(() => chat.siblingInfo(props.message));
const copied = ref(false);

async function copy() {
  await navigator.clipboard.writeText(props.message.content);
  copied.value = true;
  setTimeout(() => (copied.value = false), 1200);
}
</script>

<template>
  <div
    class="mt-receipt flex items-center gap-1 text-meta text-text-muted opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100"
    :class="[message.role === 'user' ? 'justify-end self-end' : 'self-start', pinned ? 'max-md:opacity-100' : 'max-md:hidden']"
  >
    <span v-if="sibling.total > 1" class="flex items-center">
      <button
        type="button"
        aria-label="Previous version"
        :disabled="sibling.index === 0"
        class="rounded-full p-1 hover:text-primary disabled:opacity-30"
        @click="chat.switchSibling(message.id, -1)"
      >
        <ChevronLeft class="size-icon-sm" />
      </button>
      {{ sibling.index + 1 }}/{{ sibling.total }}
      <button
        type="button"
        aria-label="Next version"
        :disabled="sibling.index === sibling.total - 1"
        class="rounded-full p-1 hover:text-primary disabled:opacity-30"
        @click="chat.switchSibling(message.id, 1)"
      >
        <ChevronRight class="size-icon-sm" />
      </button>
    </span>
    <button type="button" :aria-label="copied ? 'Copied' : 'Copy'" :title="copied ? 'Copied' : 'Copy'" class="rounded-full p-1 hover:text-primary" @click="copy">
      <component :is="copied ? Check : Copy" class="size-icon-sm" />
    </button>
    <button
      v-if="message.role === 'assistant'"
      type="button"
      aria-label="Regenerate"
      title="Regenerate"
      :disabled="chat.sending"
      class="rounded-full p-1 hover:text-primary disabled:opacity-30"
      @click="chat.regenerate(message.id)"
    >
      <RefreshCw class="size-icon-sm" />
    </button>
  </div>
</template>
