<template>
  <div
    ref="el"
    :aria-invalid="!!error || undefined"
    :aria-label="node.title || node.id"
    :class="{
      'is-selected': selected,
      'is-active': node.active,
      'is-error': !!error,
      'is-warning': !error && !!warning,
      'is-dragging': dragging,
      'is-target': target === 'valid',
      'is-forbidden': target === 'forbidden',
      'is-locked': readonly || node.draggable === false,
    }"
    :data-flow-id="node.id"
    :style="{
      width: `${width}px`,
      transform: `translate(${node.x}px, ${node.y}px)`,
      '--vt-flow-color': node.color,
    }"
    :title="error || warning"
    class="vt-flow__node"
    role="button"
    tabindex="0"
  >
    <slot>
      <div class="vt-flow__card">
        <span v-if="node.icon" class="vt-flow__icon"><VIcon :name="node.icon" height="18" width="18" /></span>
        <div class="vt-flow__text">
          <div v-if="node.subtitle" class="vt-flow__subtitle">{{ node.subtitle }}</div>
          <div class="vt-flow__title">{{ node.title || node.id }}</div>
          <div v-if="node.description" class="vt-flow__description">{{ node.description }}</div>
        </div>
      </div>
    </slot>

    <span v-if="error || warning" aria-hidden="true" class="vt-flow__badge">!</span>
    <span v-if="node.input !== false" class="vt-flow__port vt-flow__port--in" />
    <span
      v-if="node.output !== false"
      :title="readonly ? undefined : t(LOCALE_KEYS.FLOW_CONNECT)"
      class="vt-flow__port vt-flow__port--out"
      @click.stop
      @pointerdown.stop="emit('connect-start', $event)"
    />
  </div>
</template>

<script lang="ts" setup>
  import { onBeforeUnmount, onMounted, ref } from 'vue';
  import VIcon from '../../icon/VIcon.vue';
  import { useI18n } from '@/locales/useI18n';
  import { LOCALE_KEYS } from '@/locales/types';
  import type { VFlowNode } from '../types';

  defineProps<{
    node: VFlowNode;
    width: number;
    selected: boolean;
    dragging: boolean;
    readonly: boolean;
    /** Вузол під курсором, коли ведуть новий зв'язок */
    target?: 'valid' | 'forbidden';
    error?: string;
    warning?: string;
  }>();

  const emit = defineEmits<{
    (e: 'resize', height: number): void;
    (e: 'connect-start', event: PointerEvent): void;
  }>();

  const { t } = useI18n();
  const el = ref<HTMLElement | null>(null);
  let observer: ResizeObserver | null = null;

  // 0 — вузол у прихованій вкладці, справжню висоту отримаємо згодом
  const measure = () => el.value?.offsetHeight && emit('resize', el.value.offsetHeight);

  onMounted(() => {
    measure();
    observer = new ResizeObserver(measure);
    observer.observe(el.value!);
  });
  onBeforeUnmount(() => observer?.disconnect());
</script>
