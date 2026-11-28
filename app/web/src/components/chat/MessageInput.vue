<script setup lang="ts">
import { nextTick, ref, watch } from 'vue';
import { useChatStore } from '../../stores/chat';
import { useModeStore } from '../../stores/mode';

const chat = useChatStore();
const modeStore = useModeStore();
const text = ref('');
const box = ref<HTMLTextAreaElement | null>(null);

function resize() {
  const el = box.value;
  if (!el) return;
  el.style.height = 'auto';
  el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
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
  <form class="mx-auto w-full max-w-3xl px-4 pb-4" @submit.prevent="submit">
    <div
      class="flex items-end gap-2 rounded-2xl border border-neutral-300 bg-white p-2 transition-colors duration-700 dark:border-neutral-700 dark:bg-neutral-900"
    >
      <textarea
        ref="box"
        v-model="text"
        rows="1"
        class="max-h-[200px] flex-1 resize-none bg-transparent px-2 py-1.5 text-sm outline-none placeholder:text-neutral-500"
        :placeholder="modeStore.isPrivate ? 'Private message' : 'Send a message'"
        @input="resize"
        @keydown="onKeydown"
      />
      <button
        v-if="chat.sending"
        type="button"
        class="rounded-xl bg-neutral-900 px-3 py-1.5 text-sm text-white dark:bg-white dark:text-neutral-900"
        @click="chat.stop()"
      >
        Stop
      </button>
      <button
        v-else
        type="submit"
        :disabled="!text.trim()"
        class="rounded-xl bg-neutral-900 px-3 py-1.5 text-sm text-white disabled:opacity-30 dark:bg-white dark:text-neutral-900"
      >
        Send
      </button>
    </div>
  </form>
</template>
