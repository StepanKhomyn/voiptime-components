<script lang="ts" setup>
  import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
  import VOrb from '@/components/orb/VOrb.vue';
  import { ORB_COLORS } from '@/components/orb/renderer';
  import { useI18n } from '@/locales/useI18n';
  import { LOCALE_KEYS } from '@/locales/types';
  import type { VThinkingProps } from './types';

  const props = withDefaults(defineProps<VThinkingProps>(), {
    text: '',
    hint: '',
    timer: true,
    orbSize: 32,
    colors: () => ORB_COLORS,
  });

  const { t } = useI18n();
  const seconds = ref(0);
  let timerId: ReturnType<typeof setInterval> | undefined;

  onMounted(() => {
    const started = Date.now();
    timerId = setInterval(() => (seconds.value = Math.floor((Date.now() - started) / 1000)), 1000);
  });
  onBeforeUnmount(() => clearInterval(timerId));

  const label = computed(() => {
    const base = props.text || t(LOCALE_KEYS.THINKING);
    return props.timer && seconds.value > 2 ? t(LOCALE_KEYS.THINKING_SECONDS, { text: base, seconds: seconds.value }) : `${base}…`;
  });
</script>

<template>
  <div class="vt-thinking" role="status" aria-live="polite">
    <VOrb :size="orbSize" state="thinking" :colors="colors" />
    <div class="vt-thinking__text">
      <span class="vt-thinking__label"><slot>{{ label }}</slot></span>
      <span v-if="hint || $slots.hint" class="vt-thinking__hint"><slot name="hint">{{ hint }}</slot></span>
    </div>
  </div>
</template>
