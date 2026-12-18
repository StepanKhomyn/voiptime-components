<template>
  <div class="vt-flow__controls">
    <button
      v-for="button in buttons"
      :key="button.action"
      :aria-label="t(button.label)"
      :title="t(button.label)"
      type="button"
      @click="emit('action', button.action)"
    >
      <VIcon :name="button.icon" height="16" width="16" />
    </button>
  </div>
</template>

<script lang="ts" setup>
  import { computed } from 'vue';
  import VIcon from '../../icon/VIcon.vue';
  import type { IconName } from '../../icon/icons';
  import { useI18n } from '@/locales/useI18n';
  import { LOCALE_KEYS } from '@/locales/types';

  export type FlowControlAction = 'zoom-in' | 'zoom-out' | 'fit' | 'layout';

  const props = defineProps<{ readonly: boolean }>();
  const emit = defineEmits<{ (e: 'action', action: FlowControlAction): void }>();

  const { t } = useI18n();

  const ALL: { action: FlowControlAction; icon: IconName; label: LOCALE_KEYS }[] = [
    { action: 'zoom-in', icon: 'actions_add', label: LOCALE_KEYS.FLOW_ZOOM_IN },
    { action: 'zoom-out', icon: 'actions_minus', label: LOCALE_KEYS.FLOW_ZOOM_OUT },
    { action: 'fit', icon: 'widget_resize', label: LOCALE_KEYS.FLOW_FIT },
    { action: 'layout', icon: 'table_node_tree', label: LOCALE_KEYS.FLOW_LAYOUT },
  ];
  const buttons = computed(() => ALL.filter(b => b.action !== 'layout' || !props.readonly));
</script>
