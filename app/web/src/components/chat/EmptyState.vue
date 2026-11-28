<script setup lang="ts">
import { useModeStore } from '../../stores/mode';
import MascotAvatar from '../shared/MascotAvatar.vue';

const modeStore = useModeStore();
</script>

<template>
  <div class="flex flex-1 flex-col items-center justify-center px-screen pb-group-gap text-center">
    <div class="size-hero-mascot">
      <MascotAvatar variant="full" :mode="modeStore.isPrivate ? 'private' : 'default'" />
    </div>
    <p class="mt-2 text-hero font-bold text-text-strong">
      {{ modeStore.isPrivate ? 'This conversation is private' : 'How can I help?' }}
    </p>
    <p class="mt-2 max-w-sm text-body text-text-subtle">
      {{
        modeStore.isPrivate
          ? 'Nothing here is saved. It disappears when you close this tab.'
          : 'Ask me anything. Health questions stay private.'
      }}
    </p>
  </div>
</template>
