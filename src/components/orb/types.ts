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
