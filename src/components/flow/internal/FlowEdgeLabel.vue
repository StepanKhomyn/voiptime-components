<template>
  <div
    :class="{ 'is-selected': selected, 'is-active': edge.active, 'is-error': !!error }"
    :style="{
      transform: `translate(${position.x}px, ${position.y}px) translate(-50%, -50%)`,
      '--vt-flow-edge': edge.color,
    }"
    :title="title"
    class="vt-flow__label"
  >
    <slot>
      <span v-if="edge.label">{{ edge.label }}</span>
      <span v-if="backLabel">↩ {{ backLabel }}</span>
      <span v-if="error && !edge.label && !backLabel">!</span>
    </slot>
  </div>
</template>

<script lang="ts" setup>
  import { computed } from 'vue';
  import type { VFlowEdge, VFlowPoint } from '../types';

  const props = defineProps<{
    edge: VFlowEdge;
    position: VFlowPoint;
    selected: boolean;
    error?: string;
  }>();

  const backLabel = computed(() => (props.edge.bidirectional ? props.edge.backLabel : undefined));
  const title = computed(() => props.error || [props.edge.label, backLabel.value].filter(Boolean).join('\n'));
</script>
