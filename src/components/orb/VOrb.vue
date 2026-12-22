<script lang="ts" setup>
  import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
  import type { VOrbProps } from './types';
  import { drawOrb, makeGrain, ORB_COLORS } from './renderer';
  import { drawOrbGL, hexToRgb01 } from './gl';

  const props = withDefaults(defineProps<VOrbProps>(), {
    size: 64,
    state: 'idle',
    level: 0,
    colors: () => ORB_COLORS,
    glow: true,
  });

  const root = ref<HTMLElement | null>(null);
  const canvas = ref<HTMLCanvasElement | null>(null);

  // темп і «енергія» кожного стану; для listening / talking енергія ще й від гучності
  const STATE = {
    idle: { speed: 0.35, energy: 0.12 },
    thinking: { speed: 1.1, energy: 0.42 },
    connecting: { speed: 0.7, energy: 0.3 },
    listening: { speed: 0.6, energy: 0.2 },
    talking: { speed: 0.8, energy: 0.25 },
  } as const;

  let frame = 0;
  let last = 0;
  let time = Math.random() * 100; // кожна куля починає з власного візерунка
  let angle = 0;
  let level = 0;
  let energy = 0;
  let visible = true;
  let grain: HTMLCanvasElement | null = null;
  let grainPx = 0;
  let observer: IntersectionObserver | null = null;
  const still = typeof window !== 'undefined' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;

  // світіння — від насиченішого (другого) кольору; перший зазвичай світлий
  const glowColor = computed(() => props.colors[1] || props.colors[0] || ORB_COLORS[1]);
  const rgb = computed(() => (props.colors.length ? props.colors : ORB_COLORS).map(hexToRgb01));
  const seed = Math.random() * 50;

  function readLevel(): number {
    if (props.state !== 'listening' && props.state !== 'talking') return 0;
    const raw = typeof props.level === 'function' ? props.level() : props.level;
    const v = Number(raw) || 0;
    return Math.min(1, Math.sqrt(Math.max(0, v)) * 1.25); // тихі звуки теж помітні
  }

  function draw(ms: number) {
    const el = canvas.value;
    if (!el) return;
    const dt = Math.min(0.05, last ? (ms - last) / 1000 : 0.016);
    last = ms;

    const dpr = window.devicePixelRatio || 1;
    const px = Math.max(2, Math.round(props.size * dpr));
    if (el.width !== px) el.width = el.height = px;

    const cfg = STATE[props.state] ?? STATE.idle;
    const goal = readLevel();
    level += (goal - level) * (goal > level ? 0.35 : 0.08); // швидко вгору, плавно вниз
    let target: number = cfg.energy + level * 0.75;
    if (props.state === 'thinking') target += 0.12 * Math.sin(ms / 450);
    if (props.state === 'connecting') target += 0.18 * Math.sin(ms / 220);
    energy += (Math.min(1, Math.max(0, target)) - energy) * 0.12;

    const dir = props.state === 'talking' ? 1 : -1;
    time += dt * (cfg.speed + level * 2.2);
    angle += dt * (0.18 + cfg.speed * 0.25 + level * 2.4) * dir;

    const g = el.getContext('2d');
    if (!g) return;
    const f = { energy, level, state: props.state, time, angle };
    if (!drawOrbGL(g, px, rgb.value, f, seed)) {
      // без WebGL — простіший Canvas 2D
      if (grainPx !== px) {
        grain = makeGrain(px + 16);
        grainPx = px;
      }
      drawOrb(g, px, props.colors, f, grain);
    }
    root.value?.style.setProperty('--vt-orb-energy', energy.toFixed(3));
  }

  function loop(ms: number) {
    draw(ms);
    frame = visible && !still?.matches ? requestAnimationFrame(loop) : 0;
  }

  function restart() {
    cancelAnimationFrame(frame);
    last = 0;
    frame = requestAnimationFrame(loop);
  }

  onMounted(() => {
    if (typeof IntersectionObserver !== 'undefined' && root.value) {
      observer = new IntersectionObserver(([entry]) => {
        const was = visible;
        visible = entry.isIntersecting;
        if (visible && !was) restart();
      });
      observer.observe(root.value);
    }
    still?.addEventListener('change', restart);
    restart();
  });

  onBeforeUnmount(() => {
    cancelAnimationFrame(frame);
    observer?.disconnect();
    still?.removeEventListener('change', restart);
  });

  // з reduced-motion куля нерухома — перемальовуємо лише при зміні
  watch(
    () => [props.size, props.state, props.colors],
    () => {
      if (still?.matches) restart();
    },
  );
</script>

<template>
  <span
    ref="root"
    class="vt-orb"
    :class="[`vt-orb--${state}`, { 'vt-orb--glow': glow }]"
    :style="{ width: `${size}px`, height: `${size}px`, '--vt-orb-glow-color': glowColor }"
    aria-hidden="true"
  >
    <canvas ref="canvas" class="vt-orb__canvas"></canvas>
  </span>
</template>
