import type { VFlowEdge, VFlowLayoutOptions, VFlowNode, VFlowPoint } from './types';

/**
 * Авторозкладка зверху вниз: рівень вузла — найдовший шлях від початку (цикли не враховуються),
 * порядок у рівні — за середнім положенням батьків. Не змінює вхідні дані.
 */
export function layoutFlow(
  nodes: VFlowNode[],
  edges: Pick<VFlowEdge, 'source' | 'target'>[],
  sizeOf: (node: VFlowNode) => { w: number; h: number } = () => ({ w: 260, h: 90 }),
  { rankGap = 90, nodeGap = 50 }: VFlowLayoutOptions = {}
): VFlowNode[] {
  if (!nodes.length) return [];
  const ids = new Set(nodes.map(n => n.id));
  const next = new Map<string, string[]>(nodes.map(n => [n.id, []]));
  const incoming = new Map<string, number>(nodes.map(n => [n.id, 0]));
  for (const e of edges) {
    if (!ids.has(e.source) || !ids.has(e.target) || e.source === e.target) continue;
    next.get(e.source)!.push(e.target);
    incoming.set(e.target, incoming.get(e.target)! + 1);
  }

  // Обхід у глибину: відкидаємо зв'язки, що замикають цикл; order — топологічний порядок
  const state = new Map<string, 'open' | 'done'>();
  const forward = new Map<string, string[]>(nodes.map(n => [n.id, []]));
  const order: string[] = [];
  const visit = (root: string) => {
    if (state.has(root)) return;
    state.set(root, 'open');
    const stack = [{ id: root, i: 0 }];
    while (stack.length) {
      const top = stack[stack.length - 1];
      const child = next.get(top.id)![top.i++];
      if (child === undefined) {
        state.set(top.id, 'done');
        order.unshift(top.id);
        stack.pop();
      } else if (state.get(child) !== 'open') {
        forward.get(top.id)!.push(child);
        if (!state.has(child)) {
          state.set(child, 'open');
          stack.push({ id: child, i: 0 });
        }
      }
    }
  };
  nodes.filter(n => !incoming.get(n.id)).forEach(n => visit(n.id));
  nodes.forEach(n => visit(n.id));

  const rank = new Map<string, number>(nodes.map(n => [n.id, 0]));
  const parents = new Map<string, string[]>(nodes.map(n => [n.id, []]));
  for (const id of order) {
    for (const child of forward.get(id)!) {
      rank.set(child, Math.max(rank.get(child)!, rank.get(id)! + 1));
      parents.get(child)!.push(id);
    }
  }

  const rows: VFlowNode[][] = [];
  for (const n of nodes) (rows[rank.get(n.id)!] ??= []).push(n);

  const center = new Map<string, number>();
  const placed = new Map<string, VFlowPoint>();
  let y = 0;
  for (const row of rows) {
    const weight = (n: VFlowNode) => {
      const p = parents.get(n.id)!;
      return p.length ? p.reduce((sum, id) => sum + center.get(id)!, 0) / p.length : 0;
    };
    const sorted = row.map(n => ({ n, weight: weight(n), size: sizeOf(n) })).sort((a, b) => a.weight - b.weight);
    const width = sorted.reduce((sum, i) => sum + i.size.w, 0) + nodeGap * (sorted.length - 1);
    // Рівень центруємо під батьками
    let x = sorted.reduce((sum, i) => sum + i.weight, 0) / sorted.length - width / 2;
    for (const { n, size } of sorted) {
      placed.set(n.id, { x: Math.round(x), y });
      center.set(n.id, x + size.w / 2);
      x += size.w + nodeGap;
    }
    y += Math.max(...sorted.map(i => i.size.h)) + rankGap;
  }
  return nodes.map(n => ({ ...n, ...placed.get(n.id)! }));
}
