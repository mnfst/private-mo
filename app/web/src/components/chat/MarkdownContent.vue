<script setup lang="ts">
import DOMPurify from 'dompurify';
import { marked } from 'marked';
import { computed } from 'vue';

const props = defineProps<{ content: string }>();

const html = computed(() =>
  DOMPurify.sanitize(marked.parse(props.content, { async: false, gfm: true, breaks: true }) as string),
);
</script>

<template>
  <!-- Sanitized with DOMPurify before rendering. -->
  <div class="prose prose-neutral max-w-none dark:prose-invert" v-html="html" />
</template>
