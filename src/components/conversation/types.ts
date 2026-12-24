import type { VChatFile } from '../chat-files/types';
import type { VOrbLevel, VOrbState } from '../orb/types';

export type VConversationRole = 'user' | 'assistant' | 'error' | 'system';

export interface VConversationMessage {
  /** Ключ повідомлення (бажано — щоб нові повідомлення плавно з'являлись) */
  id?: string | number;
  role: VConversationRole;
  content: string;
  /** Файли повідомлення: картками над текстом, натискання — подія download */
  files?: VChatFile[] | null;
  /** Дрібний текст під повідомленням: рядок або кілька частин, що виводяться через «·» (модель, час, вартість…) */
  meta?: string | string[];
  /** Відповідь ще друкується — в кінці блимає курсор */
  streaming?: boolean;
}

/**
 * bubble — обидві сторони в «бульбашках», у агента — куля-аватар (голосова розмова);
 * plain — відповіді простим текстом на всю ширину, як у чатах з AI
 */
export type VConversationVariant = 'bubble' | 'plain';

export interface VConversationProps {
  messages?: VConversationMessage[];
  variant?: VConversationVariant;
  /** Куля-аватар біля повідомлень агента */
  avatar?: boolean;
  /** Діаметр кулі-аватара, px */
  avatarSize?: number;
  /** Стан кулі біля останнього повідомлення агента (напр. talking, поки агент говорить) */
  orbState?: VOrbState;
  /** Гучність для цієї кулі (див. VOrb) */
  orbLevel?: VOrbLevel;
  /** Кольори куль (див. VOrb) */
  colors?: string[];
  /** Показати індикатор «думаю» в кінці */
  thinking?: boolean;
  thinkingText?: string;
  thinkingHint?: string;
  /** Заголовок порожнього стану (або слот empty) */
  emptyText?: string;
  /** Другий рядок порожнього стану */
  emptyDescription?: string;
  /** Кнопка «Копіювати» під повідомленнями */
  copyable?: boolean;
  /** Кнопка «Повторити» під останньою відповіддю агента (подія retry) */
  retryable?: boolean;
  /** Прокручувати донизу при нових повідомленнях (якщо користувач не відгорнув угору) */
  autoScroll?: boolean;
  /** Максимальна ширина колонки повідомлень, px (по центру). 0 — на всю ширину */
  maxWidth?: number;
  /**
   * Перегляд файлу з переписки у вікні: повертає текст або Blob (pdf і зображення показуються як є, Excel — таблицею).
   * Без preview натискання на файл одразу дає подію download
   */
  preview?: (file: VChatFile, message: VConversationMessage) => Promise<string | Blob>;
}

export interface VConversationEmits {
  /** Згенерувати останню відповідь ще раз */
  retry: [message: VConversationMessage, index: number];
  /** Завантажити файл повідомлення: кнопка в перегляді або, без preview, натискання на файл */
  download: [file: VChatFile, message: VConversationMessage];
}
