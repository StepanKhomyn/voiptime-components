import type { VFlowPoint, VFlowRect } from './types';

export interface EdgePath {
  d: string;
  from: VFlowPoint;
  to: VFlowPoint;
  label: VFlowPoint;
}

const round = (n: number) => Math.round(n * 10) / 10;

/** Ламана з заокругленими кутами */
function roundedPolyline(points: VFlowPoint[], radius: number): string {
  let d = `M ${round(points[0].x)} ${round(points[0].y)}`;
  for (let i = 1; i < points.length - 1; i++) {
    const [prev, cur, next] = [points[i - 1], points[i], points[i + 1]];
    const inLen = Math.hypot(cur.x - prev.x, cur.y - prev.y);
    const outLen = Math.hypot(next.x - cur.x, next.y - cur.y);
    const r = Math.min(radius, inLen / 2, outLen / 2);
    if (!r) continue;
    const a = { x: cur.x + ((prev.x - cur.x) / inLen) * r, y: cur.y + ((prev.y - cur.y) / inLen) * r };
    const b = { x: cur.x + ((next.x - cur.x) / outLen) * r, y: cur.y + ((next.y - cur.y) / outLen) * r };
    d += ` L ${round(a.x)} ${round(a.y)} Q ${round(cur.x)} ${round(cur.y)} ${round(b.x)} ${round(b.y)}`;
  }
  const last = points[points.length - 1];
  return `${d} L ${round(last.x)} ${round(last.y)}`;
}

/** Крива між двома точками (вихід знизу, вхід зверху) */
export function curvePath(from: VFlowPoint, to: VFlowPoint): EdgePath {
  const c = Math.max(30, Math.abs(to.y - from.y) / 2);
  return {
    from,
    to,
    d: `M ${round(from.x)} ${round(from.y)} C ${round(from.x)} ${round(from.y + c)} ${round(to.x)} ${round(to.y - c)} ${round(to.x)} ${round(to.y)}`,
    label: { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 },
  };
}

const LOOP_OUT = 28;
const LOOP_GAP = 24;

/** Найближча праворуч вертикаль, що не перетинає жодного вузла між top і bottom */
function freeColumn(start: number, top: number, bottom: number, obstacles: VFlowRect[]): number {
  let x = start;
  const inBand = obstacles.filter(r => r.y < bottom && r.y + r.h > top).sort((a, b) => a.x - b.x);
  for (const r of inBand) {
    if (x > r.x - LOOP_GAP && x < r.x + r.w + LOOP_GAP) x = r.x + r.w + LOOP_GAP;
  }
  return x;
}

/** Шлях зв'язку. Якщо ціль вище за джерело, лінія обходить вузли праворуч, а не йде крізь них */
export function edgePath(source: VFlowRect, target: VFlowRect, obstacles: VFlowRect[] = []): EdgePath {
  const from = { x: source.x + source.w / 2, y: source.y + source.h };
  const to = { x: target.x + target.w / 2, y: target.y };
  if (to.y >= from.y + 16) return curvePath(from, to);

  const top = to.y - LOOP_OUT;
  const bottom = from.y + LOOP_OUT;
  const side = freeColumn(Math.max(source.x + source.w, target.x + target.w) + LOOP_GAP, top, bottom, obstacles);
  return {
    from,
    to,
    d: roundedPolyline(
      [from, { x: from.x, y: bottom }, { x: side, y: bottom }, { x: side, y: top }, { x: to.x, y: top }, to],
      16
    ),
    label: { x: side, y: (from.y + to.y) / 2 },
  };
}

/** Зв'язки входять і виходять вертикально, тому стрілка — трикутник перед портом */
export const arrowPath = ({ x, y }: VFlowPoint, side: 'target' | 'source'): string =>
  side === 'target' ? `M ${x - 5} ${y - 15} h 10 l -5 9 z` : `M ${x - 5} ${y + 15} h 10 l -5 -9 z`;

export function boundsOf(rects: VFlowRect[]): VFlowRect | null {
  if (!rects.length) return null;
  const x = Math.min(...rects.map(r => r.x));
  const y = Math.min(...rects.map(r => r.y));
  return {
    x,
    y,
    w: Math.max(...rects.map(r => r.x + r.w)) - x,
    h: Math.max(...rects.map(r => r.y + r.h)) - y,
  };
}
