/**
 * Стан кулі:
 * - idle — спокій, ледь пливе;
 * - thinking — AI працює: рівний темп, «дихає» центр;
 * - connecting — підключення: пульсує яскравість;
 * - listening — слухає користувача: реагує на `level` (мікрофон);
 * - talking — говорить агент: реагує на `level` (голос агента), обертається в інший бік.
 */
export type VOrbState = 'idle' | 'thinking' | 'connecting' | 'listening' | 'talking';

/** Гучність 0..1: число або функція, яку куля опитує щокадру (напр. () => conversation.getOutputVolume()) */
export type VOrbLevel = number | (() => number);

export interface VOrbProps {
  /** Діаметр, px */
  size?: number;
  /** Стан кулі */
  state?: VOrbState;
  /** Гучність 0..1 для listening / talking */
  level?: VOrbLevel;
  /** Кольори «рідини» (2–6 hex). За замовчуванням — палітра бібліотеки */
  colors?: string[];
  /** Світіння навколо кулі (сильніше, коли звучить голос) */
  glow?: boolean;
}

/** Запис: адреса, Blob або функція, що завантажує його в момент натискання */
export type VOrbPlayerSource = string | Blob | (() => string | Blob | Promise<string | Blob>);

export interface VOrbPlayerProps {
  /** Що відтворювати. Не задано — кнопка неактивна */
  src?: VOrbPlayerSource | null;
  /** Діаметр, px */
  size?: number;
  /** Рядок (напр. id голосу), за яким обираються кольори: той самий рядок — ті самі кольори */
  seed?: string;
  /** Свої кольори; мають перевагу над seed */
  colors?: string[];
  /** Світіння навколо кулі */
  glow?: boolean;
  /** Показувати іконку лише під час наведення, фокуса й відтворення */
  iconOnHover?: boolean;
  disabled?: boolean;
  /** Підказки кнопки. Не задано — «Прослухати» / «Зупинити» */
  playLabel?: string;
  stopLabel?: string;
}

export interface VOrbPlayerEmits {
  play: [];
  /** Зупинено або запис закінчився */
  stop: [];
  /** load — не вдалося завантажити (кинула функція src), play — не вдалося відтворити */
  error: [error: unknown, stage: 'load' | 'play'];
}
