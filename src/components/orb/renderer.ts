import type { VOrbState } from './types';

/** Кольори за замовчуванням (ocean): світлий блакитний, глибокий бірюзовий бібліотеки, блакитний акцент */
export const ORB_COLORS = ['#8CD6F0', '#00475A', '#2E9CDC'];

/** Готові пари/трійки кольорів для кулі */
export const ORB_PRESETS: Record<string, string[]> = {
  ocean: ORB_COLORS,
  sky: ['#CFEAF8', '#3D9FDB', '#7FD3C9'],
  mint: ['#DDF5EE', '#21AAA0', '#9EDFD4'],
  lavender: ['#E6E0FA', '#8B7FE0', '#C7B9F2'],
  sunset: ['#FFE2C7', '#F07E5B', '#F7B6A0'],
  mono: ['#F2F2F2', '#828282', '#BDBDBD'],
};

type Rgb = [number, number, number];

export interface OrbFrame {
  /** Поточна «енергія» 0..1 — від стану й гучності */
  energy: number;
  /** Згладжена гучність 0..1 */
  level: number;
  state: VOrbState;
  /** Час анімації, с (росте швидше, коли гучно) */
  time: number;
  /** Кут обертання «пелюсток», рад */
  angle: number;
}

function hexToRgb(hex: string): Rgb {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map(c => c + c).join('') : h.padEnd(6, '0');
  const n = parseInt(full.slice(0, 6), 16);
  return Number.isNaN(n) ? [46, 156, 220] : [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const rgba = ([r, g, b]: Rgb, a: number) => `rgba(${r},${g},${b},${a})`;

// Плями «рідини»: радіус (частка кулі), швидкості й фази траєкторії, наскільки далеко від центру
const BLOBS = [
  { r: 1.0, sx: 0.31, sy: 0.23, px: 0.0, py: 1.7, reach: 0.5 },
  { r: 0.85, sx: 0.19, sy: 0.37, px: 2.1, py: 0.4, reach: 0.7 },
  { r: 0.9, sx: 0.27, sy: 0.17, px: 4.0, py: 2.9, reach: 0.65 },
  { r: 0.65, sx: 0.23, sy: 0.29, px: 1.2, py: 4.4, reach: 0.6 },
  { r: 0.7, sx: 0.35, sy: 0.21, px: 5.2, py: 0.9, reach: 0.55 },
  { r: 0.6, sx: 0.29, sy: 0.33, px: 3.3, py: 5.6, reach: 0.5 },
];

export function makeGrain(px: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = Math.max(2, px);
  const g = c.getContext('2d')!;
  const img = g.createImageData(c.width, c.height);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = Math.random() < 0.5 ? 0 : 255;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = Math.random() * 9;
  }
  g.putImageData(img, 0, 0);
  return c;
}

/**
 * Малює кулю у квадрат px×px. Форма — завжди рівне коло; рухається лише те, що всередині:
 * плями кольорів перетікають, «пелюстки» обертаються, центр світлішає, коли гучно.
 */
export function drawOrb(
  g: CanvasRenderingContext2D,
  px: number,
  colors: string[],
  f: OrbFrame,
  grain: HTMLCanvasElement | null,
) {
  const R = px / 2;
  const palette = (colors.length ? colors : ORB_COLORS).map(hexToRgb);
  const [base, deep] = [palette[0], palette[1] ?? palette[0]];
  const t = f.time;

  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, px, px);
  g.save();
  g.beginPath();
  g.arc(R, R, R, 0, Math.PI * 2);
  g.clip();

  // Основа: діагональний перелив двох головних кольорів
  const bg = g.createLinearGradient(0, 0, px, px);
  bg.addColorStop(0, rgba(base, 1));
  bg.addColorStop(1, rgba(deep, 1));
  g.fillStyle = bg;
  g.fillRect(0, 0, px, px);

  // Рідина: плями пливуть кожна своєю траєкторією, уся картина повільно обертається
  g.translate(R, R);
  g.rotate(t * 0.22);
  BLOBS.forEach((b, i) => {
    const col = palette[i % palette.length];
    const x = Math.sin(t * b.sx * 2.4 + b.px) * R * b.reach;
    const y = Math.cos(t * b.sy * 2.4 + b.py) * R * b.reach;
    const r = R * b.r * (0.9 + 0.1 * Math.sin(t * 1.3 + b.px));
    const fill = g.createRadialGradient(x, y, 0, x, y, r);
    fill.addColorStop(0, rgba(col, 0.9));
    fill.addColorStop(0.5, rgba(col, 0.55));
    fill.addColorStop(1, rgba(col, 0));
    g.fillStyle = fill;
    g.fillRect(-R * 2, -R * 2, R * 4, R * 4);
  });
  g.setTransform(1, 0, 0, 1, 0, 0);

  // «Пелюстки»: м'які світлі й темні сектори, що обертаються; чіткіші, коли звучить голос
  const ctx = g as CanvasRenderingContext2D & {
    createConicGradient?: (a: number, x: number, y: number) => CanvasGradient;
  };
  if (ctx.createConicGradient) {
    const petals = 6;
    const strength = 0.06 + 0.3 * f.energy;
    const layer = (angle: number, light: number, dark: number, op: GlobalCompositeOperation) => {
      const cg = ctx.createConicGradient!(angle, R, R);
      for (let i = 0; i <= petals * 2; i++) {
        const a = i % 2 ? `rgba(0,30,40,${dark})` : `rgba(255,255,255,${light})`;
        cg.addColorStop(i / (petals * 2), a);
      }
      g.globalCompositeOperation = op;
      g.fillStyle = cg;
      g.fillRect(0, 0, px, px);
    };
    layer(f.angle, strength, strength * 0.7, 'soft-light');
    layer(-f.angle * 0.6 + 0.5, strength * 0.6, strength * 0.4, 'overlay');
    g.globalCompositeOperation = 'source-over';
  }

  // Серце: світлішає й росте з гучністю — куля «дихає» зсередини, а не змінює форму
  const core = g.createRadialGradient(R, R, 0, R, R, R * (0.35 + 0.45 * f.energy));
  core.addColorStop(0, `rgba(255,255,255,${0.1 + 0.4 * f.energy})`);
  core.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = core;
  g.fillRect(0, 0, px, px);

  // Об'єм: відблиск зліва вгорі, тінь по краю
  const light = g.createRadialGradient(R * 0.62, R * 0.5, 0, R * 0.62, R * 0.5, R * 1.05);
  light.addColorStop(0, 'rgba(255,255,255,0.34)');
  light.addColorStop(0.55, 'rgba(255,255,255,0)');
  g.fillStyle = light;
  g.fillRect(0, 0, px, px);
  const shade = g.createRadialGradient(R, R, R * 0.68, R, R, R);
  shade.addColorStop(0, 'rgba(0,30,40,0)');
  shade.addColorStop(1, 'rgba(0,25,35,0.3)');
  g.fillStyle = shade;
  g.fillRect(0, 0, px, px);

  // Зерно — ледь помітне, як у живого матеріалу
  if (grain) {
    g.globalCompositeOperation = 'overlay';
    const shift = Math.floor(t * 5) % 4;
    g.drawImage(grain, -shift * 3, -shift * 2);
    g.globalCompositeOperation = 'source-over';
  }
  g.restore();
}

const SEED_PALETTES = [
  ['#A8DDF2', '#1F86C6', '#00475A'],
  ['#9BE3D6', '#1C9C95', '#0B4F5C'],
  ['#B9D4FA', '#4A7FD6', '#1B2F66'],
  ['#CFE9B8', '#3FA36B', '#0E4B4A'],
  ['#D9CCF7', '#7C6BD0', '#2A2A66'],
  ['#FBD9B0', '#E08A5B', '#5B3350'],
];

/** Сталі кольори за рядком, напр. id голосу. Палітри й хеш ті самі, що в сервісі AI-агентів (voice-orb.js) */
export function getOrbColors(seed: string): string[] {
  let hash = 0;
  for (const char of seed) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return SEED_PALETTES[hash % SEED_PALETTES.length];
}
