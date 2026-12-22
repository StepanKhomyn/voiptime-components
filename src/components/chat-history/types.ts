export type VChatHistoryId = string | number;

export interface VChatHistoryItem {
  id: VChatHistoryId;
  /** Назва чату. Порожня — «Без назви» */
  title: string;
  /** Коли чат востаннє змінювався — за цим групуємо: сьогодні, вчора, 7 днів… */
  updatedAt?: Date | string | number;
  /** Закріплений — завжди зверху */
  pinned?: boolean;
}

export interface VChatHistoryProps {
  chats?: VChatHistoryItem[];
  /** Відкритий чат (v-model:activeId) */
  activeId?: VChatHistoryId | null;
  /** Поле пошуку */
  searchable?: boolean;
  /** Групувати за датою: сьогодні, вчора, попередні 7 / 30 днів, далі — за місяцями */
  groupByDate?: boolean;
  /** Кнопка «Новий чат» зверху */
  newChat?: boolean;
  /** Дії з чатом у меню «⋯» */
  renamable?: boolean;
  deletable?: boolean;
  pinnable?: boolean;
}

export interface VChatHistoryEmits {
  'update:activeId': [id: VChatHistoryId];
  select: [id: VChatHistoryId];
  new: [];
  rename: [id: VChatHistoryId, title: string];
  delete: [id: VChatHistoryId];
  pin: [id: VChatHistoryId, pinned: boolean];
}
