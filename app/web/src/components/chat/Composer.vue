<script setup lang="ts">
import { ArrowUp, Square } from 'lucide-vue-next';
import { nextTick, ref, watch } from 'vue';
import { useChatStore } from '../../stores/chat';
import { useModeStore } from '../../stores/mode';

const chat = useChatStore();
const modeStore = useModeStore();
const text = ref('');
const box = ref<HTMLTextAreaElement | null>(null);

/** The field grows up to 5 lines of message text. */
function resize() {
  const el = box.value;
  if (!el) return;
  const style = getComputedStyle(el);
  const max = parseFloat(style.lineHeight) * 5 + parseFloat(style.paddingTop) + parseFloat(style.paddingBottom) + 2;
  el.style.height = 'auto';
  el.style.height = `${Math.min(el.scrollHeight + 2, max)}px`;
}

async function submit() {
  const value = text.value;
  if (!value.trim() || chat.sending) return;
  text.value = '';
  await nextTick();
  resize();
  await chat.send(value);
}

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
    e.preventDefault();
    void submit();
  }
}

// After "stop", the text goes back in the input.
watch(
  () => chat.draft,
  async (value) => {
    if (!value) return;
    text.value = value;
    chat.draft = '';
    await nextTick();
    resize();
    box.value?.focus();
  },
);
</script>

<template>
  <!-- Sits on the ambient gradient. -->
  <form
    class="relative bg-linear-to-b from-transparent via-chat-bg via-30% to-composer-bottom px-screen pt-bubble-y pb-[max(var(--spacing-bubble-y),env(safe-area-inset-bottom))] transition-colors duration-700"
    @submit.prevent="submit"
  >
    <div class="pointer-events-none absolute inset-0 bg-linear-to-tr from-composer-hint to-transparent to-60%" aria-hidden="true" />
    <div class="relative mx-auto flex w-full max-w-column items-end gap-1">
      <textarea
        ref="box"
        v-model="text"
        rows="1"
        aria-label="Message"
        class="min-h-field flex-1 resize-none rounded-field border border-field-border bg-field-bg px-screen py-[calc((var(--spacing-field)-var(--text-message--line-height))/2-var(--spacing-hairline))] text-message text-text-strong outline-none transition-colors duration-700 placeholder:text-text-placeholder focus:border-primary"
        :placeholder="modeStore.isPrivate ? 'Private message' : 'Your message'"
        @input="resize"
        @keydown="onKeydown"
      />
      <span class="flex h-field w-side-button shrink-0 items-center justify-center">
        <button
          v-if="chat.sending"
          type="button"
          aria-label="Stop"
          title="Stop"
          class="flex size-send items-center justify-center rounded-full bg-primary text-text-on-primary hover:opacity-90"
          @click="chat.stop()"
        >
          <Square class="size-stop-icon" fill="currentColor" :stroke-width="0" />
        </button>
        <button
          v-else
          type="submit"
          aria-label="Send"
          title="Send"
          :disabled="!text.trim()"
          class="flex size-send items-center justify-center rounded-full bg-primary text-text-on-primary transition-opacity hover:opacity-90 disabled:opacity-35"
        >
          <ArrowUp class="size-icon" :stroke-width="3" />
        </button>
      </span>
    </div>
  </form>
</template>
