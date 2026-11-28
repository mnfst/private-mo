<script setup lang="ts">
import { ChevronDown } from 'lucide-vue-next';
import FloatingIconButton from '../shared/FloatingIconButton.vue';

defineProps<{ visible: boolean }>();
</script>

<template>
  <Transition name="fade">
    <FloatingIconButton v-if="visible" label="Scroll to latest message">
      <ChevronDown class="size-icon" :stroke-width="2.2" />
    </FloatingIconButton>
  </Transition>
</template>
