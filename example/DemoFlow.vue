<script lang="ts" setup>
  import { computed, ref } from 'vue';
  import VFlow from '@/components/flow/VFlow.vue';
  import VFlowDetails from '@/components/flow/VFlowDetails.vue';
  import { modalManager } from '@/components/modal/plugin';
  import VButton from '@/components/button/VButton.vue';
  import VCheckbox from '@/components/checkbox/VCheckbox.vue';
  import VInput from '@/components/input/VInput.vue';
  import type { IconName } from '@/components/icon/icons';
  import type {
    VFlowConnection,
    VFlowDetailsItem,
    VFlowEdge,
    VFlowIssue,
    VFlowNode,
    VFlowPoint,
    VFlowSelection,
  } from '@/components/flow/types';
  import DocSection from './helper/DocSection.vue';
  import DocCodeBlock from './helper/DocCodeBlock.vue';
  import DocPropsTable, { TableSection } from './helper/DocPropsTable.vue';

  // ---------------- Сценарій голосового агента ----------------
  type Kind = 'start' | 'agent' | 'say' | 'tool' | 'phone' | 'end';

  const kinds: Record<Kind, { label: string; icon: IconName; color: string }> = {
    start: { label: 'Початок', icon: 'player_start', color: '#219754' },
    agent: { label: 'Субагент', icon: 'conversation_bot', color: '#2E9CDC' },
    say: { label: 'Фраза', icon: 'chat_out', color: '#9B51E0' },
    tool: { label: 'Інструмент', icon: 'settings', color: '#E08A00' },
    phone: { label: 'Переведення на номер', icon: 'phone_transfer_call', color: '#00475A' },
    end: { label: 'Завершення', icon: 'phone_hangup', color: '#A82525' },
  };
  const palette = (Object.keys(kinds) as Kind[]).filter(k => k !== 'start');

  const make = (
    id: string,
    kind: Kind,
    title: string,
    description = '',
    at: VFlowPoint = { x: 0, y: 0 }
  ): VFlowNode => ({
    id,
    ...at,
    title,
    description,
    subtitle: kinds[kind].label,
    icon: kinds[kind].icon,
    color: kinds[kind].color,
    input: kind !== 'start',
    output: kind !== 'end',
    deletable: kind !== 'start',
  });

  const nodes = ref<VFlowNode[]>([
    make('start', 'start', 'Вхідний дзвінок', '', { x: 300, y: 0 }),
    make('qualify', 'agent', 'Кваліфікація', 'З’ясувати, з чим звертається клієнт, і його номер замовлення', {
      x: 300,
      y: 130,
    }),
    make('order', 'tool', 'Знайти замовлення', 'GET /orders/{number}', { x: 0, y: 330 }),
    make('support', 'agent', 'Технічна підтримка', 'Діагностика за базою знань', { x: 600, y: 330 }),
    make('status', 'say', 'Статус замовлення', 'Назвати статус і дату доставки', { x: -160, y: 530 }),
    make('operator', 'phone', 'Оператор', '+380 44 000 00 00', { x: 300, y: 530 }),
    make('end', 'end', 'Кінець розмови', '', { x: 0, y: 730 }),
  ]);
  const edges = ref<VFlowEdge[]>([
    { id: 'e1', source: 'start', target: 'qualify' },
    { id: 'e2', source: 'qualify', target: 'order', label: 'Питає про замовлення' },
    {
      id: 'e3',
      source: 'qualify',
      target: 'support',
      label: 'Технічна проблема',
      backLabel: 'Інше питання',
      bidirectional: true,
    },
    { id: 'e4', source: 'order', target: 'status', label: 'Успіх', color: '#219754' },
    { id: 'e5', source: 'order', target: 'operator', label: 'Помилка', color: '#A82525' },
    { id: 'e6', source: 'support', target: 'operator', label: 'Просить людину' },
    { id: 'e7', source: 'status', target: 'end' },
  ]);

  const flow = ref<InstanceType<typeof VFlow> | null>(null);
  const selected = ref<VFlowSelection | null>(null);
  const readonly = ref(false);
  let seq = 1;

  const selectedNode = computed(() =>
    selected.value?.type === 'node' ? nodes.value.find(n => n.id === selected.value!.id) : undefined
  );
  const selectedEdge = computed(() =>
    selected.value?.type === 'edge' ? edges.value.find(e => e.id === selected.value!.id) : undefined
  );

  // Правило застосунку. Вбудовані (дублікат, вхід у «Початок» тощо) компонент перевіряє сам
  const isValidConnection = ({ source, target }: VFlowConnection) => {
    const isTool = (id: string) => nodes.value.find(n => n.id === id)?.subtitle === kinds.tool.label;
    return isTool(source) && isTool(target) ? 'Після інструмента не може йти ще один інструмент' : true;
  };

  const issues = ref<VFlowIssue[]>([]);
  const lastError = ref('');

  /** Граф з помилками, який міг прийти з бекенду */
  function breakGraph() {
    edges.value = [
      ...edges.value,
      { id: `bad-${seq++}`, source: 'support', target: 'removed-node' },
      { id: `bad-${seq++}`, source: 'operator', target: 'start', label: 'У початок' },
    ];
    nodes.value = [...nodes.value, make(`lost-${seq++}`, 'say', 'Загублена фраза', '', { x: 620, y: 730 })];
  }

  const selectIssue = ({ nodeId, edgeId }: VFlowIssue) =>
    (selected.value = nodeId ? { type: 'node', id: nodeId } : { type: 'edge', id: edgeId! });

  function onConnect(connection: VFlowConnection) {
    lastError.value = '';
    const id = `new-edge-${seq++}`;
    edges.value = [...edges.value, { id, ...connection, label: 'Нова умова' }];
    selected.value = { type: 'edge', id };
  }

  function onRemove({ nodeIds, edgeIds }: { nodeIds: string[]; edgeIds: string[] }) {
    nodes.value = nodes.value.filter(n => !nodeIds.includes(n.id));
    edges.value = edges.value.filter(e => !edgeIds.includes(e.id));
  }

  function onDrop({ event, position }: { event: DragEvent; position: VFlowPoint }) {
    const kind = event.dataTransfer?.getData('text/plain') as Kind;
    if (!kinds[kind]) return;
    const id = `new-node-${seq++}`;
    nodes.value = [...nodes.value, make(id, kind, kinds[kind].label, '', position)];
    selected.value = { type: 'node', id };
  }

  // ---------------- Перегляд пройденого шляху ----------------
  const visited = ['start', 'qualify', 'order', 'operator'];
  const pathNodes = nodes.value.map(n => ({ ...n, active: visited.includes(n.id) }));
  const pathEdges = edges.value.map(e => ({ ...e, active: ['e1', 'e2', 'e5'].includes(e.id) }));

  const step = (id: string) => {
    const { title, subtitle, icon, color } = pathNodes.find(n => n.id === id)!;
    return { nodeId: id, title: title!, subtitle, icon, color };
  };
  const link = (title: string, to: number, hint: string) => {
    const { title: label, color } = step(visited[to]);
    return { type: 'link' as const, title, label, color, hint, to };
  };
  const details: VFlowDetailsItem[] = [
    { ...step('start'), sections: [link('Куди пішли далі', 1, 'Одразу, без умови')] },
    {
      ...step('qualify'),
      stats: [
        { label: 'Початок', value: '0:00' },
        { label: 'Тривав', value: '9 с' },
        { label: 'Реплік', value: 2 },
      ],
      sections: [
        link('Звідки перейшли', 0, 'Одразу, без умови'),
        { type: 'text', title: 'Завдання кроку', text: 'З’ясувати, з чим звертається клієнт, і його номер замовлення' },
        {
          type: 'messages',
          title: 'Що сказали',
          messages: [
            { role: 'assistant', text: 'Вітаю! Чим можу допомогти?', meta: 'Агент · 0:00' },
            { role: 'user', text: 'Де моє замовлення 1024?', meta: 'Абонент · 0:04' },
          ],
        },
        link('Куди пішли далі', 2, 'Умова: Питає про замовлення'),
      ],
    },
    {
      ...step('order'),
      stats: [{ label: 'Початок', value: '0:09' }],
      sections: [
        link('Звідки перейшли', 1, 'Умова: Питає про замовлення'),
        {
          type: 'exchange',
          title: 'Інструменти',
          items: [
            {
              title: 'find_order',
              status: 'Помилка',
              error: true,
              sent: { title: 'Зібрали й передали', data: '{"number": "1024", "phone": "+380 50 000 00 00"}' },
              received: { title: 'Отримали', data: 'CRM не відповідає' },
            },
          ],
        },
        link('Куди пішли далі', 3, 'Інструмент повернув помилку'),
      ],
    },
    {
      ...step('operator'),
      sections: [
        link('Звідки перейшли', 2, 'Інструмент повернув помилку'),
        { type: 'fields', title: 'Переведення', data: { номер: '+380 44 000 00 00', очікування: '12 с' } },
      ],
    },
  ];

  function openDetails(node: VFlowNode) {
    const current = visited.indexOf(node.id);
    const { title, subtitle, icon, color } = node;
    modalManager.open({
      component: VFlowDetails,
      title: 'Крок сценарію',
      props:
        current < 0
          ? { items: [{ title: title!, subtitle, icon, color, notice: 'Розмова сюди не заходила' }] }
          : { items: details, current },
    });
  }

  const detailsCode = `<VFlow :nodes="nodes" :edges="edges" readonly @node-click="open" />

const open = node =>
  $modal.open({
    title: 'Крок сценарію',
    component: VFlowDetails,
    props: {
      current: 0, // індекс кроку, з якого почати
      items: [
        {
          nodeId: 'order', title: 'Знайти замовлення', subtitle: 'Інструмент', icon: 'settings', color: '#E08A00',
          stats: [{ label: 'Початок', value: '0:09' }],
          sections: [
            { type: 'text', title: 'Завдання', text: '…' },
            { type: 'fields', title: 'Дані', data: { номер: 1024 } }, // об'єкт або рядок з JSON
            { type: 'messages', title: 'Що сказали', messages: [{ role: 'user', text: '…', meta: '0:04' }] },
            {
              type: 'exchange', title: 'Інструменти',
              items: [{ title: 'find_order', status: 'Успіх', sent: { title: 'Передали', data }, received: { title: 'Отримали', data } }],
            },
            { type: 'link', title: 'Куди далі', label: 'Оператор', hint: 'Умова: …', to: 1 },
          ],
        },
      ],
    },
  });`;

  const usageCode = `<script setup>
  import { ref } from 'vue';
  import { VFlow } from 'voiptime-components';

  const nodes = ref([
    { id: 'start', x: 0, y: 0, title: 'Початок', icon: 'player_start', input: false },
    { id: 'agent', x: 0, y: 160, title: 'Субагент', icon: 'conversation_bot' },
  ]);
  const edges = ref([{ id: 'e1', source: 'start', target: 'agent', label: 'Умова' }]);
  const selected = ref(null);

  // Зв'язки додає й видаляє застосунок: він знає правила свого графа
  const onConnect = c => edges.value.push({ id: crypto.randomUUID(), ...c });
  const onRemove = ({ nodeIds, edgeIds }) => {
    nodes.value = nodes.value.filter(n => !nodeIds.includes(n.id));
    edges.value = edges.value.filter(e => !edgeIds.includes(e.id));
  };
<\/script>

<template>
  <VFlow v-model:nodes="nodes" v-model:selected="selected" :edges="edges" @connect="onConnect" @remove="onRemove" />
</template>`;

  const propsSections: TableSection[] = [
    {
      title: 'Props',
      rows: [
        {
          name: 'v-model:nodes',
          type: 'VFlowNode[]',
          default: '—',
          description:
            '{ id, x, y, title?, subtitle?, description?, icon?, color?, input?, output?, draggable?, deletable?, error?, active?, data? }',
        },
        {
          name: 'edges',
          type: 'VFlowEdge[]',
          default: '—',
          description:
            '{ id, source, target, label?, bidirectional?, backLabel?, color?, dashed?, deletable?, error?, active?, data? }',
        },
        {
          name: 'v-model:selected',
          type: "{ type: 'node' | 'edge', id } | null",
          default: 'null',
          description: 'Обраний вузол або зв’язок',
        },
        {
          name: 'readonly',
          type: 'boolean',
          default: 'false',
          description: 'Лише перегляд: масштаб, рух полотна й вибір',
        },
        { name: 'height', type: 'number | string', default: '600', description: 'Висота полотна' },
        { name: 'nodeWidth', type: 'number', default: '260', description: 'Ширина вузла, px' },
        { name: 'minZoom / maxZoom', type: 'number', default: '0.2 / 2', description: 'Межі масштабу' },
        { name: 'snap', type: 'number', default: '10', description: 'Крок прив’язки, px. 0 — вимкнено' },
        {
          name: 'showGrid / showControls',
          type: 'boolean',
          default: 'true',
          description: 'Крапки на тлі / кнопки масштабу',
        },
        { name: 'zoomOnWheel', type: 'boolean', default: 'false', description: 'Масштаб коліщатком без Ctrl' },
        {
          name: 'isValidConnection',
          type: '({ source, target }) => boolean | string',
          default: '—',
          description: 'Своє правило. Рядок — причина відмови для користувача',
        },
        {
          name: 'singleEdgePerPair',
          type: 'boolean',
          default: 'false',
          description: 'Між двома вузлами лише один зв’язок у будь-якому напрямі',
        },
        { name: 'validate', type: 'boolean', default: 'true', description: 'Перевіряти граф і підсвічувати проблеми' },
      ],
    },
    {
      title: 'Events',
      rows: [
        {
          name: 'node-click',
          type: '(node) => void',
          description: 'Клік без перетягування, Enter або пробіл на вузлі',
        },
        { name: 'connect', type: '({ source, target }) => void', description: 'Користувач з’єднав вузли' },
        {
          name: 'connect-error',
          type: '({ source, target, code, message }) => void',
          description: 'Зв’язок відхилено: self, duplicate, reverse, no-input, no-output, unknown-node, custom',
        },
        {
          name: 'issues',
          type: '(VFlowIssue[]) => void',
          description: 'Проблеми графа: { code, severity, nodeId?, edgeId?, message }. Без UI — validateFlow()',
        },
        {
          name: 'remove',
          type: '({ nodeIds, edgeIds }) => void',
          description: 'Delete на обраному; разом із вузлом — його зв’язки',
        },
        {
          name: 'drop',
          type: '({ event, position }) => void',
          description: 'Елемент кинуто на полотно, position — у координатах графа',
        },
        { name: 'viewport-change', type: '({ x, y, zoom }) => void', description: 'Зсув або масштаб змінено' },
      ],
    },
    {
      title: 'VFlowDetails',
      rows: [
        {
          name: 'items',
          type: 'VFlowDetailsItem[]',
          description:
            'Кроки по черзі: { title, subtitle?, icon?, color?, stats?, notice?, sections?, nodeId?, passLabel? }. Однаковий nodeId — кілька проходів вузла',
        },
        {
          name: 'v-model:current',
          type: 'number',
          default: '0',
          description: 'Індекс показаного кроку. Без v-model компонент гортає сам',
        },
        {
          name: 'sections',
          type: 'text | fields | messages | exchange | link | custom',
          description: 'Розділи кроку. custom малює слот #custom="{ section, item }"',
        },
      ],
    },
    {
      title: 'Slots / методи',
      rows: [
        { name: '#node', type: '{ node, selected }', description: 'Свій вигляд вузла' },
        { name: '#edge-label', type: '{ edge, selected }', description: 'Свій підпис зв’язку' },
        { name: '#panel', type: '—', description: 'Панель поверх полотна (палітра)' },
        { name: 'fitView() / autoLayout()', type: 'expose', description: 'Вписати граф / розкласти автоматично' },
        {
          name: 'zoomBy(k) / screenToFlow(p) / removeSelected()',
          type: 'expose',
          description: 'Масштаб, перерахунок координат, видалення обраного',
        },
      ],
    },
  ];
</script>

<template>
  <div class="demo-flow">
    <DocSection
      description="Тягніть вузли, ведіть зв'язок від нижньої точки, кидайте нові вузли з палітри. Delete — видалити, стрілки — зсунути, Ctrl + коліщатко — масштаб."
      title="Сценарій агента"
    >
      <div class="demo-flow__toolbar">
        <VButton @click="flow?.autoLayout()">Вирівняти</VButton>
        <VButton @click="breakGraph">Додати помилки</VButton>
        <VCheckbox v-model="readonly" label="Лише перегляд" />
        <span v-if="lastError" class="demo-flow__error">{{ lastError }}</span>
      </div>
      <div class="demo-flow__editor">
        <div class="demo-flow__palette">
          <div
            v-for="kind in palette"
            :key="kind"
            class="demo-flow__kind"
            draggable="true"
            @dragstart="$event.dataTransfer!.setData('text/plain', kind)"
          >
            <i :style="{ background: kinds[kind].color }" />{{ kinds[kind].label }}
          </div>
        </div>
        <VFlow
          ref="flow"
          v-model:nodes="nodes"
          v-model:selected="selected"
          :edges="edges"
          :height="640"
          :is-valid-connection="isValidConnection"
          :readonly="readonly"
          single-edge-per-pair
          @connect="onConnect"
          @connect-error="lastError = $event.message"
          @issues="issues = $event"
          @drop="onDrop"
          @remove="onRemove"
        />

        <div class="demo-flow__side">
          <template v-if="selectedNode">
            <b>{{ selectedNode.subtitle }}</b>
            <VInput v-model="selectedNode.title" label="Назва" />
            <VInput v-model="selectedNode.description" label="Опис" />
          </template>
          <template v-else-if="selectedEdge">
            <b>Зв'язок</b>
            <VInput v-model="selectedEdge.label" label="Умова" />
            <VCheckbox v-model="selectedEdge.bidirectional" label="В обидва боки" />
            <VInput v-if="selectedEdge.bidirectional" v-model="selectedEdge.backLabel" label="Умова повернення" />
          </template>
          <span v-else>Оберіть вузол або зв'язок</span>

          <div v-if="issues.length" class="demo-flow__issues">
            <b>Проблеми: {{ issues.length }}</b>
            <div v-for="(issue, i) in issues" :key="i" :class="`is-${issue.severity}`" @click="selectIssue(issue)">
              {{ issue.message }} ({{ issue.nodeId || issue.edgeId }})
            </div>
          </div>
        </div>
      </div>
    </DocSection>

    <DocSection
      description="readonly + active: яким шляхом пішла розмова. Клік по вузлу відкриває VFlowDetails."
      title="Пройдений шлях"
    >
      <VFlow :edges="pathEdges" :height="420" :nodes="pathNodes" readonly @node-click="openDetails" />
      <DocCodeBlock :code="detailsCode" language="vue" />
    </DocSection>

    <DocSection title="Використання">
      <DocCodeBlock :code="usageCode" language="vue" />
    </DocSection>

    <DocSection title="API">
      <DocPropsTable :sections="propsSections" />
    </DocSection>
  </div>
</template>

<style lang="scss" scoped>
  .demo-flow {
    &__toolbar {
      display: flex;
      align-items: center;
      gap: 12px;
      margin-bottom: 16px;
    }

    &__editor {
      display: grid;
      grid-template-columns: 190px minmax(0, 1fr) 260px;
      gap: 16px;
    }

    &__side {
      display: flex;
      flex-direction: column;
      gap: 12px;
      padding: 16px;
      border: 1px solid var(--color-gray-5);
      border-radius: 12px;
      font-size: 14px;
    }

    &__error,
    &__issues .is-error {
      color: var(--color-danger-main);
      font-size: 13px;
    }

    &__issues {
      display: flex;
      flex-direction: column;
      gap: 8px;
      margin-top: auto;
      font-size: 13px;
      cursor: pointer;
    }

    &__palette {
      display: flex;
      flex-direction: column;
      gap: 4px;
      padding: 8px;
      border: 1px solid var(--color-gray-5);
      border-radius: 8px;
      background: var(--color-white);
    }

    &__kind {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 6px 8px;
      border-radius: 6px;
      font-size: 13px;
      cursor: grab;

      &:hover {
        background: var(--color-primary-light);
      }

      i {
        width: 8px;
        height: 8px;
        border-radius: 50%;
      }
    }
  }
</style>
