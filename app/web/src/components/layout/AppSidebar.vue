<script setup lang="ts">
import { Lock, Pencil, SquarePen, Trash2, X } from 'lucide-vue-next';
import { computed, onMounted, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { groupByDate } from '../../lib/dates';
import { useChatStore } from '../../stores/chat';
import { useChatListStore } from '../../stores/chatList';
import { useModeStore } from '../../stores/mode';
import { useUiStore } from '../../stores/ui';

const router = useRouter();
const route = useRoute();
const chat = useChatStore();
const list = useChatListStore();
const ui = useUiStore();
const modeStore = useModeStore();

const groups = computed(() => groupByDate(list.items));

onMounted(() => list.refresh());
// On small screens the drawer closes once a chat is picked.
watch(() => route.fullPath, () => (ui.sidebarOpen = false));

async function newChat() {
  chat.newChat();
  ui.sidebarOpen = false;
  await router.push('/');
}

/** Starts an empty chat already in private mode: nothing from it is stored. */
async function newPrivateChat() {
  await newChat();
  modeStore.enterPrivate();
}

async function rename(id: string, current: string) {
  const title = window.prompt('Rename chat', current)?.trim();
  if (title) await list.rename(id, title);
  if (title && chat.chatId === id) chat.title = title;
}

async function remove(id: string) {
  if (!window.confirm('Delete this chat?')) return;
  await list.remove(id);
  if (chat.chatId === id) await newChat();
}

function onScroll(e: Event) {
  const el = e.target as HTMLElement;
  if (el.scrollTop + el.clientHeight >= el.scrollHeight - 80) void list.loadMore();
}
</script>

<template>
  <Transition name="fade">
    <div
      v-if="ui.sidebarOpen"
      class="fixed inset-0 z-20 bg-text-strong/20 md:hidden"
      aria-hidden="true"
      @click="ui.sidebarOpen = false"
    />
  </Transition>

  <aside
    class="fixed inset-y-0 left-0 z-30 flex w-sidebar flex-col bg-bubble-bot px-bubble-x pt-bubble-y transition-[transform,background-color] duration-300 md:static md:translate-x-0 md:bg-transparent"
    :class="ui.sidebarOpen ? 'translate-x-0 shadow-floating' : '-translate-x-full'"
    aria-label="Chats"
  >
    <div class="flex h-floating items-center justify-end md:hidden">
      <button
        type="button"
        aria-label="Close chats"
        class="flex size-floating items-center justify-center rounded-icon-button text-icon-grey hover:text-primary"
        @click="ui.sidebarOpen = false"
      >
        <X class="size-icon" />
      </button>
    </div>

    <div class="flex h-header-row items-center gap-2">
      <button
        type="button"
        class="flex h-floating flex-1 items-center justify-center gap-1.5 rounded-icon-button bg-bubble-bot text-body font-semibold text-primary shadow-floating transition-opacity hover:opacity-80 dark:bg-surface-tint"
        @click="newChat"
      >
        <SquarePen class="size-icon-sm" :stroke-width="2.2" />
        New chat
      </button>
      <button
        type="button"
        title="New private chat: nothing is saved"
        aria-label="New private chat"
        class="flex h-floating flex-1 items-center justify-center gap-1.5 rounded-icon-button bg-primary-dark text-body font-semibold text-text-on-primary shadow-floating transition-opacity hover:opacity-90"
        @click="newPrivateChat"
      >
        <Lock class="size-icon-sm" :stroke-width="2.4" />
        Private
      </button>
    </div>

    <nav class="mt-bubble-y flex-1 overflow-y-auto pb-screen" @scroll="onScroll">
      <p v-if="!list.items.length" class="px-bubble-x py-2 text-meta text-text-placeholder">No saved chats yet.</p>
      <section v-for="group in groups" :key="group.label" class="mb-bubble-y">
        <h2 class="px-bubble-x py-1 text-meta font-semibold text-text-placeholder">{{ group.label }}</h2>
        <div
          v-for="item in group.items"
          :key="item.id"
          class="group flex items-center rounded-icon-button transition-colors hover:bg-surface-tint"
          :class="chat.chatId === item.id ? 'bg-surface-tint text-primary' : 'text-text-default'"
        >
          <router-link :to="`/c/${item.id}`" class="min-w-0 flex-1 truncate px-bubble-x py-2 text-body">
            {{ item.title }}
          </router-link>
          <span class="hidden pr-1 group-hover:flex group-focus-within:flex">
            <button
              type="button"
              aria-label="Rename"
              title="Rename"
              class="rounded-full p-1.5 text-text-placeholder hover:text-primary"
              @click="rename(item.id, item.title)"
            >
              <Pencil class="size-icon-sm" />
            </button>
            <button
              type="button"
              aria-label="Delete"
              title="Delete"
              class="rounded-full p-1.5 text-text-placeholder hover:text-danger"
              @click="remove(item.id)"
            >
              <Trash2 class="size-icon-sm" />
            </button>
          </span>
        </div>
      </section>
    </nav>
  </aside>
</template>
