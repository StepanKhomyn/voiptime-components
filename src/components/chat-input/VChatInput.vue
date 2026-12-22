<script lang="ts" setup>
  import { tooltipDirective as vTooltip } from '@/directives/tooltip/tooltip';
  import { computed, nextTick, onBeforeUnmount, onMounted, ref, useSlots, watch } from 'vue';
  import VButton from '@/components/button/VButton.vue';
  import VIcon from '@/components/icon/VIcon.vue';
  import { useI18n } from '@/locales/useI18n';
  import { LOCALE_KEYS } from '@/locales/types';
  import type { VChatInputEmits, VChatInputProps } from './types';

  const props = withDefaults(defineProps<VChatInputProps>(), {
    modelValue: undefined,
    placeholder: '',
    disabled: false,
    loading: false,
    submitKey: 'enter',
    minLength: 1,
    maxHeight: 200,
    hint: undefined,
    clearOnSubmit: true,
    autofocus: false,
    ariaLabel: '',
    compact: false,
    history: true,
    historyButton: false,
    historyItems: undefined,
    historyKey: '',
    historyLimit: 50,
  });
  const emit = defineEmits<VChatInputEmits>();
  const { t } = useI18n();

  const root = ref<HTMLElement | null>(null);
  const field = ref<HTMLTextAreaElement | null>(null);
  const focused = ref(false);
  // працює і з v-model, і без нього
  const local = ref(props.modelValue ?? '');
  watch(
    () => props.modelValue,
    v => {
      if (v !== undefined && v !== local.value) local.value = v;
    },
  );
  const text = computed({
    get: () => local.value,
    set: v => {
      local.value = v;
      emit('update:modelValue', v);
    },
  });

  const slots = useSlots();
  // немає кнопок зліва — текст і «Надіслати» в одному рядку, без порожньої панелі під полем
  const inline = computed(() => !props.compact && !slots.prefix && !(props.history && props.historyButton));

  const canSend = computed(
    () => !props.disabled && !props.loading && text.value.trim().length >= Math.max(1, props.minLength),
  );
  const hintText = computed(() => {
    if (props.hint === false) return '';
    if (props.hint) return props.hint;
    return t(props.submitKey === 'enter' ? LOCALE_KEYS.CHAT_INPUT_HINT_ENTER : LOCALE_KEYS.CHAT_INPUT_HINT_CTRL);
  });

  // ── історія ──
  function readStored(): string[] {
    if (!props.historyKey || typeof localStorage === 'undefined') return [];
    try {
      const v = JSON.parse(localStorage.getItem(props.historyKey) || '[]');
      return Array.isArray(v) ? v.filter(x => typeof x === 'string') : [];
    } catch {
      return [];
    }
  }
  const ownItems = ref<string[]>(readStored());
  const items = computed(() => props.historyItems ?? ownItems.value);
  function setItems(next: string[]) {
    const list = next.slice(0, Math.max(1, props.historyLimit));
    ownItems.value = list;
    emit('update:historyItems', list);
    if (props.historyKey && typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem(props.historyKey, JSON.stringify(list));
      } catch {
        /* сховище повне чи заборонене — історія лишається в пам'яті */
      }
    }
  }
  function remember(value: string) {
    if (!props.history) return;
    setItems([value, ...items.value.filter(x => x !== value)]);
  }
  function removeItem(value: string) {
    setItems(items.value.filter(x => x !== value));
    nextTick(() => searchField.value?.focus());
  }
  function clearItems() {
    setItems([]);
    open.value = false;
    focus();
  }

  // ↑ / ↓ у полі: гортаємо надіслане; чернетку не губимо
  let cursor = -1;
  let draft = '';
  watch(text, v => {
    if (cursor >= 0 && v !== items.value[cursor]) cursor = -1;
  });
  function recall(step: 1 | -1): boolean {
    const list = items.value;
    if (!list.length) return false;
    const next = cursor + step;
    if (next < -1 || next >= list.length) return false;
    if (cursor === -1) draft = text.value;
    cursor = next;
    text.value = next === -1 ? draft : list[next];
    nextTick(() => {
      const el = field.value;
      if (el) el.selectionStart = el.selectionEnd = el.value.length;
    });
    return true;
  }

  // список історії над полем
  const open = ref(false);
  const query = ref('');
  const active = ref(0);
  const searchField = ref<HTMLInputElement | null>(null);
  const listEl = ref<HTMLElement | null>(null);
  const filtered = computed(() => {
    const q = query.value.trim().toLowerCase();
    return q ? items.value.filter(x => x.toLowerCase().includes(q)) : items.value;
  });
  watch(filtered, () => (active.value = 0));

  function toggleHistory() {
    if (props.disabled) return;
    open.value = !open.value;
    if (open.value) {
      query.value = '';
      active.value = 0;
      nextTick(() => searchField.value?.focus());
    }
  }
  function pick(value: string) {
    text.value = value;
    cursor = -1;
    open.value = false;
    nextTick(() => {
      focus();
      const el = field.value;
      if (el) el.selectionStart = el.selectionEnd = el.value.length;
    });
  }
  function onListKeydown(e: KeyboardEvent) {
    const n = filtered.value.length;
    if (e.key === 'Escape') {
      e.preventDefault();
      open.value = false;
      focus();
    } else if (e.key === 'ArrowDown' && n) {
      e.preventDefault();
      active.value = (active.value + 1) % n;
    } else if (e.key === 'ArrowUp' && n) {
      e.preventDefault();
      active.value = (active.value - 1 + n) % n;
    } else if (e.key === 'Enter' && n) {
      e.preventDefault();
      pick(filtered.value[active.value]);
    } else return;
    nextTick(() => listEl.value?.querySelector('.is-active')?.scrollIntoView({ block: 'nearest' }));
  }
  function onDocPointer(e: PointerEvent) {
    if (open.value && root.value && !root.value.contains(e.target as Node)) open.value = false;
  }

  // поле росте разом з текстом до maxHeight, далі — прокрутка всередині
  function resize() {
    const el = field.value;
    if (!el) return;
    el.style.height = 'auto';
    const h = el.scrollHeight;
    if (!h) {
      el.style.height = '';
      return;
    }
    el.style.height = `${Math.min(h, props.maxHeight)}px`;
    el.style.overflowY = h > props.maxHeight ? 'auto' : 'hidden';
  }
  watch(text, () => nextTick(resize));

  function submit() {
    if (!canSend.value) return;
    const value = text.value.trim();
    remember(value);
    cursor = -1;
    draft = '';
    emit('submit', value);
    if (props.clearOnSubmit) text.value = '';
  }

  function onKeydown(e: KeyboardEvent) {
    if (e.isComposing) return;
    const el = field.value;
    if (props.history && el && !e.shiftKey && !e.altKey && !e.ctrlKey && !e.metaKey) {
      // ↑ — лише з першого рядка, ↓ — лише з останнього, щоб не заважати рухатись по тексту
      if (e.key === 'ArrowUp' && !el.value.slice(0, el.selectionStart).includes('\n') && recall(1)) {
        e.preventDefault();
        return;
      }
      if (e.key === 'ArrowDown' && cursor >= 0 && !el.value.slice(el.selectionEnd).includes('\n') && recall(-1)) {
        e.preventDefault();
        return;
      }
    }
    if (e.key !== 'Enter') return;
    const mod = e.ctrlKey || e.metaKey;
    if (props.submitKey === 'enter' ? e.shiftKey : !mod) return; // новий рядок
    e.preventDefault();
    submit();
  }

  function focus() {
    field.value?.focus();
  }

  onMounted(() => {
    // історія ззовні ще порожня, а в localStorage щось є — віддаємо збережене
    if (props.historyItems && !props.historyItems.length && ownItems.value.length) {
      emit('update:historyItems', ownItems.value);
    }
    resize();
    if (props.autofocus) focus();
    document.addEventListener('pointerdown', onDocPointer);
  });
  onBeforeUnmount(() => document.removeEventListener('pointerdown', onDocPointer));

  defineExpose({ focus, submit, resize, clearHistory: clearItems });
</script>

<template>
  <div
    ref="root"
    class="vt-chat-input"
    :class="{
      'vt-chat-input--focused': focused || open,
      'vt-chat-input--disabled': disabled,
      'vt-chat-input--compact': compact,
      'vt-chat-input--inline': inline,
      'vt-chat-input--ready': canSend,
    }"
  >
    <Transition name="vt-chat-input-pop">
      <div v-if="open" class="vt-chat-input__history" @keydown="onListKeydown">
        <div class="vt-chat-input__history-head">
          <VIcon name="input_search" width="16" height="16" />
          <input
            ref="searchField"
            v-model="query"
            class="vt-chat-input__history-search"
            :placeholder="t(LOCALE_KEYS.CHAT_INPUT_HISTORY_SEARCH)"
            :aria-label="t(LOCALE_KEYS.CHAT_INPUT_HISTORY_SEARCH)"
          />
          <button v-if="items.length" type="button" class="vt-chat-input__history-clear" @click="clearItems">
            {{ t(LOCALE_KEYS.CHAT_INPUT_HISTORY_CLEAR) }}
          </button>
        </div>
        <ul v-if="filtered.length" ref="listEl" class="vt-chat-input__history-list" role="listbox">
          <li
            v-for="(item, i) in filtered"
            :key="`${i}:${item}`"
            class="vt-chat-input__history-item"
            :class="{ 'is-active': i === active }"
            role="option"
            :aria-selected="i === active"
            @mouseenter="active = i"
            @click="pick(item)"
          >
            <span class="vt-chat-input__history-text">{{ item }}</span>
            <button
              type="button"
              class="vt-chat-input__history-remove"
              :aria-label="t(LOCALE_KEYS.CHAT_INPUT_HISTORY_REMOVE)"
              v-tooltip="t(LOCALE_KEYS.CHAT_INPUT_HISTORY_REMOVE)"
              data-placement="top"
              @click.stop="removeItem(item)"
            >
              <VIcon name="input_close" width="14" height="14" />
            </button>
          </li>
        </ul>
        <div v-else class="vt-chat-input__history-empty">
          {{ t(items.length ? LOCALE_KEYS.CHAT_INPUT_HISTORY_NOT_FOUND : LOCALE_KEYS.CHAT_INPUT_HISTORY_EMPTY) }}
        </div>
      </div>
    </Transition>

    <div class="vt-chat-input__container" @click.self="focus">
      <textarea
        ref="field"
        v-model="text"
        class="vt-chat-input__field"
        rows="1"
        :placeholder="placeholder || t(LOCALE_KEYS.CHAT_INPUT_PLACEHOLDER)"
        :disabled="disabled"
        :aria-label="ariaLabel || placeholder || t(LOCALE_KEYS.CHAT_INPUT_PLACEHOLDER)"
        @keydown="onKeydown"
        @focus="focused = true"
        @blur="focused = false"
      ></textarea>
      <div class="vt-chat-input__toolbar" @click.self="focus">
        <div class="vt-chat-input__tools">
          <slot name="prefix" />
          <button
            v-if="history && historyButton"
            type="button"
            class="vt-chat-input__tool"
            :class="{ 'is-on': open }"
            :disabled="disabled"
            :aria-label="t(LOCALE_KEYS.CHAT_INPUT_HISTORY)"
            :aria-expanded="open"
            v-tooltip="t(LOCALE_KEYS.CHAT_INPUT_HISTORY)"
            data-placement="top"
            @click="toggleHistory"
          >
            <VIcon name="client_history" width="18" height="18" />
            <span v-if="items.length && !compact" class="vt-chat-input__tool-count">{{ items.length }}</span>
          </button>
        </div>
        <div class="vt-chat-input__actions">
          <slot name="actions" />
          <VButton
            class="vt-chat-input__send"
            type="primary"
            shape="circle"
            icon="message_send_message"
            :loading="loading"
            :disabled="!canSend"
            :aria-label="t(LOCALE_KEYS.CHAT_INPUT_SEND)"
            @click="submit"
          />
        </div>
      </div>
    </div>
    <div v-if="hintText || $slots.hint" class="vt-chat-input__hint">
      <slot name="hint">{{ hintText }}</slot>
    </div>
  </div>
</template>
