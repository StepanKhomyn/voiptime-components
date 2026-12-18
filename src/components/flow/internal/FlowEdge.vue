<template>
  <g :class="edgeState" :style="{ '--vt-flow-edge': edge.color }" class="vt-flow__edge">
    <path :d="path.d" class="vt-flow__edge-hit" />
    <path :d="path.d" class="vt-flow__edge-line" />
    <path :d="arrowPath(path.to, 'target')" class="vt-flow__edge-arrow" />
    <path v-if="edge.bidirectional" :d="arrowPath(path.from, 'source')" class="vt-flow__edge-arrow" />
  </g>
</template>

<script lang="ts" setup>
  import { computed } from 'vue';
  import { arrowPath, type EdgePath } from '../geometry';
  import type { VFlowEdge } from '../types';

  const props = defineProps<{
    edge: VFlowEdge;
    path: EdgePath;
    selected: boolean;
    error?: string;
  }>();

  const edgeState = computed(() => ({
    'is-selected': props.selected,
    'is-active': props.edge.active,
    'is-error': !!props.error,
    'is-dashed': props.edge.dashed,
  }));
</script>
