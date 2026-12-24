<script lang="ts" setup>
  import { tooltipDirective as vTooltip } from '@/directives/tooltip/tooltip';
  import { computed, nextTick, onBeforeUnmount, onMounted, ref, useSlots, watch } from 'vue';
  import VOrb from '@/components/orb/VOrb.vue';
  import VChatFiles from '@/components/chat-files/VChatFiles.vue';
  import VChatFileViewer from '@/components/chat-files/VChatFileViewer.vue';
  import type { VChatFile } from '@/components/chat-files/types';
  import VIcon from '@/components/icon/VIcon.vue';
  import VThinking from '@/components/thinking/VThinking.vue';
  import { ORB_COLORS } from '@/components/orb/renderer';
  import { useI18n } from '@/locales/useI18n';
  import { LOCALE_KEYS } from '@/locales/types';
  import type { VConversationEmits, VConversationMessage, VConversationProps } from './types';

  const props = withDefaults(defineProps<VConversationProps>(), {
    messages: () => [],
    variant: 'bubble',
    avatar: undefined,
    avatarSize: 28,
    orbState: 'idle',
    orbLevel: 0,
    colors: () => ORB_COLORS,
    thinking: false,
    thinkingText: '',
    thinkingHint: '',
    emptyText: '',
    emptyDescription: '',
    copyable: false,
    retryable: false,
    autoScroll: true,
    maxWidth: 0,
    preview: undefined,
  });

  const emit = defineEmits<VConversationEmits>();
  const slots = useSlots();
  const { t } = useI18n();
  const scroller = ref<HTMLElement | null>(null);
  const inner = ref<HTMLElement | null>(null);
  const showAvatar = computed(() => props.avatar ?? props.variant === 'bubble');
  const hasActions = computed(() => props.copyable || props.retryable || !!slots.actions);
  // plain (як у Claude): маленька куля-«підпис» під останньою відповіддю — говорить, поки та друкується
  const signature = computed(() => props.variant === 'plain' && !showAvatar.value);
  // meta: рядок або масив частин; порожні частини відкидаємо
  const metaParts = (m: VConversationMessage) =>
    (Array.isArray(m.meta) ? m.meta : m.meta ? [m.meta] : []).filter(p => p != null && String(p).trim() !== '');
  const hasMeta = (m: VConversationMessage) => !!slots.meta || metaParts(m).length > 0;

  const showFooter = (m: VConversationMessage, i: number) => {
    if (m.role === 'assistant') return (signature.value && i === lastAssistant.value) || (!m.streaming && (hasMeta(m) || hasActions.value));
    return m.role === 'user' && !!m.content && props.copyable && props.variant === 'plain';
  };

  const keyOf = (m: VConversationMessage, i: number) => m.id ?? `i${i}`;
  // ті, що були на старті, не анімуємо — лише нові
  let initial = new Set<string | number>();
  const isNew = (m: VConversationMessage, i: number) => !initial.has(keyOf(m, i));

  const lastAssistant = computed(() => {
    for (let i = props.messages.length - 1; i >= 0; i--) if (props.messages[i].role === 'assistant') return i;
    return -1;
  });

  // ── файли: перегляд у вікні або одразу завантаження ──
  const viewed = ref<{ file: VChatFile; message: VConversationMessage } | null>(null);
  function openFile(file: VChatFile, message: VConversationMessage) {
    if (props.preview) viewed.value = { file, message };
    else emit('download', file, message);
  }

  // ── копіювання ──
  const copied = ref<string | number | null>(null);
  let copiedTimer: ReturnType<typeof setTimeout> | undefined;
  async function copy(m: VConversationMessage, i: number) {
    try {
      await navigator.clipboard.writeText(m.content);
    } catch {
      return;
    }
    copied.value = keyOf(m, i);
    clearTimeout(copiedTimer);
    copiedTimer = setTimeout(() => (copied.value = null), 1600);
  }

  // ── прокрутка: тримаємось низу, поки користувач сам не відгорнув угору ──
  let stick = true;
  const away = ref(false); // далеко від низу — показуємо кнопку «вниз»
  function onScroll() {
    const el = scroller.value;
    if (!el) return;
    const gap = el.scrollHeight - el.scrollTop - el.clientHeight;
    stick = gap < 80;
    away.value = gap > 160;
  }
  function scrollToBottom(smooth = true) {
    const el = scroller.value;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: smooth ? 'smooth' : 'auto' });
    stick = true;
    away.value = false;
  }
  watch(
    () => [props.messages.length, props.messages[props.messages.length - 1]?.content, props.thinking],
    async () => {
      if (!props.autoScroll) return;
      const last = props.messages[props.messages.length - 1];
      if (!stick && last?.role !== 'user') return;
      await nextTick();
      scrollToBottom();
    },
    { flush: 'post' },
  );

  let resize: ResizeObserver | null = null;
  onMounted(() => {
    initial = new Set(props.messages.map(keyOf));
    scrollToBottom(false);
    if (typeof ResizeObserver !== 'undefined' && inner.value) {
      // вміст виріс (слот footer, шрифти) — лишаємось унизу, якщо там і були
      resize = new ResizeObserver(() => {
        if (props.autoScroll && stick) scrollToBottom(false);
        else onScroll();
      });
      resize.observe(inner.value);
    }
  });
  onBeforeUnmount(() => {
    resize?.disconnect();
    clearTimeout(copiedTimer);
  });

  defineExpose({ scrollToBottom });
</script>

<template>
  <div class="vt-conversation" :class="`vt-conversation--${variant}`">
    <div ref="scroller" class="vt-conversation__scroller" role="log" @scroll.passive="onScroll">
      <div ref="inner" class="vt-conversation__inner" :style="maxWidth ? { maxWidth: `${maxWidth}px` } : undefined">
        <div v-if="!messages.length && !thinking" class="vt-conversation__empty">
          <slot name="empty">
            <VOrb :size="56" :colors="colors" state="idle" />
            <div class="vt-conversation__empty-title">{{ emptyText || t(LOCALE_KEYS.CONVERSATION_EMPTY) }}</div>
            <div v-if="emptyDescription" class="vt-conversation__empty-text">{{ emptyDescription }}</div>
          </slot>
        </div>

        <div
          v-for="(m, i) in messages"
          :key="keyOf(m, i)"
          class="vt-conversation__row"
          :class="[
            `vt-conversation__row--${m.role}`,
            { 'is-new': isNew(m, i), 'is-last': i === lastAssistant, 'has-avatar': showAvatar },
          ]"
        >
          <VOrb
            v-if="showAvatar && m.role === 'assistant'"
            class="vt-conversation__avatar"
            :size="avatarSize"
            :state="i === lastAssistant ? orbState : 'idle'"
            :level="i === lastAssistant ? orbLevel : 0"
            :colors="colors"
            :glow="false"
          />
          <div class="vt-conversation__body">
            <div class="vt-conversation__message" :class="{ 'is-streaming': m.streaming }">
              <VChatFiles
                v-if="m.files?.length"
                class="vt-conversation__files"
                :class="{ 'has-text': m.content }"
                :files="m.files"
                @open="file => openFile(file, m)"
              />
              <slot name="message" :message="m" :index="i">{{ m.content }}</slot>
            </div>
            <div v-if="showFooter(m, i)" class="vt-conversation__footer">
              <VOrb
                v-if="signature && m.role === 'assistant' && i === lastAssistant"
                class="vt-conversation__signature"
                :size="22"
                :state="m.streaming ? 'talking' : orbState"
                :level="m.streaming ? 0.35 : orbLevel"
                :colors="colors"
                :glow="false"
              />
              <div v-if="hasActions && !m.streaming" class="vt-conversation__actions">
                <button
                  v-if="copyable"
                  type="button"
                  class="vt-conversation__action"
                  :aria-label="t(copied === keyOf(m, i) ? LOCALE_KEYS.CONVERSATION_COPIED : LOCALE_KEYS.CONVERSATION_COPY)"
                  v-tooltip="t(copied === keyOf(m, i) ? LOCALE_KEYS.CONVERSATION_COPIED : LOCALE_KEYS.CONVERSATION_COPY)"
                  data-placement="top"
                  @click="copy(m, i)"
                >
                  <svg v-if="copied === keyOf(m, i)" width="16" height="16" viewBox="0 0 20 20" fill="none">
                    <path d="M5 10.5l3.2 3.2L15 7" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
                  </svg>
                  <VIcon v-else name="actions_copy" width="16" height="16" />
                </button>
                <template v-if="m.role === 'assistant'">
                  <button
                    v-if="retryable && i === lastAssistant"
                    type="button"
                    class="vt-conversation__action"
                    :aria-label="t(LOCALE_KEYS.CONVERSATION_RETRY)"
                    v-tooltip="t(LOCALE_KEYS.CONVERSATION_RETRY)"
                    data-placement="top"
                    @click="emit('retry', m, i)"
                  >
                    <VIcon name="arrows_reload" width="16" height="16" />
                  </button>
                  <slot name="actions" :message="m" :index="i" />
                </template>
              </div>
              <span v-if="hasMeta(m) && !m.streaming" class="vt-conversation__meta">
                <slot name="meta" :message="m" :index="i">
                  <template v-for="(part, k) in metaParts(m)" :key="k">
                    <span v-if="k" class="vt-conversation__meta-dot" aria-hidden="true">·</span>
                    <span>{{ part }}</span>
                  </template>
                </slot>
              </span>
            </div>
            <div v-else-if="metaParts(m).length && m.role !== 'assistant'" class="vt-conversation__meta">
              {{ metaParts(m).join(' · ') }}
            </div>
          </div>
        </div>

        <div v-if="thinking" class="vt-conversation__row vt-conversation__row--thinking is-new">
          <slot name="thinking">
            <VThinking :text="thinkingText" :hint="thinkingHint" :colors="colors" :orb-size="avatarSize" />
          </slot>
        </div>

        <slot name="footer" />
      </div>
    </div>

    <VChatFileViewer
      v-if="viewed && preview"
      :file="viewed.file"
      :files="viewed.message.files ?? []"
      :load="file => preview!(file, viewed!.message)"
      @select="file => (viewed = { file, message: viewed!.message })"
      @download="emit('download', viewed.file, viewed.message)"
      @close="viewed = null"
    />

    <Transition name="vt-conversation-fab">
      <button
        v-if="away"
        type="button"
        class="vt-conversation__down"
        :aria-label="t(LOCALE_KEYS.CONVERSATION_SCROLL_DOWN)"
        v-tooltip="t(LOCALE_KEYS.CONVERSATION_SCROLL_DOWN)"
        data-placement="top"
        @click="scrollToBottom()"
      >
        <VIcon name="arrows_down" width="20" height="20" />
      </button>
    </Transition>
  </div>
</template>
