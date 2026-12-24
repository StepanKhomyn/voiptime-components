import type { VChatFile, VChatUploadProps } from '../chat-files/types';
import type { VChatHistoryId, VChatHistoryItem } from '../chat-history/types';
import type { VConversationMessage } from '../conversation/types';
import type { VOrbLevel, VOrbState } from '../orb/types';

export interface VChatProps extends VChatUploadProps {
  /** Повідомлення відкритого чату */
  messages?: VConversationMessage[];
  /** Список чатів для бокової панелі */
  chats?: VChatHistoryItem[];
  /** Відкритий чат (v-model:activeId). null — новий, ще порожній чат */
  activeId?: VChatHistoryId | null;
  /** Бокова панель з історією чатів */
  sidebar?: boolean;
  /** Панель розгорнута (v-model:sidebarOpen) */
  sidebarOpen?: boolean;
  /** Заголовок над перепискою. Не задано — назва відкритого чату */
  title?: string;
  /** Привітання на порожньому чаті */
  greeting?: string;
  /** Підказки-запити під полем на порожньому чаті: клік — надіслати */
  suggestions?: string[];
  placeholder?: string;
  /** AI думає: індикатор у переписці, надіслати ще не можна */
  thinking?: boolean;
  thinkingText?: string;
  thinkingHint?: string;
  /** Стан і гучність кулі (див. VOrb) */
  orbState?: VOrbState;
  orbLevel?: VOrbLevel;
  colors?: string[];
  /** Ширина колонки переписки, px */
  maxWidth?: number;
  /** Ключ localStorage для ↑ / ↓ у полі (див. VChatInput) */
  historyKey?: string;
  /** Кнопка «Повторити» під останньою відповіддю */
  retryable?: boolean;
  /**
   * Перегляд файлу з переписки у вікні: повертає текст або Blob (pdf і зображення показуються як є, Excel — таблицею).
   * Без preview натискання на файл одразу дає подію download
   */
  preview?: (file: VChatFile, message: VConversationMessage) => Promise<string | Blob>;
  /** Поле недоступне */
  disabled?: boolean;
}

export interface VChatEmits {
  'update:activeId': [id: VChatHistoryId | null];
  'update:sidebarOpen': [open: boolean];
  'update:files': [files: VChatFile[]];
  /** З файлами текст може бути порожнім. Не вдалося надіслати — поверніть файли через v-model:files */
  submit: [text: string, files: VChatFile[]];
  /** Функція upload не змогла завантажити файл */
  'upload-error': [error: unknown, file: File];
  /** Завантажити файл з переписки: кнопка в перегляді або, без preview, натискання на файл */
  download: [file: VChatFile, message: VConversationMessage];
  /** Почати новий чат */
  new: [];
  select: [id: VChatHistoryId];
  rename: [id: VChatHistoryId, title: string];
  delete: [id: VChatHistoryId];
  pin: [id: VChatHistoryId, pinned: boolean];
  retry: [message: VConversationMessage, index: number];
}
