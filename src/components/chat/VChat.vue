<script lang="ts" setup>
  import { tooltipDirective as vTooltip } from '@/directives/tooltip/tooltip';
  import { computed, nextTick, ref, watch } from 'vue';
  import VOrb from '@/components/orb/VOrb.vue';
  import VChatInput from '@/components/chat-input/VChatInput.vue';
  import VConversation from '@/components/conversation/VConversation.vue';
  import VChatHistory from '@/components/chat-history/VChatHistory.vue';
  import { ORB_COLORS } from '@/components/orb/renderer';
  import { useI18n } from '@/locales/useI18n';
  import { LOCALE_KEYS } from '@/locales/types';
  import type { VChatHistoryId } from '../chat-history/types';
  import type { VChatEmits, VChatProps } from './types';

  const props = withDefaults(defineProps<VChatProps>(), {
    messages: () => [],
    chats: () => [],
    activeId: null,
    sidebar: true,
    sidebarOpen: true,
    title: undefined,
    greeting: '',
    suggestions: () => [],
    placeholder: '',
    thinking: false,
    thinkingText: '',
    thinkingHint: '',
    orbState: 'idle',
    orbLevel: 0,
    colors: () => ORB_COLORS,
    maxWidth: 720,
    historyKey: '',
    retryable: true,
    preview: undefined,
    disabled: false,
    upload: undefined,
    files: undefined,
    accept: undefined,
    maxSize: 0,
    maxFiles: 0,
    attachHint: '',
  });
  const emit = defineEmits<VChatEmits>();
  const { t } = useI18n();

  // панель: працює і з v-model:sidebarOpen, і без нього
  const open = ref(props.sidebarOpen);
  watch(
    () => props.sidebarOpen,
    v => (open.value = v),
  );
  function toggleSidebar(v = !open.value) {
    open.value = v;
    emit('update:sidebarOpen', v);
  }

  const started = computed(() => props.messages.length > 0 || props.thinking);
  const streaming = computed(() => props.messages.some(m => m.streaming));
  const busy = computed(() => props.thinking || streaming.value);
  const heading = computed(() => {
    if (props.title !== undefined) return props.title;
    const chat = props.chats.find(c => c.id === props.activeId);
    return chat ? chat.title || t(LOCALE_KEYS.CHAT_HISTORY_UNTITLED) : '';
  });

  const input = ref<InstanceType<typeof VChatInput> | null>(null);
  // одна історія ↑ / ↓ на обидва поля (привітання й переписка)
  const sent = ref<string[]>([]);
  // на вузькому екрані панель перекриває чат — після вибору ховаємо її
  const root = ref<HTMLElement | null>(null);
  const narrow = () => (root.value?.clientWidth ?? 1000) < 760;

  function startNew() {
    emit('update:activeId', null);
    emit('new');
    if (narrow()) toggleSidebar(false);
    nextTick(() => input.value?.focus());
  }
  let selected: VChatHistoryId | null = null;
  function select(id: VChatHistoryId) {
    selected = id;
    emit('update:activeId', id);
    emit('select', id);
    if (narrow()) toggleSidebar(false);
  }
  watch(
    () => props.activeId,
    (id, before) => {
      // файли — для чату, у якому їх додали; після першого повідомлення новий чат лише отримує id
      if (before != null || id === selected) input.value?.clearFiles();
      selected = null;
      // новий чат — одразу в поле
      nextTick(() => input.value?.focus());
    },
  );

  // файл можна кинути будь-де в чат; кинутий на саме поле обробляє VChatInput
  const dragging = ref(false);
  const dragsFiles = (e: DragEvent) => !!props.upload && !!e.dataTransfer?.types.includes('Files');
  function onDragover(e: DragEvent) {
    if (!dragsFiles(e)) return;
    e.preventDefault();
    dragging.value = !props.disabled;
  }
  function onDragleave(e: DragEvent) {
    if (!root.value?.contains(e.relatedTarget as Node | null)) dragging.value = false;
  }
  function onDrop(e: DragEvent) {
    dragging.value = false;
    if (e.defaultPrevented || !dragsFiles(e)) return;
    e.preventDefault();
    input.value?.addFiles(e.dataTransfer?.files);
  }

  defineExpose({ focus: () => input.value?.focus(), toggleSidebar });
</script>

<template>
  <div
    ref="root"
    class="vt-chat"
    :class="{ 'vt-chat--sidebar': sidebar && open, 'vt-chat--started': started }"
    @dragover="onDragover"
    @dragleave="onDragleave"
    @drop="onDrop"
  >
    <template v-if="sidebar">
      <aside class="vt-chat__sidebar" :aria-hidden="!open">
        <div class="vt-chat__sidebar-inner">
          <VChatHistory
            :chats="chats"
            :active-id="activeId"
            @new="startNew"
            @select="select"
            @rename="(id, title) => emit('rename', id, title)"
            @delete="id => emit('delete', id)"
            @pin="(id, pinned) => emit('pin', id, pinned)"
          >
            <template #header>
              <div class="vt-chat__brand">
                <slot name="brand" />
                <button
                  type="button"
                  class="vt-chat__icon-btn"
                  :aria-label="t(LOCALE_KEYS.CHAT_TOGGLE_SIDEBAR)"
                  v-tooltip="t(LOCALE_KEYS.CHAT_TOGGLE_SIDEBAR)"
                  data-placement="bottom"
                  @click="toggleSidebar(false)"
                >
                  <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                    <rect x="2.75" y="3.75" width="14.5" height="12.5" rx="2.5" stroke="currentColor" stroke-width="1.5" />
                    <path d="M7.5 4v12" stroke="currentColor" stroke-width="1.5" />
                  </svg>
                </button>
              </div>
            </template>
            <template v-if="$slots['sidebar-footer']" #footer>
              <slot name="sidebar-footer" />
            </template>
          </VChatHistory>
        </div>
      </aside>
      <div class="vt-chat__scrim" @click="toggleSidebar(false)" />
    </template>

    <main class="vt-chat__main">
      <header class="vt-chat__header">
        <template v-if="sidebar && !open">
          <button
            type="button"
            class="vt-chat__icon-btn"
            :aria-label="t(LOCALE_KEYS.CHAT_TOGGLE_SIDEBAR)"
            v-tooltip="t(LOCALE_KEYS.CHAT_TOGGLE_SIDEBAR)"
            data-placement="bottom"
            @click="toggleSidebar(true)"
          >
            <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <rect x="2.75" y="3.75" width="14.5" height="12.5" rx="2.5" stroke="currentColor" stroke-width="1.5" />
              <path d="M7.5 4v12" stroke="currentColor" stroke-width="1.5" />
            </svg>
          </button>
          <button
            type="button"
            class="vt-chat__icon-btn"
            :aria-label="t(LOCALE_KEYS.CHAT_HISTORY_NEW)"
            v-tooltip="t(LOCALE_KEYS.CHAT_HISTORY_NEW)"
            data-placement="bottom"
            @click="startNew"
          >
            <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <path d="M10 4.5v11M4.5 10h11" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
            </svg>
          </button>
        </template>
        <Transition name="vt-chat-fade" mode="out-in">
          <div :key="heading" class="vt-chat__title">{{ started ? heading : '' }}</div>
        </Transition>
        <div class="vt-chat__header-actions"><slot name="header-actions" /></div>
      </header>

      <Transition name="vt-chat-fade" mode="out-in">
        <!-- переписка -->
        <div v-if="started" :key="`c-${activeId ?? 'new'}`" class="vt-chat__body">
          <VConversation
            :messages="messages"
            variant="plain"
            :thinking="thinking"
            :thinking-text="thinkingText"
            :thinking-hint="thinkingHint"
            :orb-state="orbState"
            :orb-level="orbLevel"
            :colors="colors"
            :max-width="maxWidth"
            copyable
            :retryable="retryable && !busy"
            :preview="preview"
            @retry="(m, i) => emit('retry', m, i)"
            @download="(file, m) => emit('download', file, m)"
          >
            <template v-if="$slots.message" #message="scope"><slot name="message" v-bind="scope" /></template>
            <template v-if="$slots.actions" #actions="scope"><slot name="actions" v-bind="scope" /></template>
            <template v-if="$slots.meta" #meta="scope"><slot name="meta" v-bind="scope" /></template>
          </VConversation>
        </div>

        <!-- новий чат: привітання й підказки по центру -->
        <div v-else :key="`w-${activeId ?? 'new'}`" class="vt-chat__welcome">
          <div class="vt-chat__welcome-inner" :style="{ maxWidth: `${maxWidth}px` }">
            <div class="vt-chat__greeting">
              <VOrb :size="44" :colors="colors" :state="orbState" :level="orbLevel" />
              <h2>
                <slot name="greeting">{{ greeting || t(LOCALE_KEYS.CHAT_GREETING) }}</slot>
              </h2>
            </div>
            <div v-if="suggestions.length" class="vt-chat__suggestions">
              <button v-for="s in suggestions" :key="s" type="button" class="vt-chat__suggestion" @click="input?.send(s)">
                {{ s }}
              </button>
            </div>
          </div>
        </div>
      </Transition>

      <!-- поле завжди внизу — однаково і в новому чаті, і в переписці -->
      <div class="vt-chat__composer" :style="{ maxWidth: `${maxWidth + 40}px` }">
        <VChatInput
          ref="input"
          :class="{ 'vt-chat-input--dragging': dragging }"
          :placeholder="placeholder"
          :loading="busy"
          :disabled="disabled"
          v-model:history-items="sent"
          :history-key="historyKey"
          :hint="false"
          :upload="upload"
          :files="files"
          :accept="accept"
          :max-size="maxSize"
          :max-files="maxFiles"
          :attach-hint="attachHint"
          autofocus
          @update:files="list => emit('update:files', list)"
          @upload-error="(error, file) => emit('upload-error', error, file)"
          @submit="(text, list) => emit('submit', text, list)"
        >
          <template v-if="$slots.tools" #prefix><slot name="tools" /></template>
        </VChatInput>
      </div>
    </main>
  </div>
</template>
