<script lang="ts" setup>
  import { ref } from 'vue';
  import VChatHistory from '@/components/chat-history/VChatHistory.vue';
  import type { VChatHistoryId, VChatHistoryItem } from '@/index';
  import DocSection from './helper/DocSection.vue';
  import DocPreview from './helper/DocPreview.vue';
  import DocPropsTable, { TableSection } from './helper/DocPropsTable.vue';

  const DAY = 86_400_000;
  const now = Date.now();
  const chats = ref<VChatHistoryItem[]>([
    { id: 1, title: 'Статус замовлення ORDER-12345', updatedAt: now - 3_600_000 },
    { id: 2, title: 'Скрипт для вхідних дзвінків', updatedAt: now - DAY, pinned: true },
    { id: 3, title: 'Аналіз пропущених дзвінків за тиждень', updatedAt: now - DAY - 3_600_000 },
    { id: 4, title: 'Відповідь клієнту про повернення коштів за неякісний товар', updatedAt: now - 4 * DAY },
    { id: 5, title: 'Звіт по операторах', updatedAt: now - 20 * DAY },
    { id: 6, title: 'Налаштування IVR-меню', updatedAt: now - 70 * DAY },
  ]);
  const activeId = ref<VChatHistoryId>(1);
  const log = ref('');

  function rename(id: VChatHistoryId, title: string) {
    const c = chats.value.find(x => x.id === id);
    if (c) c.title = title;
  }
  function pin(id: VChatHistoryId, pinned: boolean) {
    const c = chats.value.find(x => x.id === id);
    if (c) c.pinned = pinned;
  }

  const propsSections: TableSection[] = [
    {
      title: 'VChatHistory',
      rows: [
        { name: 'chats', type: '{ id, title, updatedAt?, pinned? }[]', default: '[]', description: 'Чати' },
        { name: 'v-model:activeId', type: 'string | number', description: 'Відкритий чат' },
        { name: 'groupByDate', type: 'boolean', default: 'true', description: 'Сьогодні / вчора / 7 днів / 30 днів / місяці' },
        { name: 'searchable', type: 'boolean', default: 'true', description: 'Пошук за назвою' },
        { name: 'newChat', type: 'boolean', default: 'true', description: 'Кнопка «Новий чат»' },
        { name: 'renamable / pinnable / deletable', type: 'boolean', default: 'true', description: 'Пункти меню «⋯»' },
        { name: 'events', type: 'new, select, rename, pin, delete', description: 'Подвійний клік по назві — перейменувати' },
        { name: 'slots', type: 'header, item, empty, footer', description: 'Свій вміст' },
      ],
    },
  ];
</script>

<template>
  <div class="demo-chat-history">
    <DocSection title="VChatHistory" description="Список чатів за датами, закріплені — зверху; меню «⋯»: закріпити, перейменувати, видалити">
      <DocPreview>
        <div class="demo-chat-history__row">
          <div class="demo-chat-history__panel">
            <VChatHistory
              v-model:active-id="activeId"
              :chats="chats"
              @new="log = 'new'"
              @select="id => (log = `select ${id}`)"
              @rename="rename"
              @pin="pin"
              @delete="id => (chats = chats.filter(c => c.id !== id))"
            />
          </div>
          <div class="demo-chat-history__log">
            activeId: {{ activeId }}<br />
            остання подія: {{ log || '—' }}
          </div>
        </div>
      </DocPreview>
    </DocSection>

    <DocSection title="API">
      <DocPropsTable :sections="propsSections" />
    </DocSection>
  </div>
</template>

<style lang="scss" scoped>
  .demo-chat-history {
    max-width: 900px;
    margin: 0 auto;
    padding: 2rem;

    &__row {
      display: flex;
      gap: 24px;
      width: 100%;
    }

    &__panel {
      width: 280px;
      height: 460px;
      border: 1px solid var(--color-gray-5);
      border-radius: 14px;
      background: var(--color-gray-7);
    }

    &__log {
      font-size: 13px;
      line-height: 1.6;
      color: var(--color-gray-3);
    }
  }
</style>
