/** Якою клавішею надсилати: enter — Enter (Shift+Enter — новий рядок), ctrl-enter — Ctrl/⌘+Enter */
export type VChatInputSubmitKey = 'enter' | 'ctrl-enter';

export interface VChatInputProps {
  /** Текст (v-model) */
  modelValue?: string;
  placeholder?: string;
  /** Поле й кнопка недоступні */
  disabled?: boolean;
  /** Відповідь ще готується: писати можна, надіслати — ні (кнопка з лоадером) */
  loading?: boolean;
  submitKey?: VChatInputSubmitKey;
  /** Мінімальна довжина тексту без пробілів, щоб надіслати */
  minLength?: number;
  /** Максимальна висота поля, px — далі прокрутка всередині */
  maxHeight?: number;
  /** Підказка під полем. Не задано — про клавіші; false — без підказки */
  hint?: string | false;
  /** Очищати поле після submit */
  clearOnSubmit?: boolean;
  autofocus?: boolean;
  /** aria-label поля (якщо немає видимого підпису) */
  ariaLabel?: string;
  /** Компактно: поле й кнопки в один рядок (напр. під голосовою розмовою) */
  compact?: boolean;

  /** Історія надісланого: ↑ / ↓ у полі гортають попередні повідомлення, як у терміналі */
  history?: boolean;
  /** Кнопка зі списком надісланого (з пошуком) у панелі поля. За замовчуванням прихована */
  historyButton?: boolean;
  /** Список історії ззовні (v-model:historyItems), найновіше — першим. Не задано — компонент веде свій */
  historyItems?: string[];
  /** Ключ localStorage — щоб історія жила між перезавантаженнями */
  historyKey?: string;
  /** Скільки повідомлень пам'ятати */
  historyLimit?: number;
}

export interface VChatInputEmits {
  'update:modelValue': [value: string];
  'update:historyItems': [items: string[]];
  submit: [text: string];
}
