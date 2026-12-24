<script lang="ts">
  // звучить лише один плеєр на сторінці: новий зупиняє попередній
  let stopActive: (() => void) | null = null;
</script>

<script lang="ts" setup>
  import { computed, onBeforeUnmount, ref, watch } from 'vue';
  import { useI18n } from '@/locales/useI18n';
  import { LOCALE_KEYS } from '@/locales/types';
  import VOrb from './VOrb.vue';
  import { getOrbColors, ORB_COLORS } from './renderer';
  import type { VOrbPlayerEmits, VOrbPlayerProps } from './types';

  const props = withDefaults(defineProps<VOrbPlayerProps>(), {
    src: undefined,
    size: 32,
    seed: '',
    colors: undefined,
    glow: false,
    iconOnHover: false,
    disabled: false,
    playLabel: '',
    stopLabel: '',
  });
  const emit = defineEmits<VOrbPlayerEmits>();
  const { t } = useI18n();

  const state = ref<'idle' | 'loading' | 'playing'>('idle');
  const active = computed(() => state.value !== 'idle');
  const palette = computed(() => props.colors ?? (props.seed ? getOrbColors(props.seed) : ORB_COLORS));
  const label = computed(() =>
    active.value ? props.stopLabel || t(LOCALE_KEYS.ORB_PLAYER_STOP) : props.playLabel || t(LOCALE_KEYS.ORB_PLAYER_PLAY),
  );
  // справжню гучність не міряємо: аудіо з чужого домену без CORS через Web Audio грало б беззвучно
  const level = () => 0.3 + 0.25 * Math.abs(Math.sin(performance.now() / 170));

  let audio: HTMLAudioElement | null = null;
  let objectUrl = '';
  let request = 0;

  function stop() {
    request++;
    if (audio) {
      audio.onended = audio.onerror = null;
      audio.pause();
      audio = null;
    }
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    objectUrl = '';
    if (stopActive === stop) stopActive = null;
    if (!active.value) return;
    state.value = 'idle';
    emit('stop');
  }

  async function play() {
    if (!props.src || props.disabled) return;
    stopActive?.();
    stop();
    stopActive = stop;
    const current = request;
    state.value = 'loading';

    const fail = (error: unknown, stage: 'load' | 'play') => {
      if (current !== request) return; // уже зупинили або ввімкнули інше
      stop();
      emit('error', error, stage);
    };

    let source: string | Blob;
    try {
      source = typeof props.src === 'function' ? await props.src() : props.src;
    } catch (error) {
      return fail(error, 'load');
    }
    if (current !== request) return;

    if (typeof source !== 'string') source = objectUrl = URL.createObjectURL(source);
    const player = (audio = new Audio(source));
    player.onended = stop;
    player.onerror = () => fail(player.error, 'play');
    try {
      await player.play();
    } catch (error) {
      return fail(error, 'play');
    }
    if (current !== request) return;
    state.value = 'playing';
    emit('play');
  }

  const toggle = () => (active.value ? stop() : play());

  // інший запис — старий замовкає. Функцію не порівнюємо: у шаблоні вона нова на кожен рендер
  watch(() => [typeof props.src === 'function' ? null : props.src, props.seed], stop);
  onBeforeUnmount(stop);
  defineExpose({ play, stop });
</script>

<template>
  <button
    type="button"
    class="vt-orb-player"
    :class="{ 'is-active': active, 'is-icon-hover': iconOnHover }"
    :style="{ width: `${size}px`, height: `${size}px` }"
    :aria-label="label"
    :title="label"
    :disabled="disabled || !src"
    @click.stop="toggle"
  >
    <VOrb
      :size="size"
      :colors="palette"
      :glow="glow"
      :level="level"
      :state="state === 'playing' ? 'talking' : state === 'loading' ? 'connecting' : 'idle'"
    />
    <svg aria-hidden="true" class="vt-orb-player__icon" viewBox="0 0 16 16">
      <path :d="active ? 'M4 4h8v8H4z' : 'M5 3l8 5-8 5z'" />
    </svg>
  </button>
</template>
