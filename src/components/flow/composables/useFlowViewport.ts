import { reactive, type Ref } from 'vue';
import { boundsOf } from '../geometry';
import type { VFlowPoint, VFlowRect, VFlowViewport } from '../types';

interface Options {
  root: Ref<HTMLElement | null>;
  rects: Ref<Map<string, VFlowRect>>;
  limits: () => { min: number; max: number };
  onChange: (viewport: VFlowViewport) => void;
}

/** Зсув і масштаб полотна */
export function useFlowViewport({ root, rects, limits, onChange }: Options) {
  const viewport = reactive<VFlowViewport>({ x: 0, y: 0, zoom: 1 });

  const clampZoom = (zoom: number) => Math.min(limits().max, Math.max(limits().min, zoom));

  function setViewport(next: Partial<VFlowViewport>) {
    Object.assign(viewport, next);
    onChange({ ...viewport });
  }

  /** Координати екрана (clientX/clientY) → координати полотна */
  function screenToFlow({ x, y }: VFlowPoint): VFlowPoint {
    const box = root.value!.getBoundingClientRect();
    return { x: (x - box.left - viewport.x) / viewport.zoom, y: (y - box.top - viewport.y) / viewport.zoom };
  }

  /** Масштаб відносно точки (у px від кута полотна), за замовчуванням — центру */
  function zoomBy(factor: number, point?: VFlowPoint) {
    const el = root.value;
    if (!el) return;
    const { x, y } = point ?? { x: el.clientWidth / 2, y: el.clientHeight / 2 };
    const zoom = clampZoom(viewport.zoom * factor);
    const k = zoom / viewport.zoom;
    setViewport({ zoom, x: x - (x - viewport.x) * k, y: y - (y - viewport.y) * k });
  }

  function fitView(padding = 48) {
    const el = root.value;
    const bounds = boundsOf([...rects.value.values()]);
    if (!el?.clientWidth || !bounds) return;
    const scale = Math.min((el.clientWidth - padding * 2) / bounds.w, (el.clientHeight - padding * 2) / bounds.h, 1);
    const zoom = clampZoom(scale);
    setViewport({
      zoom,
      x: (el.clientWidth - bounds.w * zoom) / 2 - bounds.x * zoom,
      y: (el.clientHeight - bounds.h * zoom) / 2 - bounds.y * zoom,
    });
  }

  return { viewport, setViewport, screenToFlow, zoomBy, fitView };
}
