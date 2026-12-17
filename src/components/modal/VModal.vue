<!-- components/modal/VModal.vue -->
<script lang="ts" setup>
  import { computed } from 'vue';
  import type { VModalEmits, VModalProps } from './types';
  import VIcon from '@/components/icon/VIcon.vue';

  // Props
  const props = withDefaults(defineProps<VModalProps>(), {
    size: 'medium',
    showCloseButton: true,
    closeOnBackdropClick: true,
    zIndex: 1000,
    bodyPadding: 'all',
  });

  // Emits
  const emit = defineEmits<VModalEmits>();

  // Computed
  const containerClasses = computed(() => ['vt-modal__container', `vt-modal__container--${props.size}`]);

  const backdropStyles = computed(() => ({
    zIndex: props.zIndex,
  }));

  const bodyClasses = computed(() => [
    'vt-modal__body',
    props.bodyPadding !== 'all' ? `vt-modal__body--padding-${props.bodyPadding}` : '',
  ]);

  // Methods
  const closeModal = () => {
    emit('update:modelValue', false);
    emit('close');
  };

  const handleBackdropClick = () => {
    if (props.closeOnBackdropClick) {
      closeModal();
    }
  };
</script>

<template>
  <Teleport to="body">
    <div v-if="modelValue" :style="backdropStyles" class="vt-modal__backdrop" @click="handleBackdropClick">
      <div :class="containerClasses" @click.stop>
        <!-- Header -->
        <div v-if="title || showCloseButton" class="vt-modal__header">
          <span v-if="title" class="vt-modal__title">
            {{ title }}
          </span>
          <VIcon v-if="showCloseButton" class="vt-modal__close" name="input_close" @click="closeModal" />
        </div>

        <!-- Scrollable content -->
        <div :class="bodyClasses">
          <slot />
        </div>
      </div>
    </div>
  </Teleport>
</template>
