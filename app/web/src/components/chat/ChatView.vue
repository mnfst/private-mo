<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useChatStore } from '../../stores/chat';
import { useModeStore } from '../../stores/mode';
import { useUiStore } from '../../stores/ui';
import ChatHeader from './ChatHeader.vue';
import Composer from './Composer.vue';
import DisclaimerBanner from './DisclaimerBanner.vue';
import EmptyState from './EmptyState.vue';
import MessageItem from './MessageItem.vue';
import PrivateNotice from './PrivateNotice.vue';
import ScrollToBottomButton from './ScrollToBottomButton.vue';

const route = useRoute();
const router = useRouter();
const chat = useChatStore();
const modeStore = useModeStore();
const ui = useUiStore();
const scroller = ref<HTMLElement | null>(null);
const content = ref<HTMLElement | null>(null);
const atBottom = ref(true);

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

/** Last user message: the only one that carries a read receipt. */
const receipt = computed(() => {
  const list = chat.messages;
  for (let i = list.length - 1; i >= 0; i--) {
    if (list[i].role !== 'user') continue;
    const reply = list[i + 1];
    return { id: list[i].id, status: reply?.done && !reply.error ? ('read' as const) : ('sent' as const) };
  }
  return null;
});

/** The first user message of the private part of the thread: the notice sits under it. */
const privateTurnId = computed(() => {
  const list = chat.messages;
  for (let i = 0; i < list.length; i++) {
    const m = list[i];
    if (m.role === 'user' && m.private && !(i > 0 && list[i - 1].private)) return m.id;
  }
  return null;
});

/** The newest answer keeps its actions visible on touch screens. */
const latestAnswerId = computed(() => [...chat.messages].reverse().find((m) => m.role === 'assistant')?.id);

function scrollToBottom(behavior: ScrollBehavior = 'smooth') {
  scroller.value?.scrollTo({ top: scroller.value.scrollHeight, behavior });
}

function onScroll() {
  const el = scroller.value;
  if (!el) return;
  atBottom.value = el.scrollHeight - (el.scrollTop + el.clientHeight) < 48;
}

// A new message, or a bubble revealed, grows the content: follow it while the user is at the bottom.
let observer: ResizeObserver | undefined;
onMounted(() => {
  observer = new ResizeObserver(() => atBottom.value && scrollToBottom());
  if (content.value) observer.observe(content.value);
});
onBeforeUnmount(() => observer?.disconnect());

// Sending always brings the conversation back to the newest message.
watch(
  () => chat.messages.length,
  async () => {
    atBottom.value = true;
    await nextTick();
    scrollToBottom();
  },
);

async function newChat() {
  chat.newChat();
  await router.push('/');
}
</script>

<template>
  <div class="relative flex min-h-0 flex-1 flex-col">
    <ChatHeader
      @open-chats="ui.sidebarOpen = true"
      @new-chat="newChat"
    />

    <div ref="scroller" class="flex-1 overflow-y-auto" @scroll="onScroll">
      <div
        ref="content"
        class="mx-auto flex min-h-full w-full max-w-column flex-col px-screen pt-[calc(var(--spacing-header-top)+var(--spacing-header-row)+var(--spacing-header-gap))] pb-group-gap"
      >
        <DisclaimerBanner @leave-private="chat.leavePrivateMode()" />

        <Transition name="fade">
          <p
            v-if="chat.notice && !modeStore.isPrivate"
            role="status"
            class="mx-auto mt-group-gap rounded-full bg-surface-tint px-banner-x py-1.5 text-center text-meta text-text-default"
          >
            {{ chat.notice }}
          </p>
        </Transition>

        <EmptyState v-if="!chat.messages.length" />
        <div v-else class="mt-header-gap flex flex-col gap-group-gap">
          <template v-for="(m, i) in chat.messages" :key="m.id">
            <MessageItem
              :message="m"
              :receipt="receipt?.id === m.id ? receipt.status : undefined"
              :latest="m.id === latestAnswerId"
            />
            <!-- Stays in the thread under the message that made the conversation private. -->
            <PrivateNotice v-if="privateTurnId === m.id" :from-start="i === 0" />
          </template>
        </div>
      </div>
    </div>

    <div class="pointer-events-none absolute right-bubble-x bottom-[calc(var(--spacing-field)+var(--spacing-bubble-y)*2+var(--spacing-scroll-gap))] z-10">
      <ScrollToBottomButton class="pointer-events-auto" :visible="!atBottom" @click="scrollToBottom()" />
    </div>

    <Composer />
  </div>
</template>
