<script setup lang="ts">
import { nextTick, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { useChatStore } from '../../stores/chat';
import { useModeStore } from '../../stores/mode';
import MessageInput from './MessageInput.vue';
import MessageItem from './MessageItem.vue';

const route = useRoute();
const chat = useChatStore();
const modeStore = useModeStore();
const scroller = ref<HTMLElement | null>(null);

// Hidden dev control: force the private mode before the gateway is ready.
const showDevControl = import.meta.env.DEV || new URLSearchParams(location.search).has('dev');

// The URL drives the chat, as in Open WebUI. After a first message, chatId already matches and nothing reloads.
watch(
  () => route.params.id,
  async (id) => {
    // Before the router resolves the first route there is no match yet. Acting now would wipe a restored session.
    if (!route.matched.length) return;
    if (typeof id === 'string') {
      if (chat.chatId !== id) await chat.loadChat(id);
    } else if (chat.chatId && !chat.chatId.startsWith('private:')) {
      chat.newChat();
    }
  },
  { immediate: true },
);

watch(
  () => [chat.messages.length, chat.sending],
  async () => {
    await nextTick();
    scroller.value?.scrollTo({ top: scroller.value.scrollHeight, behavior: 'smooth' });
  },
);
</script>

<template>
  <header
    class="flex items-center justify-between border-b border-neutral-200 px-4 py-3 transition-colors duration-700 dark:border-neutral-800"
  >
    <h1 class="truncate text-sm font-medium">{{ chat.title }}</h1>
    <div class="flex items-center gap-2">
      <span
        v-if="modeStore.isPrivate"
        class="rounded-full bg-violet-500/20 px-3 py-1 text-xs font-medium text-violet-300"
      >
        Private
      </span>
      <button
        v-if="modeStore.isPrivate"
        class="rounded-lg border border-neutral-700 px-3 py-1 text-xs hover:bg-neutral-800"
        @click="chat.leavePrivateMode()"
      >
        Leave private mode
      </button>
      <button
        v-else-if="showDevControl"
        class="rounded-lg border border-dashed border-neutral-400 px-3 py-1 text-xs text-neutral-500"
        @click="modeStore.enterPrivate()"
      >
        Dev: force private
      </button>
    </div>
  </header>

  <Transition name="fade">
    <p
      v-if="chat.notice"
      role="status"
      class="mx-auto mt-3 rounded-full bg-neutral-100 px-4 py-1.5 text-xs text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300"
    >
      {{ chat.notice }}
    </p>
  </Transition>

  <div ref="scroller" class="flex-1 overflow-y-auto">
    <div v-if="!chat.messages.length" class="flex h-full flex-col items-center justify-center gap-2 px-4 text-center">
      <p class="text-lg font-medium">{{ modeStore.isPrivate ? 'This conversation is private' : 'How can I help?' }}</p>
      <p v-if="modeStore.isPrivate" class="max-w-sm text-sm text-neutral-500">
        Nothing here is saved. It disappears when you close this tab.
      </p>
    </div>
    <MessageItem v-for="m in chat.messages" :key="m.id" :message="m" />
  </div>

  <MessageInput />
</template>
