import { computed, ref, type Ref } from 'vue';
import { curvePath, edgePath } from '../geometry';
import { checkConnection } from '../validation';
import { useFlowMessages } from './useFlowMessages';
import type { useFlowGesture } from './useFlowGesture';
import type { VFlowConnection, VFlowConnectionError, VFlowPoint, VFlowProps, VFlowRect } from '../types';

interface Options {
  props: VFlowProps;
  rects: Ref<Map<string, VFlowRect>>;
  gesture: ReturnType<typeof useFlowGesture>;
  screenToFlow: (point: VFlowPoint) => VFlowPoint;
  onConnect: (connection: VFlowConnection) => void;
  onError: (error: VFlowConnectionError) => void;
}

interface Draft {
  source: string;
  point: VFlowPoint;
  /** Вузол під курсором (крім джерела) */
  target: string | null;
  error: VFlowConnectionError | null;
}

const HIT_PADDING = 12; // порт виступає за межі вузла

/** Ведення нового зв'язку від порту: ціль під курсором, перевірка, причина відмови */
export function useFlowConnection({ props, rects, gesture, screenToFlow, onConnect, onError }: Options) {
  const messageOf = useFlowMessages();
  const draft = ref<Draft | null>(null);

  const path = computed(() => {
    const source = draft.value && rects.value.get(draft.value.source);
    if (!draft.value || !source) return '';
    const target = draft.value.target ? rects.value.get(draft.value.target) : undefined;
    if (target && !draft.value.error) return edgePath(source, target, [...rects.value.values()]).d;
    return curvePath({ x: source.x + source.w / 2, y: source.y + source.h }, draft.value.point).d;
  });

  function check(connection: VFlowConnection): VFlowConnectionError | null {
    const code = checkConnection(connection, props.nodes, props.edges, props);
    if (code) return { ...connection, code, message: messageOf(code) };
    const verdict = props.isValidConnection?.(connection) ?? true;
    if (verdict === true) return null;
    return { ...connection, code: 'custom', message: verdict || messageOf('custom') };
  }

  function nodeAt({ x, y }: VFlowPoint): string | null {
    const p = HIT_PADDING;
    const hit = [...rects.value]
      .reverse() // верхній вузол намальовано останнім
      .find(([, r]) => x >= r.x - p && x <= r.x + r.w + p && y >= r.y - p && y <= r.y + r.h + p);
    return hit?.[0] ?? null;
  }

  function start(e: PointerEvent, source: string) {
    const track = (ev: PointerEvent) => {
      const point = screenToFlow({ x: ev.clientX, y: ev.clientY });
      const id = nodeAt(point);
      const target = id === source ? null : id;
      // Вузол той самий — повторно не перевіряємо
      const error =
        target && target === draft.value?.target ? draft.value.error : target ? check({ source, target }) : null;
      draft.value = { source, point, target, error };
    };
    track(e);
    gesture.start('connect', e, {
      move: track,
      end: cancelled => {
        const result = draft.value;
        draft.value = null;
        if (cancelled || !result?.target) return;
        if (result.error) onError(result.error);
        else onConnect({ source, target: result.target });
      },
    });
  }

  return { draft, path, start };
}
