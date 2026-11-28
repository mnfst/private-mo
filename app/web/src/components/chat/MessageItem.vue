<script setup lang="ts">
import { computed } from 'vue';
import { useChatStore } from '../../stores/chat';
import type { Message } from '../../types';
import BotMessage from './BotMessage.vue';
import MessageActions from './MessageActions.vue';
import ReadReceipt from './ReadReceipt.vue';
import TypingIndicator from './TypingIndicator.vue';
import UserMessage from './UserMessage.vue';
import BotBubble from './BotBubble.vue';

const props = defineProps<{ message: Message; receipt?: 'sent' | 'read'; latest?: boolean }>();
// An answer that arrives while this view is open reveals its bubbles one by one.
const arrivedLive = !props.message.done;
const chat = useChatStore();
const hasVersions = computed(() => chat.siblingInfo(props.message).total > 1);
</script>

<template>
  <div class="group flex flex-col" :data-role="message.role">
    <template v-if="message.role === 'user'">
      <UserMessage :content="message.content" />
      <ReadReceipt v-if="receipt" :status="receipt" />
    </template>

    <template v-else>
      <TypingIndicator v-if="!message.done" />
      <BotBubble v-else-if="message.error" class="text-danger" role="alert">{{ message.error }}</BotBubble>
      <BotMessage v-else :content="message.content" :animate="arrivedLive" />
    </template>

    <!-- User messages only get actions when they have versions to switch between. -->
    <MessageActions
      v-if="message.done && !message.error && (message.role === 'assistant' || hasVersions)"
      :message="message"
      :pinned="latest"
    />
  </div>
</template>
