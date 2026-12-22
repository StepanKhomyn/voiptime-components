<script lang="ts" setup>
  import { tooltipDirective as vTooltip } from '@/directives/tooltip/tooltip';
  import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue';
  import VIcon from '@/components/icon/VIcon.vue';
  import { useI18n } from '@/locales/useI18n';
  import { LOCALE_KEYS } from '@/locales/types';
  import type { VChatHistoryEmits, VChatHistoryId, VChatHistoryItem, VChatHistoryProps } from './types';

  const props = withDefaults(defineProps<VChatHistoryProps>(), {
    chats: () => [],
    activeId: null,
    searchable: true,
    groupByDate: true,
    newChat: true,
    renamable: true,
    deletable: true,
    pinnable: true,
  });
  const emit = defineEmits<VChatHistoryEmits>();
  const { t, locale } = useI18n();

  const query = ref('');
  const hasMenu = computed(() => props.renamable || props.deletable || props.pinnable);

  const DAY = 86_400_000;
  const toTime = (v: VChatHistoryItem['updatedAt']) => (v == null ? 0 : new Date(v).getTime() || 0);

  interface Group {
    key: string;
    label: string;
    items: VChatHistoryItem[];
  }

  const groups = computed<Group[]>(() => {
    const q = query.value.trim().toLowerCase();
    const list = props.chats
      .filter(c => !q || (c.title || '').toLowerCase().includes(q))
      .slice()
      .sort((a, b) => toTime(b.updatedAt) - toTime(a.updatedAt));

    const out: Group[] = [];
    const push = (key: string, label: string, item: VChatHistoryItem) => {
      let g = out.find(x => x.key === key);
      if (!g) out.push((g = { key, label, items: [] }));
      g.items.push(item);
    };

    const pinned = list.filter(c => c.pinned);
    if (pinned.length) out.push({ key: 'pinned', label: t(LOCALE_KEYS.CHAT_HISTORY_PINNED), items: pinned });
    const rest = list.filter(c => !c.pinned);
    if (!props.groupByDate) {
      if (rest.length) out.push({ key: 'all', label: '', items: rest });
      return out;
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const start = today.getTime();
    const month = new Intl.DateTimeFormat(locale.value, { month: 'long', year: 'numeric' });
    for (const c of rest) {
      const time = toTime(c.updatedAt);
      if (time >= start) push('today', t(LOCALE_KEYS.CHAT_HISTORY_TODAY), c);
      else if (time >= start - DAY) push('yesterday', t(LOCALE_KEYS.CHAT_HISTORY_YESTERDAY), c);
      else if (time >= start - 7 * DAY) push('week', t(LOCALE_KEYS.CHAT_HISTORY_WEEK), c);
      else if (time >= start - 30 * DAY) push('month', t(LOCALE_KEYS.CHAT_HISTORY_MONTH), c);
      else {
        const d = new Date(time);
        const label = month.format(d);
        push(`m${d.getFullYear()}-${d.getMonth()}`, label.charAt(0).toUpperCase() + label.slice(1), c);
      }
    }
    return out;
  });
  const isEmpty = computed(() => !groups.value.length);

  function select(c: VChatHistoryItem) {
    if (editing.value === c.id) return;
    emit('update:activeId', c.id);
    emit('select', c.id);
  }

  // ── меню «⋯» ──
  const menuFor = ref<VChatHistoryId | null>(null);
  function toggleMenu(id: VChatHistoryId) {
    menuFor.value = menuFor.value === id ? null : id;
  }
  function onDocPointer(e: PointerEvent) {
    if (menuFor.value == null) return;
    const target = e.target as HTMLElement;
    if (!target.closest('.vt-chat-history__menu, .vt-chat-history__more')) menuFor.value = null;
  }
  function onDocKey(e: KeyboardEvent) {
    if (e.key === 'Escape') menuFor.value = null;
  }
  onMounted(() => {
    document.addEventListener('pointerdown', onDocPointer);
    document.addEventListener('keydown', onDocKey);
  });
  onBeforeUnmount(() => {
    document.removeEventListener('pointerdown', onDocPointer);
    document.removeEventListener('keydown', onDocKey);
  });

  // ── перейменування на місці ──
  const editing = ref<VChatHistoryId | null>(null);
  const draft = ref('');
  const editInput = ref<HTMLInputElement[] | HTMLInputElement | null>(null);
  function startRename(c: VChatHistoryItem) {
    menuFor.value = null;
    editing.value = c.id;
    draft.value = c.title;
    nextTick(() => {
      const el = Array.isArray(editInput.value) ? editInput.value[0] : editInput.value;
      el?.focus();
      el?.select();
    });
  }
  function commitRename(c: VChatHistoryItem) {
    if (editing.value !== c.id) return;
    const title = draft.value.trim();
    editing.value = null;
    if (title && title !== c.title) emit('rename', c.id, title);
  }
  function cancelRename() {
    editing.value = null;
  }

  function pin(c: VChatHistoryItem) {
    menuFor.value = null;
    emit('pin', c.id, !c.pinned);
  }
  function remove(c: VChatHistoryItem) {
    menuFor.value = null;
    emit('delete', c.id);
  }
</script>

<template>
  <nav class="vt-chat-history" :aria-label="t(LOCALE_KEYS.CHAT_TOGGLE_SIDEBAR)">
    <div v-if="newChat || searchable || $slots.header" class="vt-chat-history__head">
      <slot name="header" />
      <button v-if="newChat" type="button" class="vt-chat-history__new" @click="emit('new')">
        <span class="vt-chat-history__new-icon"><VIcon name="actions_add" width="16" height="16" /></span>
        {{ t(LOCALE_KEYS.CHAT_HISTORY_NEW) }}
      </button>
      <label v-if="searchable" class="vt-chat-history__search">
        <VIcon name="input_search" width="16" height="16" />
        <input
          v-model="query"
          type="search"
          :placeholder="t(LOCALE_KEYS.CHAT_HISTORY_SEARCH)"
          :aria-label="t(LOCALE_KEYS.CHAT_HISTORY_SEARCH)"
        />
      </label>
    </div>

    <div class="vt-chat-history__list">
      <div v-if="isEmpty" class="vt-chat-history__empty">
        <slot name="empty">
          {{ t(query ? LOCALE_KEYS.CHAT_HISTORY_NOT_FOUND : LOCALE_KEYS.CHAT_HISTORY_EMPTY) }}
        </slot>
      </div>

      <section v-for="g in groups" :key="g.key" class="vt-chat-history__group">
        <h3 v-if="g.label" class="vt-chat-history__label">{{ g.label }}</h3>
        <ul>
          <li
            v-for="c in g.items"
            :key="c.id"
            class="vt-chat-history__item"
            :class="{ 'is-active': c.id === activeId, 'is-menu': menuFor === c.id, 'is-editing': editing === c.id }"
          >
            <input
              v-if="editing === c.id"
              ref="editInput"
              v-model="draft"
              class="vt-chat-history__rename"
              @keydown.enter.prevent="commitRename(c)"
              @keydown.esc.prevent="cancelRename"
              @blur="commitRename(c)"
            />
            <button
              v-else
              type="button"
              class="vt-chat-history__link"
              :aria-current="c.id === activeId ? 'page' : undefined"
              v-tooltip="(el: HTMLElement) => (el.scrollWidth > el.clientWidth ? c.title : '')"
              data-placement="right"
              @click="select(c)"
              @dblclick="renamable && startRename(c)"
            >
              <slot name="item" :chat="c">{{ c.title || t(LOCALE_KEYS.CHAT_HISTORY_UNTITLED) }}</slot>
            </button>

            <button
              v-if="hasMenu && editing !== c.id"
              type="button"
              class="vt-chat-history__more"
              :aria-label="t(LOCALE_KEYS.CHAT_HISTORY_MORE)"
              :aria-expanded="menuFor === c.id"
              @click.stop="toggleMenu(c.id)"
            >
              <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
                <circle cx="3.5" cy="8" r="1.25" />
                <circle cx="8" cy="8" r="1.25" />
                <circle cx="12.5" cy="8" r="1.25" />
              </svg>
            </button>

            <Transition name="vt-chat-history-menu">
              <div v-if="menuFor === c.id" class="vt-chat-history__menu" role="menu">
                <button v-if="pinnable" type="button" role="menuitem" @click="pin(c)">
                  <VIcon :name="c.pinned ? 'conversation_unpin' : 'conversation_pin'" width="16" height="16" />
                  {{ t(c.pinned ? LOCALE_KEYS.CHAT_HISTORY_UNPIN : LOCALE_KEYS.CHAT_HISTORY_PIN) }}
                </button>
                <button v-if="renamable" type="button" role="menuitem" @click="startRename(c)">
                  <VIcon name="actions_edit" width="16" height="16" />
                  {{ t(LOCALE_KEYS.CHAT_HISTORY_RENAME) }}
                </button>
                <button v-if="deletable" type="button" role="menuitem" class="is-danger" @click="remove(c)">
                  <VIcon name="actions_delete" width="16" height="16" />
                  {{ t(LOCALE_KEYS.CHAT_HISTORY_DELETE) }}
                </button>
              </div>
            </Transition>
          </li>
        </ul>
      </section>
    </div>

    <div v-if="$slots.footer" class="vt-chat-history__foot">
      <slot name="footer" />
    </div>
  </nav>
</template>
