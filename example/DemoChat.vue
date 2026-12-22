<script lang="ts" setup>
  import { computed, onBeforeUnmount, ref } from 'vue';
  import VChat from '@/components/chat/VChat.vue';
  import type { VChatHistoryId, VChatHistoryItem, VConversationMessage } from '@/index';
  import DocSection from './helper/DocSection.vue';
  import DocPreview from './helper/DocPreview.vue';
  import DocPropsTable, { TableSection } from './helper/DocPropsTable.vue';

  const HOUR = 3_600_000;
  const DAY = 24 * HOUR;
  const now = Date.now();

  interface DemoChat extends VChatHistoryItem {
    messages: VConversationMessage[];
  }

  const chats = ref<DemoChat[]>([
    {
      id: 'a',
      title: 'Статус замовлення ORDER-12345',
      updatedAt: now - 2 * HOUR,
      messages: [
        { id: 1, role: 'user', content: 'Добрий день, мені потрібна допомога із замовленням ORDER-12345' },
        {
          id: 2,
          role: 'assistant',
          content:
            'Вітаю! Замовлення ORDER-12345 оформлене 15 березня, зараз воно в дорозі.\n\nОрієнтовна доставка — завтра до 18:00. Хочете, надішлю номер для відстеження в SMS?',
          meta: ['Claude Sonnet 5.6', '1.4 с', '0.0021 $'],
        },
      ],
    },
    { id: 'b', title: 'Скрипт для вхідних дзвінків', updatedAt: now - DAY - HOUR, messages: [], pinned: true },
    { id: 'c', title: 'Аналіз пропущених дзвінків за тиждень', updatedAt: now - 3 * DAY, messages: [] },
    { id: 'd', title: 'Відповідь клієнту про повернення', updatedAt: now - 12 * DAY, messages: [] },
    { id: 'e', title: 'Налаштування IVR-меню', updatedAt: now - 70 * DAY, messages: [] },
  ]);
  // у решти демо-чатів — коротка переписка за назвою
  chats.value.forEach(c => {
    if (c.messages.length) return;
    c.messages = [
      { id: `${c.id}1`, role: 'user', content: c.title },
      { id: `${c.id}2`, role: 'assistant', content: `Ось чернетка за темою «${c.title}». Що уточнити чи змінити?` },
    ];
  });
  const activeId = ref<VChatHistoryId | null>('a');
  const active = computed(() => chats.value.find(c => c.id === activeId.value) ?? null);
  const messages = computed(() => active.value?.messages ?? []);
  const thinking = ref(false);

  const REPLIES = [
    'Звісно. Ось що я пропоную:\n\n1. Привітання й ідентифікація клієнта.\n2. Уточнення причини звернення.\n3. Розв’язання або передача профільному оператору.\n\nСкоригувати під ваш продукт?',
    'Готово — я врахував ваші побажання. Якщо треба коротше або офіційніше, скажіть.',
    'Гарне питання! Коротко: так, це можна налаштувати без перезапуску лінії.',
  ];
  let n = 0;
  const timers: ReturnType<typeof setTimeout>[] = [];
  onBeforeUnmount(() => timers.forEach(clearTimeout));

  // відповідь друкується по словах — як стрімінг від моделі
  function reply(chat: DemoChat) {
    thinking.value = true;
    timers.push(
      setTimeout(() => {
        thinking.value = false;
        chat.messages.push({ id: Date.now(), role: 'assistant', content: '', streaming: true });
        const live = chat.messages[chat.messages.length - 1];
        const words = REPLIES[n++ % REPLIES.length].split(' ');
        let i = 0;
        const tick = () => {
          live.content += (i ? ' ' : '') + words[i++];
          if (i < words.length) timers.push(setTimeout(tick, 35 + Math.random() * 60));
          else {
            live.streaming = false;
            // свій текст під відповіддю: модель, час, вартість
            live.meta = ['Claude Sonnet 5.6', `${(0.8 + Math.random()).toFixed(1)} с`, `${(0.001 + Math.random() * 0.004).toFixed(4)} $`];
          }
        };
        tick();
      }, 1200),
    );
  }

  function submit(text: string) {
    let chat = active.value;
    if (!chat) {
      // перше повідомлення в новому чаті — створюємо чат, назва з повідомлення
      chat = { id: `n${Date.now()}`, title: text.length > 40 ? `${text.slice(0, 40)}…` : text, messages: [] };
      chats.value.unshift(chat);
      activeId.value = chat.id;
      chat = chats.value[0];
    }
    chat.messages.push({ id: Date.now(), role: 'user', content: text });
    chat.updatedAt = Date.now();
    reply(chat);
  }

  function retry(_m: VConversationMessage, index: number) {
    const chat = active.value;
    if (!chat) return;
    chat.messages.splice(index, 1);
    reply(chat);
  }
  function rename(id: VChatHistoryId, title: string) {
    const c = chats.value.find(x => x.id === id);
    if (c) c.title = title;
  }
  function remove(id: VChatHistoryId) {
    chats.value = chats.value.filter(x => x.id !== id);
    if (activeId.value === id) activeId.value = null;
  }
  function pin(id: VChatHistoryId, pinned: boolean) {
    const c = chats.value.find(x => x.id === id);
    if (c) c.pinned = pinned;
  }

  const propsSections: TableSection[] = [
    {
      title: 'VChat',
      rows: [
        {
          name: 'messages',
          type: 'VConversationMessage[]',
          default: '[]',
          description: "Повідомлення; meta: 'текст' або ['модель', 'час', 'вартість'] — під відповіддю через «·»",
        },
        { name: 'chats', type: 'VChatHistoryItem[]', default: '[]', description: 'Чати для бокової панелі' },
        { name: 'v-model:activeId', type: 'string | number | null', default: 'null', description: 'Відкритий чат; null — новий' },
        { name: 'v-model:sidebarOpen', type: 'boolean', default: 'true', description: 'Панель розгорнута' },
        { name: 'sidebar', type: 'boolean', default: 'true', description: 'Показувати панель з історією' },
        { name: 'greeting', type: 'string', default: "'Чим можу допомогти?'", description: 'Привітання в новому чаті' },
        { name: 'suggestions', type: 'string[]', default: '[]', description: 'Підказки-запити під полем у новому чаті' },
        { name: 'thinking', type: 'boolean', default: 'false', description: 'AI думає' },
        { name: 'retryable', type: 'boolean', default: 'true', description: '«Повторити» під останньою відповіддю' },
        { name: 'maxWidth', type: 'number', default: '720', description: 'Ширина колонки переписки' },
        { name: 'historyKey', type: 'string', default: "''", description: 'localStorage для ↑ / ↓ у полі' },
        {
          name: 'events',
          type: 'submit, new, select, rename, delete, pin, retry',
          description: 'Новий чат створюйте на першому submit, коли activeId === null',
        },
        { name: 'slots', type: 'brand, greeting, tools, header-actions, sidebar-footer, message, actions, meta', description: 'Свій вміст' },
      ],
    },
  ];
</script>

<template>
  <div class="demo-chat">
    <DocSection
      title="AI Chat"
      description="Як у Claude: історія чатів зліва, переписка по центру, новий чат — з привітанням і полем посередині"
    >
      <DocPreview>
        <div class="demo-chat__frame">
          <VChat
            v-model:active-id="activeId"
            :chats="chats"
            :messages="messages"
            :thinking="thinking"
            :suggestions="['Склади скрипт дзвінка', 'Проаналізуй пропущені дзвінки', 'Напиши відповідь клієнту']"
            @submit="submit"
            @retry="retry"
            @rename="rename"
            @delete="remove"
            @pin="pin"
          >
            <template #brand>VoIPTime AI</template>
          </VChat>
        </div>
      </DocPreview>
    </DocSection>

    <DocSection title="API">
      <DocPropsTable :sections="propsSections" />
    </DocSection>
  </div>
</template>

<style lang="scss" scoped>
  .demo-chat {
    max-width: 1100px;
    margin: 0 auto;
    padding: 2rem;

    &__frame {
      width: 100%;
      height: 640px;
      overflow: hidden;
      border: 1px solid var(--color-gray-5);
      border-radius: 16px;
    }
  }
</style>
