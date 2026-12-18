import { onBeforeUnmount, ref } from 'vue';

export type FlowGesture = 'pan' | 'node' | 'connect';

export interface FlowGestureHandlers {
  move: (e: PointerEvent, delta: { x: number; y: number }) => void;
  /** cancelled — Esc, pointercancel або розмонтування */
  end: (cancelled: boolean) => void;
}

/** Один жест вказівника за раз: слухає window, поки кнопку не відпущено */
export function useFlowGesture() {
  const gesture = ref<FlowGesture | null>(null);
  let finish: ((cancelled: boolean) => void) | null = null;

  const cancel = () => finish?.(true);

  function start(type: FlowGesture, down: PointerEvent, { move, end }: FlowGestureHandlers) {
    cancel();
    gesture.value = type;
    const same = (e: PointerEvent) => e.pointerId === down.pointerId;
    const onMove = (e: PointerEvent) => {
      if (same(e)) move(e, { x: e.clientX - down.clientX, y: e.clientY - down.clientY });
    };
    const onUp = (e: PointerEvent) => same(e) && finish?.(false);
    const onCancel = (e: PointerEvent) => same(e) && finish?.(true);

    finish = cancelled => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
      finish = null;
      gesture.value = null;
      end(cancelled);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
  }

  onBeforeUnmount(cancel);

  return { gesture, start, cancel };
}
