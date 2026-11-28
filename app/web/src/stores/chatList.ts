import { defineStore } from 'pinia';
import { ref } from 'vue';
import { api } from '../lib/api';
import type { ChatListItem } from '../types';

/** Sidebar history. Paginated like Open WebUI: page 1 on refresh, more on scroll. */
export const useChatListStore = defineStore('chatList', () => {
  const items = ref<ChatListItem[]>([]);
  const page = ref(1);
  const allLoaded = ref(false);
  const loading = ref(false);
  let generation = 0;

  async function refresh() {
    const current = ++generation;
    const res = await api.listChats(1);
    if (current !== generation) return; // a newer refresh won
    items.value = res.items;
    page.value = 1;
    allLoaded.value = res.items.length < res.pageSize;
  }

  async function loadMore() {
    if (loading.value || allLoaded.value) return;
    loading.value = true;
    const current = generation;
    try {
      const res = await api.listChats(page.value + 1);
      if (current !== generation) return;
      const known = new Set(items.value.map((i) => i.id));
      items.value.push(...res.items.filter((i) => !known.has(i.id)));
      page.value += 1;
      if (res.items.length < res.pageSize) allLoaded.value = true;
    } finally {
      loading.value = false;
    }
  }

  async function rename(id: string, title: string) {
    await api.renameChat(id, title);
    const item = items.value.find((i) => i.id === id);
    if (item) item.title = title;
  }

  async function remove(id: string) {
    await api.deleteChat(id);
    items.value = items.value.filter((i) => i.id !== id);
  }

  return { items, allLoaded, loading, refresh, loadMore, rename, remove };
});
