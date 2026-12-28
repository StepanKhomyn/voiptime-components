<template>
  <div
    ref="rootRef"
    :class="{
      'vt-flow--grid': showGrid,
      'vt-flow--readonly': readonly,
      'vt-flow--panning': gesture.gesture.value === 'pan',
      'vt-flow--connecting': !!draft,
    }"
    :style="rootStyle"
    class="vt-flow"
    tabindex="-1"
    @dragover.prevent
    @keydown="onKeydown"
    @pointerdown="onCanvasPointerDown"
    @wheel="onWheel"
    @drop.prevent="onDrop"
  >
    <div :style="worldStyle" class="vt-flow__world">
      <svg class="vt-flow__edges" height="1" width="1">
        <FlowEdge
          v-for="{ edge, path } in edgeItems"
          :key="edge.id"
          :edge="edge"
          :error="edgeError(edge)"
          :path="path"
          :selected="isSelected('edge', edge.id)"
          @pointerdown.stop="select({ type: 'edge', id: edge.id })"
        />
        <path v-if="draft" :class="{ 'is-forbidden': draft.error }" :d="draftPath" class="vt-flow__edge-draft" />
      </svg>

      <FlowNode
        v-for="node in viewNodes"
        :key="node.id"
        :dragging="dragging?.id === node.id"
        :error="node.error || nodeIssue(node.id, 'error')"
        :node="node"
        :readonly="readonly"
        :selected="isSelected('node', node.id)"
        :target="draft?.target === node.id ? (draft.error ? 'forbidden' : 'valid') : undefined"
        :warning="nodeIssue(node.id, 'warning')"
        :width="nodeWidth"
        @connect-start="onConnectStart($event, node)"
        @click="onNodeClick(node)"
        @focus="onNodeFocus(node.id)"
        @keydown.enter.self.prevent="emit('node-click', node)"
        @keydown.space.self.prevent="emit('node-click', node)"
        @pointerdown.stop="onNodePointerDown($event, node)"
        @resize="heights.set(node.id, $event)"
      >
        <template v-if="$slots.node" #default>
          <slot :node="node" :selected="isSelected('node', node.id)" name="node" />
        </template>
      </FlowNode>

      <FlowEdgeLabel
        v-for="{ edge, path } in labelItems"
        :key="edge.id"
        :edge="edge"
        :error="edgeError(edge)"
        :position="path.label"
        :selected="isSelected('edge', edge.id)"
        @pointerdown.stop="select({ type: 'edge', id: edge.id })"
      >
        <template v-if="$slots['edge-label']" #default>
          <slot :edge="edge" :selected="isSelected('edge', edge.id)" name="edge-label" />
        </template>
      </FlowEdgeLabel>
    </div>

    <div v-if="draft?.error" :style="hintStyle" class="vt-flow__hint" role="alert">{{ draft.error.message }}</div>

    <FlowControls v-if="showControls" :readonly="readonly" @action="onControl" @pointerdown.stop />

    <div v-if="$slots.panel" class="vt-flow__panel" @keydown.stop @pointerdown.stop @wheel.stop>
      <slot name="panel" />
    </div>
  </div>
</template>

<script lang="ts" setup>
  import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch, type CSSProperties } from 'vue';
  import FlowNode from './internal/FlowNode.vue';
  import FlowEdge from './internal/FlowEdge.vue';
  import FlowEdgeLabel from './internal/FlowEdgeLabel.vue';
  import FlowControls, { type FlowControlAction } from './internal/FlowControls.vue';
  import { useFlowConnection } from './composables/useFlowConnection';
  import { useFlowGesture } from './composables/useFlowGesture';
  import { useFlowMessages } from './composables/useFlowMessages';
  import { useFlowViewport } from './composables/useFlowViewport';
  import { routeEdges } from './geometry';
  import { layoutFlow } from './layout';
  import { validateFlow } from './validation';
  import type {
    VFlowEdge,
    VFlowEmits,
    VFlowIssue,
    VFlowLayoutOptions,
    VFlowNode,
    VFlowNodeSlotProps,
    VFlowPoint,
    VFlowProps,
    VFlowRect,
    VFlowSelection,
  } from './types';

  /**
   * Граф: вузли, зв'язки, полотно з масштабом. Компонент керований: координати повертає через
   * v-model:nodes, а про нові зв'язки й видалення повідомляє подіями — дані змінює застосунок.
   */
  const props = withDefaults(defineProps<VFlowProps>(), {
    selected: null,
    readonly: false,
    height: 600,
    nodeWidth: 260,
    minZoom: 0.2,
    maxZoom: 2,
    snap: 10,
    showGrid: true,
    showControls: true,
    zoomOnWheel: false,
    singleEdgePerPair: false,
    validate: true,
    isValidConnection: undefined,
  });

  const emit = defineEmits<VFlowEmits>();

  const slots = defineSlots<{
    node?: (props: VFlowNodeSlotProps) => any;
    'edge-label'?: (props: { edge: VFlowEdge; selected: boolean }) => any;
    panel?: () => any;
  }>();

  const DEFAULT_HEIGHT = 72;
  const DRAG_THRESHOLD = 4;
  const GRID = 20;

  const rootRef = ref<HTMLElement | null>(null);
  const heights = reactive(new Map<string, number>());
  const dragging = ref<(VFlowPoint & { id: string }) | null>(null);

  // ---------------- Геометрія ----------------
  const viewNodes = computed(() =>
    props.nodes.map(n => (dragging.value?.id === n.id ? { ...n, x: dragging.value.x, y: dragging.value.y } : n))
  );

  const sizeOf = (node: VFlowNode) => ({ w: props.nodeWidth, h: heights.get(node.id) ?? DEFAULT_HEIGHT });

  const rects = computed(
    () => new Map<string, VFlowRect>(viewNodes.value.map(n => [n.id, { x: n.x, y: n.y, ...sizeOf(n) }]))
  );

  // Зв'язок з неіснуючим вузлом намалювати неможливо — про нього повідомляє подія issues
  const edgeItems = computed(() => {
    const items = props.edges.flatMap(edge => {
      const source = rects.value.get(edge.source);
      const target = rects.value.get(edge.target);
      return source && target ? [{ edge, source, target, labelWidth: labelWidth(edge) }] : [];
    });
    const paths = routeEdges(items, [...rects.value.values()]);
    return items.map(({ edge }, i) => ({ edge, path: paths[i] }));
  });

  // Оцінка за довжиною тексту (12px, max-width 180px у flow.scss): вимірювати DOM заради місця підпису не варто
  function labelWidth({ label, backLabel, bidirectional }: VFlowEdge) {
    const length = Math.max(label?.length ?? 0, bidirectional && backLabel ? backLabel.length + 2 : 0);
    return length || slots['edge-label'] ? Math.min(180, (length || 20) * 7 + 18) : 0;
  }

  const labelItems = computed(() =>
    edgeItems.value.filter(
      ({ edge }) => slots['edge-label'] || edge.label || (edge.bidirectional && edge.backLabel) || edgeError(edge)
    )
  );

  // ---------------- Полотно ----------------
  const { viewport, setViewport, screenToFlow, zoomBy, fitView } = useFlowViewport({
    root: rootRef,
    rects,
    limits: () => ({ min: props.minZoom, max: props.maxZoom }),
    onChange: v => emit('viewport-change', v),
  });

  const rootStyle = computed<CSSProperties>(() => ({
    height: typeof props.height === 'number' ? `${props.height}px` : props.height,
    '--vt-flow-grid': `${GRID * viewport.zoom}px`,
    backgroundPosition: `${viewport.x}px ${viewport.y}px`,
  }));

  const worldStyle = computed<CSSProperties>(() => ({
    transform: `translate(${viewport.x}px, ${viewport.y}px) scale(${viewport.zoom})`,
  }));

  // Вписуємо граф один раз — щойно є і розмір полотна (могло бути в прихованій вкладці), і вузли
  let fitted = false;
  function initialFit() {
    if (fitted || !rootRef.value?.clientWidth || !props.nodes.length) return;
    fitted = true;
    fitView();
  }
  const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(initialFit);
  onMounted(() => observer?.observe(rootRef.value!));
  onBeforeUnmount(() => observer?.disconnect());

  watch(
    () => props.nodes.map(n => n.id),
    ids => {
      initialFit();
      const alive = new Set(ids);
      for (const id of heights.keys()) if (!alive.has(id)) heights.delete(id);
    },
    { flush: 'post' }
  );

  async function autoLayout(options?: VFlowLayoutOptions) {
    emit('update:nodes', layoutFlow(props.nodes, props.edges, sizeOf, options));
    await nextTick();
    fitView();
  }

  function onControl(action: FlowControlAction) {
    if (action === 'zoom-in') zoomBy(1.2);
    else if (action === 'zoom-out') zoomBy(1 / 1.2);
    else if (action === 'fit') fitView();
    else autoLayout();
  }

  function onWheel(e: WheelEvent) {
    if (!props.zoomOnWheel && !e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    const box = rootRef.value!.getBoundingClientRect();
    const delta = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
    zoomBy(Math.exp(-delta * 0.002), { x: e.clientX - box.left, y: e.clientY - box.top });
  }

  // ---------------- Перевірка графа ----------------
  const messageOf = useFlowMessages();

  const issues = computed<VFlowIssue[]>(() =>
    props.validate ? validateFlow(props.nodes, props.edges, props).map(i => ({ ...i, message: messageOf(i.code) })) : []
  );
  // Координати вузлів теж змінюють nodes, тому повідомляємо лише про справжні зміни
  watch(
    () => JSON.stringify(issues.value),
    (now, before) => {
      if (before !== undefined || issues.value.length) emit('issues', issues.value);
    },
    { immediate: true }
  );

  const edgeError = (edge: VFlowEdge) => edge.error || issues.value.find(i => i.edgeId === edge.id)?.message;
  const nodeIssue = (id: string, severity: VFlowIssue['severity']) =>
    issues.value.find(i => i.nodeId === id && i.severity === severity)?.message;

  // ---------------- Вибір ----------------
  const isSelected = (type: VFlowSelection['type'], id: string) =>
    props.selected?.type === type && props.selected.id === id;

  function select(selection: VFlowSelection | null) {
    if (selection?.type === props.selected?.type && selection?.id === props.selected?.id) return;
    emit('update:selected', selection);
  }

  function removeSelected() {
    const { selected } = props;
    if (!selected || props.readonly) return;
    const isNode = selected.type === 'node';
    const item = (isNode ? props.nodes : props.edges).find(i => i.id === selected.id);
    if (!item || item.deletable === false) return;
    emit('remove', {
      nodeIds: isNode ? [item.id] : [],
      edgeIds: isNode
        ? props.edges.filter(e => e.source === item.id || e.target === item.id).map(e => e.id)
        : [item.id],
    });
    emit('update:selected', null);
  }

  // ---------------- Жести ----------------
  const gesture = useFlowGesture();

  const snapTo = (n: number) => (props.snap > 0 ? Math.round(n / props.snap) * props.snap : Math.round(n));
  const isDrag = (d: VFlowPoint) => Math.hypot(d.x, d.y) > DRAG_THRESHOLD;

  function onCanvasPointerDown(e: PointerEvent) {
    if (e.button !== 0 && e.button !== 1) return;
    if (e.button === 1) e.preventDefault(); // автопрокрутка середньою кнопкою
    const start = { x: viewport.x, y: viewport.y };
    let moved = false;
    gesture.start('pan', e, {
      move: (_, d) => {
        moved ||= isDrag(d);
        if (moved) setViewport({ x: start.x + d.x, y: start.y + d.y });
      },
      end: cancelled => {
        if (!moved && !cancelled) select(null);
      },
    });
  }

  function moveNode(id: string, { x, y }: VFlowPoint) {
    emit(
      'update:nodes',
      props.nodes.map(n => (n.id === id ? { ...n, x, y } : n))
    );
  }

  // Після перетягування браузер теж надсилає click
  let dragged = false;
  function onNodeClick(node: VFlowNode) {
    if (!dragged) emit('node-click', node);
  }

  function onNodePointerDown(e: PointerEvent, node: VFlowNode) {
    dragged = false;
    if (e.button !== 0) return;
    select({ type: 'node', id: node.id });
    if (props.readonly || node.draggable === false) return;
    const { id, x, y } = node;
    gesture.start('node', e, {
      move: (_, d) => {
        if (!dragging.value && !isDrag(d)) return;
        dragging.value = { id, x: snapTo(x + d.x / viewport.zoom), y: snapTo(y + d.y / viewport.zoom) };
      },
      end: cancelled => {
        const result = dragging.value;
        dragging.value = null;
        dragged = !!result;
        if (result && !cancelled) moveNode(id, result);
      },
    });
  }

  const {
    draft,
    path: draftPath,
    start: startConnection,
  } = useFlowConnection({
    props,
    rects,
    gesture,
    screenToFlow,
    onConnect: c => emit('connect', c),
    onError: e => emit('connect-error', e),
  });

  function onConnectStart(e: PointerEvent, node: VFlowNode) {
    if (e.button === 0 && !props.readonly) startConnection(e, node.id);
  }

  const hintStyle = computed<CSSProperties>(() => {
    const point = draft.value?.point ?? { x: 0, y: 0 };
    return { left: `${point.x * viewport.zoom + viewport.x}px`, top: `${point.y * viewport.zoom + viewport.y}px` };
  });

  function onDrop(event: DragEvent) {
    if (props.readonly) return;
    const p = screenToFlow({ x: event.clientX, y: event.clientY });
    emit('drop', { event, position: { x: snapTo(p.x), y: snapTo(p.y) } });
  }

  // ---------------- Клавіатура ----------------
  const ARROWS: Record<string, [number, number]> = {
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
  };

  function onNodeFocus(id: string) {
    if (!gesture.gesture.value) select({ type: 'node', id });
  }

  function onKeydown(e: KeyboardEvent) {
    const el = e.target as HTMLElement;
    if (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return;

    if (e.key === 'Escape') {
      if (gesture.gesture.value) gesture.cancel();
      else select(null);
      return;
    }
    if (props.readonly || !props.selected) return;

    if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      removeSelected();
      return;
    }

    const arrow = ARROWS[e.key];
    const node = props.selected.type === 'node' && props.nodes.find(n => n.id === props.selected!.id);
    if (arrow && node && node.draggable !== false) {
      e.preventDefault();
      const step = props.snap || 10;
      moveNode(node.id, { x: node.x + arrow[0] * step, y: node.y + arrow[1] * step });
    }
  }

  defineExpose({ fitView, autoLayout, zoomBy, screenToFlow, removeSelected });
</script>
