<script setup lang="ts">
import { computed, ref } from 'vue';
import { useChatStore } from '../../stores/chat';
import type { Message } from '../../types';
import MarkdownContent from './MarkdownContent.vue';

const props = defineProps<{ message: Message }>();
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
  <div class="group mx-auto w-full max-w-3xl px-4 py-3" :data-role="message.role">
    <div v-if="message.role === 'user'" class="flex justify-end">
      <div class="max-w-[85%] whitespace-pre-wrap rounded-2xl bg-neutral-100 px-4 py-2 text-sm transition-colors duration-700 dark:bg-neutral-800">
        {{ message.content }}
      </div>
    </div>

    <div v-else>
      <p v-if="!message.done" class="flex items-center gap-1 text-sm text-neutral-500" aria-live="polite">
        Thinking
        <span class="inline-flex gap-0.5">
          <span class="h-1 w-1 animate-bounce rounded-full bg-current" />
          <span class="h-1 w-1 animate-bounce rounded-full bg-current [animation-delay:150ms]" />
          <span class="h-1 w-1 animate-bounce rounded-full bg-current [animation-delay:300ms]" />
        </span>
      </p>
      <p v-else-if="message.error" class="text-sm text-red-500">{{ message.error }}</p>
      <MarkdownContent v-else :content="message.content" />
    </div>

    <div
      v-if="message.done"
      class="mt-1 flex items-center gap-2 text-xs text-neutral-500 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100"
      :class="message.role === 'user' ? 'justify-end' : ''"
    >
      <span v-if="sibling.total > 1" class="flex items-center gap-1">
        <button :disabled="sibling.index === 0" class="disabled:opacity-30" @click="chat.switchSibling(message.id, -1)">‹</button>
        {{ sibling.index + 1 }}/{{ sibling.total }}
        <button :disabled="sibling.index === sibling.total - 1" class="disabled:opacity-30" @click="chat.switchSibling(message.id, 1)">›</button>
      </span>
      <button class="hover:text-neutral-900 dark:hover:text-white" @click="copy">{{ copied ? 'Copied' : 'Copy' }}</button>
      <button
        v-if="message.role === 'assistant'"
        :disabled="chat.sending"
        class="hover:text-neutral-900 disabled:opacity-30 dark:hover:text-white"
        @click="chat.regenerate(message.id)"
      >
        Regenerate
      </button>
    </div>
  </div>
</template>
