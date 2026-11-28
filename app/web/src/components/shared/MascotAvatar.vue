<script setup lang="ts">
import defaultFull from '../../assets/mascot/mo-default.png';
import defaultHead from '../../assets/mascot/mo-default-head.png';
import privateFull from '../../assets/mascot/mo-private.png';
import privateHead from '../../assets/mascot/mo-private-head.png';

/**
 * The only component that renders Mo.
 * mode "private": the conversation runs on the zero data retention model.
 * variant "head": round avatar. "full": full-body artwork.
 */
const props = withDefaults(defineProps<{ mode?: 'default' | 'private'; variant?: 'head' | 'full' }>(), {
  mode: 'default',
  variant: 'head',
});

const art = {
  default: { head: defaultHead, full: defaultFull },
  private: { head: privateHead, full: privateFull },
};
</script>

<template>
  <img
    v-if="props.variant === 'full'"
    :src="art[props.mode].full"
    :alt="props.mode === 'private' ? 'Mo, private mode' : 'Mo'"
    class="size-full object-contain"
    draggable="false"
  />
  <span v-else class="block size-full overflow-hidden rounded-full bg-mascot-bg">
    <img
      :src="art[props.mode].head"
      :alt="props.mode === 'private' ? 'Mo, private mode' : 'Mo'"
      class="size-full object-cover"
      draggable="false"
    />
  </span>
</template>
