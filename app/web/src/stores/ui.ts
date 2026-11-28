import { defineStore } from 'pinia';
import { ref } from 'vue';

/** Layout state: the chat list drawer on small screens. */
export const useUiStore = defineStore('ui', () => {
  const sidebarOpen = ref(false);
  return { sidebarOpen };
});
