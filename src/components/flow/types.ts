import type { IconName } from '../icon/icons';
import type { VTagColor } from '../tag/types';

export interface VFlowPoint {
  x: number;
  y: number;
}

export interface VFlowRect extends VFlowPoint {
  w: number;
  h: number;
}

export interface VFlowNode<T = any> {
  id: string;
  /** Лівий верхній кут у координатах полотна */
  x: number;
  y: number;
  title?: string;
  /** Підпис над заголовком (тип вузла) */
  subtitle?: string;
  description?: string;
  icon?: IconName;
  /** Колір акценту: будь-яке CSS-значення */
  color?: string;
  /** Чи можна вести зв'язок у вузол (за замовчуванням true) */
  input?: boolean;
  /** Чи можна вести зв'язок з вузла (за замовчуванням true) */
  output?: boolean;
  draggable?: boolean;
  deletable?: boolean;
  /** Текст помилки: вузол підсвічується, текст — у підказці */
  error?: string;
  /** Підсвітка, напр. пройдений шлях */
  active?: boolean;
  /** Довільні дані застосунку */
  data?: T;
}

export interface VFlowEdge<T = any> {
  id: string;
  source: string;
  target: string;
  label?: string;
  /** Підпис зворотного напряму (target → source), показується разом з bidirectional */
  backLabel?: string;
  /** Зв'язок працює в обидва боки: стрілки на обох кінцях */
  bidirectional?: boolean;
  color?: string;
  dashed?: boolean;
  deletable?: boolean;
  error?: string;
  active?: boolean;
  data?: T;
}

export interface VFlowViewport extends VFlowPoint {
  zoom: number;
}

export interface VFlowConnection {
  source: string;
  target: string;
}

/**
 * Чому зв'язок неможливий або некоректний:
 * self — вузол сам із собою; duplicate — такий уже є; reverse — є зустрічний (singleEdgePerPair);
 * no-input / no-output — вузол не приймає / не має виходів; unknown-node — вузла не існує;
 * custom — відхилив isValidConnection
 */
export type VFlowConnectionErrorCode =
  | 'self'
  | 'duplicate'
  | 'reverse'
  | 'no-input'
  | 'no-output'
  | 'unknown-node'
  | 'custom';

export interface VFlowConnectionError extends VFlowConnection {
  code: VFlowConnectionErrorCode;
  message: string;
}

/** duplicate-id — два вузли з однаковим id; unreachable — до вузла не дійти від початку */
export type VFlowIssueCode = VFlowConnectionErrorCode | 'duplicate-id' | 'unreachable';

export interface VFlowIssue {
  code: VFlowIssueCode;
  severity: 'error' | 'warning';
  nodeId?: string;
  edgeId?: string;
  /** Текст поточною мовою (у події issues; validateFlow повертає лише коди) */
  message?: string;
}

export interface VFlowRules {
  /** Між двома вузлами лише один зв'язок, незалежно від напряму */
  singleEdgePerPair?: boolean;
}

export interface VFlowSelection {
  type: 'node' | 'edge';
  id: string;
}

export interface VFlowLayoutOptions {
  /** Відстань між рівнями, px */
  rankGap?: number;
  /** Відстань між вузлами одного рівня, px */
  nodeGap?: number;
}

export interface VFlowProps extends VFlowRules {
  nodes: VFlowNode[];
  edges: VFlowEdge[];
  /** v-model:selected */
  selected?: VFlowSelection | null;
  /** Лише перегляд: без перетягування, з'єднання й видалення */
  readonly?: boolean;
  /** Висота полотна (число — px) */
  height?: number | string;
  /** Ширина вузла, px */
  nodeWidth?: number;
  minZoom?: number;
  maxZoom?: number;
  /** Прив'язка до сітки, px (0 — вимкнено) */
  snap?: number;
  showGrid?: boolean;
  showControls?: boolean;
  /** Масштаб коліщатком без Ctrl. Якщо false, коліщатко прокручує сторінку */
  zoomOnWheel?: boolean;
  /** Перевіряти граф: підсвічувати помилки й повідомляти про них подією issues */
  validate?: boolean;
  /** Додаткова перевірка нового зв'язку. Рядок — причина відмови, яку побачить користувач */
  isValidConnection?: (connection: VFlowConnection) => boolean | string;
}

export interface VFlowEmits {
  /** Нові координати після перетягування, стрілок або авторозкладки */
  (e: 'update:nodes', nodes: VFlowNode[]): void;
  (e: 'update:selected', selection: VFlowSelection | null): void;
  /** Клік (без перетягування), Enter або пробіл на вузлі — напр. відкрити подробиці */
  (e: 'node-click', node: VFlowNode): void;
  /** Користувач з'єднав вузли. Зв'язок додає застосунок */
  (e: 'connect', connection: VFlowConnection): void;
  /** Користувач відпустив зв'язок на вузлі, з яким з'єднати не можна */
  (e: 'connect-error', error: VFlowConnectionError): void;
  /** Змінився перелік проблем графа */
  (e: 'issues', issues: VFlowIssue[]): void;
  /** Користувач натиснув Delete. Видаляє застосунок; edgeIds містить і зв'язки видалених вузлів */
  (e: 'remove', payload: { nodeIds: string[]; edgeIds: string[] }): void;
  /** Щось кинули на полотно (HTML5 drag & drop), напр. тип вузла з палітри */
  (e: 'drop', payload: { event: DragEvent; position: VFlowPoint }): void;
  (e: 'viewport-change', viewport: VFlowViewport): void;
}

export interface VFlowNodeSlotProps {
  node: VFlowNode;
  selected: boolean;
}

// ---------------- VFlowDetails ----------------

/** Дані: об'єкт або рядок з JSON показуємо таблицею, решту — текстом */
export interface VFlowDetailsData {
  title?: string;
  data?: unknown;
  emptyText?: string;
}

export interface VFlowDetailsTextSection {
  type: 'text';
  title?: string;
  text: string;
}

export interface VFlowDetailsFieldsSection extends VFlowDetailsData {
  type: 'fields';
}

export interface VFlowDetailsMessagesSection {
  type: 'messages';
  title?: string;
  /** meta — підпис над реплікою (хто, коли); user — справа */
  messages: { role: 'user' | 'assistant'; text: string; meta?: string }[];
}

/** Обмін з інструментом чи API: що передали й що отримали */
export interface VFlowDetailsExchange {
  title: string;
  status?: string;
  /** За замовчуванням success, а з error — danger */
  statusColor?: VTagColor;
  error?: boolean;
  sent?: VFlowDetailsData;
  received?: VFlowDetailsData;
}

export interface VFlowDetailsExchangeSection {
  type: 'exchange';
  title?: string;
  items: VFlowDetailsExchange[];
}

/** Перехід до іншого елемента: to — його індекс в items */
export interface VFlowDetailsLinkSection {
  type: 'link';
  title?: string;
  label: string;
  hint?: string;
  color?: string;
  to: number;
}

/** Вміст малює слот #custom */
export interface VFlowDetailsCustomSection {
  type: 'custom';
  title?: string;
  data?: any;
}

export type VFlowDetailsSection =
  | VFlowDetailsTextSection
  | VFlowDetailsFieldsSection
  | VFlowDetailsMessagesSection
  | VFlowDetailsExchangeSection
  | VFlowDetailsLinkSection
  | VFlowDetailsCustomSection;

export interface VFlowDetailsItem {
  /** Елементи з однаковим nodeId — кілька проходів того самого вузла, між ними є перемикач */
  nodeId?: string;
  /** Підпис у перемикачі проходів; без нього — номер */
  passLabel?: string;
  title: string;
  subtitle?: string;
  icon?: IconName;
  color?: string;
  stats?: { label: string; value: string | number }[];
  /** Повідомлення замість даних або над ними, напр. «Сюди не заходили» */
  notice?: string;
  sections?: VFlowDetailsSection[];
}

export interface VFlowDetailsProps {
  /** Кроки по черзі: стрілки гортають їх у цьому порядку. Який показано — v-model:current (індекс) */
  items: VFlowDetailsItem[];
}
