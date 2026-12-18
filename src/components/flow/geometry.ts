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

const OUT = 28; // відступ горизонтальних ділянок від вузлів
const GAP = 24; // відстань обхідної лінії від вузлів
const LANE_GAP = 16; // відстань між паралельними обхідними лініями
const LABEL_H = 26;

/** Вертикальна ділянка обхідної лінії */
interface Lane {
  x: number;
  top: number;
  bottom: number;
}

const inside = ({ x, y }: VFlowPoint, r: VFlowRect, margin = 0) =>
  x > r.x - margin && x < r.x + r.w + margin && y > r.y - margin && y < r.y + r.h + margin;

const overlaps = (a: VFlowRect, b: VFlowRect) =>
  a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

/** Точки кривої curvePath (без кінців) */
function curvePoints(from: VFlowPoint, to: VFlowPoint, count = 24): VFlowPoint[] {
  const c = Math.max(30, Math.abs(to.y - from.y) / 2);
  return Array.from({ length: count - 1 }, (_, i) => {
    const t = (i + 1) / count;
    const u = 1 - t;
    const [a, b, d, e] = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
    return { x: (a + b) * from.x + (d + e) * to.x, y: a * from.y + b * (from.y + c) + d * (to.y - c) + e * to.y };
  });
}

/** Точки ламаної через кожні ~10px */
function polylinePoints(points: VFlowPoint[]): VFlowPoint[] {
  return points.slice(1).flatMap((to, i) => {
    const from = points[i];
    const count = Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 10);
    return Array.from({ length: count }, (_, k) => ({
      x: from.x + ((to.x - from.x) * (k + 1)) / count,
      y: from.y + ((to.y - from.y) * (k + 1)) / count,
    }));
  });
}

/** Обхід вузлів: вниз, убік, уздовж вільної вертикалі й до цілі зверху */
function detour(from: VFlowPoint, to: VFlowPoint, obstacles: VFlowRect[], lanes: Lane[]) {
  const [start, end] = [from.y + OUT, to.y - OUT];
  const [top, bottom] = [Math.min(start, end), Math.max(start, end)];
  const inBand = obstacles.filter(r => r.y < bottom && r.y + r.h > top);
  const nearLanes = lanes.filter(l => l.top < bottom && l.bottom > top);
  const isFree = (x: number) =>
    inBand.every(r => x <= r.x - GAP || x >= r.x + r.w + GAP) && nearLanes.every(l => Math.abs(l.x - x) >= LANE_GAP);
  const crossed = (y: number, x1: number, x2: number) =>
    obstacles.filter(r => y > r.y && y < r.y + r.h && Math.min(x1, x2) < r.x + r.w && Math.max(x1, x2) > r.x).length;
  const cost = (x: number) =>
    Math.abs(x - from.x) + Math.abs(x - to.x) + 2000 * (crossed(start, from.x, x) + crossed(end, x, to.x));

  // Вільна вертикаль впритул до вузлів або сусідніх ліній; за рівної довжини — праворуч
  const edges = inBand.flatMap(r => [r.x + r.w + GAP, r.x - GAP]);
  const step = [...Array(nearLanes.length + 1).keys()].flatMap(i => [i * LANE_GAP, -i * LANE_GAP]);
  const free = [from.x, to.x, ...edges].flatMap(x => step.map(d => x + d)).filter(isFree);
  const x = free.sort((a, b) => cost(a) - cost(b) || b - a)[0] ?? Math.max(...obstacles.map(r => r.x + r.w)) + GAP;

  const points = [from, { x: from.x, y: start }, { x, y: start }, { x, y: end }, { x: to.x, y: end }, to];
  return { points, lane: { x, top, bottom } };
}

const portsOf = (source: VFlowRect, target: VFlowRect) => ({
  from: { x: source.x + source.w / 2, y: source.y + source.h },
  to: { x: target.x + target.w / 2, y: target.y },
});

function route(source: VFlowRect, target: VFlowRect, obstacles: VFlowRect[], lanes: Lane[]) {
  const { from, to } = portsOf(source, target);
  if (to.y >= from.y + 16) {
    const points = curvePoints(from, to);
    const others = obstacles.filter(r => r !== source && r !== target);
    if (!points.some(p => others.some(r => inside(p, r, 4)))) return { path: curvePath(from, to), points };
  }
  const { points, lane } = detour(from, to, obstacles, lanes);
  lanes.push(lane);
  const label = { x: lane.x, y: (lane.top + lane.bottom) / 2 };
  return { path: { from, to, d: roundedPolyline(points, 16), label }, points: polylinePoints(points) };
}

/** Шлях одного зв'язку: крива, а якщо вона йде крізь вузли або вгору — обхід збоку */
export const edgePath = (source: VFlowRect, target: VFlowRect, obstacles: VFlowRect[] = [source, target]): EdgePath =>
  route(source, target, obstacles, []).path;

export interface EdgeRoute {
  source: VFlowRect;
  target: VFlowRect;
  /** Приблизна ширина підпису; 0 — підпису немає */
  labelWidth: number;
}

/**
 * Шляхи всіх зв'язків разом: обхідні лінії не накладаються, а підпис стоїть на своїй лінії
 * там, де не закриває вузли й інші підписи (якщо є місце — посередині).
 */
export function routeEdges(edges: EdgeRoute[], obstacles: VFlowRect[]): EdgePath[] {
  const lanes: Lane[] = [];
  const labels: VFlowRect[] = [];
  return edges.map(({ source, target, labelWidth: w }) => {
    const { path, points } = route(source, target, obstacles, lanes);
    if (!w) return path;
    const rectAt = (p: VFlowPoint) => ({ x: p.x - w / 2, y: p.y - LABEL_H / 2, w, h: LABEL_H });
    const middle = (points.length - 1) / 2;
    const byCenter = points.map((p, i) => ({ p, d: Math.abs(i - middle) })).sort((a, b) => a.d - b.d);
    const hits = (p: VFlowPoint, rects: VFlowRect[]) => rects.some(r => overlaps(rectAt(p), r));
    const spot =
      [path.label, ...byCenter.map(i => i.p)].find(p => !hits(p, obstacles) && !hits(p, labels)) ??
      byCenter.find(({ p }) => !hits(p, obstacles))?.p ??
      path.label;
    labels.push(rectAt(spot));
    return { ...path, label: spot };
  });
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
