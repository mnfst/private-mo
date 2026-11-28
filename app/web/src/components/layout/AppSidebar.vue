<script setup lang="ts">
import { computed, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { groupByDate } from '../../lib/dates';
import { useChatStore } from '../../stores/chat';
import { useChatListStore } from '../../stores/chatList';

const router = useRouter();
const chat = useChatStore();
const list = useChatListStore();

const groups = computed(() => groupByDate(list.items));

onMounted(() => list.refresh());

async function newChat() {
  chat.newChat();
  await router.push('/');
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
  <aside
    class="flex w-64 shrink-0 flex-col border-r border-neutral-200 bg-neutral-50 p-3 transition-colors duration-700 dark:border-neutral-800 dark:bg-neutral-900"
  >
    <button
      class="rounded-lg px-3 py-2 text-left text-sm font-medium hover:bg-neutral-200 dark:hover:bg-neutral-800"
      @click="newChat"
    >
      New chat
    </button>

    <nav class="mt-3 flex-1 overflow-y-auto" @scroll="onScroll">
      <p v-if="!list.items.length" class="px-3 py-2 text-xs text-neutral-500">No saved chats yet.</p>
      <section v-for="group in groups" :key="group.label" class="mb-3">
        <h2 class="px-3 py-1 text-xs font-medium text-neutral-500">{{ group.label }}</h2>
        <div
          v-for="item in group.items"
          :key="item.id"
          class="group flex items-center rounded-lg hover:bg-neutral-200 dark:hover:bg-neutral-800"
          :class="{ 'bg-neutral-200 dark:bg-neutral-800': chat.chatId === item.id }"
        >
          <router-link :to="`/c/${item.id}`" class="min-w-0 flex-1 truncate px-3 py-2 text-sm">
            {{ item.title }}
          </router-link>
          <span class="hidden pr-2 group-hover:flex">
            <button class="px-1 text-xs text-neutral-500 hover:text-neutral-900 dark:hover:text-white" title="Rename" @click="rename(item.id, item.title)">
              Edit
            </button>
            <button class="px-1 text-xs text-neutral-500 hover:text-red-500" title="Delete" @click="remove(item.id)">
              Delete
            </button>
          </span>
        </div>
      </section>
    </nav>
  </aside>
</template>
