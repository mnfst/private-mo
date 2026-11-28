<script setup lang="ts">
import { ChevronLeft, Lock, SquarePen } from 'lucide-vue-next';
import { useModeStore } from '../../stores/mode';
import FloatingIconButton from '../shared/FloatingIconButton.vue';
import MascotAvatar from '../shared/MascotAvatar.vue';

defineProps<{ showDevControl: boolean }>();
const emit = defineEmits<{ openChats: []; newChat: []; forcePrivate: [] }>();
const modeStore = useModeStore();
</script>

<template>
  <!-- No solid bar: floating controls over the conversation, with a top fade. -->
  <header class="pointer-events-none absolute inset-x-0 top-0 z-10 pt-header-top">
    <div
      class="absolute inset-x-0 top-0 h-[calc(var(--spacing-header-top)+var(--spacing-header-row)+var(--spacing-screen))] bg-linear-to-b from-chat-bg from-55% to-transparent transition-colors duration-700"
      aria-hidden="true"
    />
    <div class="relative flex h-header-row items-center justify-between px-screen">
      <div class="pointer-events-auto md:invisible">
        <FloatingIconButton label="Chats" @click="emit('openChats')">
          <ChevronLeft class="size-icon" :stroke-width="2.2" />
        </FloatingIconButton>
      </div>

      <div
        class="pointer-events-auto absolute left-1/2 flex h-header-pill-h w-header-pill-w -translate-x-1/2 items-center justify-between rounded-full bg-bubble-bot px-pill-inset shadow-floating transition-colors duration-700"
      >
        <span
          class="block size-header-segment rounded-full shadow-raised"
          :title="modeStore.isPrivate ? 'Private mode' : 'Mo'"
        >
          <MascotAvatar :mode="modeStore.isPrivate ? 'private' : 'default'" />
        </span>
        <button
          type="button"
          aria-label="New chat"
          title="New chat"
          class="flex size-header-segment items-center justify-center rounded-full text-text-placeholder hover:text-primary focus-visible:outline-2 focus-visible:outline-primary"
          @click="emit('newChat')"
        >
          <SquarePen class="size-icon" :stroke-width="1.8" />
        </button>
      </div>

      <!-- Private mode: a plain label right of the pill. -->
      <Transition name="fade">
        <span
          v-if="modeStore.isPrivate"
          class="absolute left-[calc(50%+var(--spacing-header-pill-w)/2+var(--spacing)*2)] flex items-center gap-1.5 whitespace-nowrap text-body font-semibold text-primary"
          role="status"
        >
          <Lock class="size-icon-sm" :stroke-width="2.4" />
          Private chat
        </span>
      </Transition>

      <div class="pointer-events-auto flex min-w-floating justify-end">
        <button
          v-if="showDevControl && !modeStore.isPrivate"
          type="button"
          class="rounded-full px-2 py-1 text-meta text-text-placeholder hover:text-primary"
          @click="emit('forcePrivate')"
        >
          Dev: private
        </button>
      </div>
    </div>
  </header>
</template>
