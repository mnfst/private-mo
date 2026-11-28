<script setup lang="ts">
import ChatView from './components/chat/ChatView.vue';
import AppSidebar from './components/layout/AppSidebar.vue';
</script>

<template>
  <div class="flex h-full bg-white text-neutral-900 transition-colors duration-700 dark:bg-neutral-950 dark:text-neutral-100">
    <AppSidebar />
    <main class="flex min-w-0 flex-1 flex-col">
      <ChatView />
    </main>
    <router-view />
  </div>
</template>
