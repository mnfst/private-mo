import { defineStore } from 'pinia';
import { computed, ref, watch } from 'vue';

export type Mode = 'normal' | 'private';

/** Session mode. Private turns are never sent to the server for storage. */
export const useModeStore = defineStore('mode', () => {
  const mode = ref<Mode>('normal');
  const isPrivate = computed(() => mode.value === 'private');

  // The dark theme is the private mode theme.
  watch(
    mode,
    (value) => document.documentElement.classList.toggle('dark', value === 'private'),
    { immediate: true },
  );

  function enterPrivate() {
    mode.value = 'private';
  }
  function leavePrivate() {
    mode.value = 'normal';
  }

  return { mode, isPrivate, enterPrivate, leavePrivate };
});
