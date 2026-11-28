<script setup lang="ts">
import { ref } from 'vue';
import { useModeStore } from '../../stores/mode';

const emit = defineEmits<{ leavePrivate: [] }>();
const modeStore = useModeStore();
const expanded = ref(false);
</script>

<template>
  <div class="rounded-banner bg-surface-tint px-banner-x py-banner-y text-meta text-text-default transition-colors duration-700">
    <template v-if="modeStore.isPrivate">
      This conversation is private. Nothing is saved, and it disappears when you close this tab.
      <button type="button" class="font-semibold text-primary hover:underline" @click="emit('leavePrivate')">
        Leave private mode
      </button>
    </template>
    <template v-else>
      Mo is an AI that can make mistakes. Health topics switch to private mode automatically.
      <span v-if="expanded">
        Private turns go to a zero data retention model and are never stored on our servers.
      </span>
      <button
        v-else
        type="button"
        class="font-semibold text-primary hover:underline"
        :aria-expanded="expanded"
        @click="expanded = true"
      >
        Learn more
      </button>
    </template>
  </div>
</template>
