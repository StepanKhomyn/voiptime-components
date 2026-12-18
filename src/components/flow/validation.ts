import type { VFlowConnection, VFlowConnectionErrorCode, VFlowEdge, VFlowIssue, VFlowNode, VFlowRules } from './types';

type Link = Pick<VFlowEdge, 'source' | 'target'>;

/** Чому вузли не можна з'єднати. null — можна */
export function checkConnection(
  { source, target }: VFlowConnection,
  nodes: VFlowNode[],
  edges: Link[],
  rules: VFlowRules = {}
): Exclude<VFlowConnectionErrorCode, 'custom'> | null {
  const from = nodes.find(n => n.id === source);
  const to = nodes.find(n => n.id === target);
  if (!from || !to) return 'unknown-node';
  if (source === target) return 'self';
  if (from.output === false) return 'no-output';
  if (to.input === false) return 'no-input';
  if (edges.some(e => e.source === source && e.target === target)) return 'duplicate';
  if (rules.singleEdgePerPair && edges.some(e => e.source === target && e.target === source)) return 'reverse';
  return null;
}

/** Вузли, до яких не дійти від початкових (input: false). Без початкових вузлів перевірка не має сенсу */
function unreachable(nodes: VFlowNode[], edges: VFlowEdge[]): VFlowNode[] {
  const queue = nodes.filter(n => n.input === false).map(n => n.id);
  if (!queue.length) return [];
  const next = new Map<string, string[]>();
  const link = (from: string, to: string) => next.set(from, [...(next.get(from) ?? []), to]);
  for (const e of edges) {
    link(e.source, e.target);
    if (e.bidirectional) link(e.target, e.source);
  }
  const seen = new Set(queue);
  while (queue.length) {
    for (const id of next.get(queue.pop()!) ?? []) {
      if (!seen.has(id)) {
        seen.add(id);
        queue.push(id);
      }
    }
  }
  return nodes.filter(n => !seen.has(n.id));
}

/** Перевірка всього графа, напр. перед збереженням або після завантаження */
export function validateFlow(nodes: VFlowNode[], edges: VFlowEdge[], rules: VFlowRules = {}): VFlowIssue[] {
  const issues: VFlowIssue[] = [];

  const ids = new Set<string>();
  for (const { id } of nodes) {
    if (ids.has(id)) issues.push({ code: 'duplicate-id', severity: 'error', nodeId: id });
    ids.add(id);
  }

  edges.forEach((edge, i) => {
    // Порівнюємо лише з попередніми: помилковим є зайвий зв'язок, а не перший
    const code =
      checkConnection(edge, nodes, edges.slice(0, i), rules) ??
      // Двосторонній зв'язок має бути можливим і назад
      (edge.bidirectional ? checkConnection({ source: edge.target, target: edge.source }, nodes, []) : null);
    if (code) issues.push({ code, severity: 'error', edgeId: edge.id });
  });

  for (const { id } of unreachable(nodes, edges)) issues.push({ code: 'unreachable', severity: 'warning', nodeId: id });
  return issues;
}
