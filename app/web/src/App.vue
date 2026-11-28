<script setup lang="ts">
import ChatView from './components/chat/ChatView.vue';
import AppSidebar from './components/layout/AppSidebar.vue';
</script>

<template>
  <div class="flex h-full bg-chat-bg text-text-strong transition-colors duration-700">
    <AppSidebar />
    <main class="flex min-w-0 flex-1 flex-col">
      <ChatView />
    </main>
    <router-view />
  </div>
</template>
