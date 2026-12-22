<script lang="ts" setup>
  import { ref } from 'vue';
  import VChatInput from '@/components/chat-input/VChatInput.vue';
  import DocSection from './helper/DocSection.vue';
  import DocPreview from './helper/DocPreview.vue';
  import DocPropsTable, { TableSection } from './helper/DocPropsTable.vue';

  const draft = ref('');
  const sent = ref<string[]>([]);
  const history = ref<string[]>([
    'Покажи статистику дзвінків за вчора',
    'Склади відповідь клієнту про затримку доставки',
    'Які оператори зараз на лінії?',
  ]);

  const propsSections: TableSection[] = [
    {
      title: 'VChatInput',
      rows: [
        { name: 'v-model', type: 'string', description: 'Текст' },
        { name: 'submitKey', type: "'enter' | 'ctrl-enter'", default: "'enter'", description: 'Чим надсилати' },
        { name: 'loading', type: 'boolean', default: 'false', description: 'Писати можна, надіслати — ні' },
        { name: 'disabled', type: 'boolean', default: 'false', description: 'Поле недоступне' },
        { name: 'compact', type: 'boolean', default: 'false', description: 'Поле й кнопки в один рядок' },
        { name: 'minLength', type: 'number', default: '1', description: 'Мінімум символів для надсилання' },
        { name: 'maxHeight', type: 'number', default: '200', description: 'Висота, до якої поле росте' },
        { name: 'hint', type: 'string | false', default: 'про клавіші', description: 'Підказка під полем' },
        { name: 'history', type: 'boolean', default: 'true', description: 'Історія: ↑ / ↓ у полі гортають надіслане' },
        { name: 'historyButton', type: 'boolean', default: 'false', description: 'Кнопка зі списком надісланого й пошуком' },
        {
          name: 'v-model:historyItems',
          type: 'string[]',
          description: 'Історія ззовні (найновіше першим). Без нього компонент веде свою',
        },
        { name: 'historyKey', type: 'string', default: "''", description: 'Ключ localStorage — історія між перезавантаженнями' },
        { name: 'historyLimit', type: 'number', default: '50', description: 'Скільки повідомлень пам’ятати' },
        { name: '@submit', type: '(text: string)', description: 'Надіслано (текст без пробілів по краях)' },
        { name: 'slots', type: 'prefix, actions, hint', description: 'Кнопки зліва / біля «Надіслати», підказка' },
        { name: 'expose', type: 'focus(), submit(), clearHistory()', description: 'Методи' },
      ],
    },
  ];
</script>

<template>
  <div class="demo-chat-input">
    <DocSection
      title="Історія"
      description="↑ / ↓ у полі гортають попередні повідомлення; history-button — ще й кнопка зі списком і пошуком"
    >
      <DocPreview>
        <div class="demo-chat-input__col demo-chat-input__col--top">
          <VChatInput
            v-model="draft"
            v-model:history-items="history"
            history-button
            placeholder="Що змінити або доповнити?"
            @submit="sent.unshift($event)"
          />
          <div v-for="(s, i) in sent" :key="i" class="demo-chat-input__sent">→ {{ s }}</div>
        </div>
      </DocPreview>
    </DocSection>

    <DocSection title="Збереження між перезавантаженнями" description="historyKey — історія в localStorage">
      <DocPreview>
        <div class="demo-chat-input__col">
          <VChatInput history-key="demo-chat-history" history-button placeholder="Надішліть щось і перезавантажте сторінку" />
        </div>
      </DocPreview>
    </DocSection>

    <DocSection title="Стани">
      <DocPreview>
        <div class="demo-chat-input__col">
          <VChatInput compact :hint="false" placeholder="Компактний — в один рядок" />
          <VChatInput
            placeholder="Відповідь готується"
            loading
            hint="Ctrl+Enter — надіслати · оплачується з балансу"
            submit-key="ctrl-enter"
          />
          <VChatInput placeholder="Чат закрито" disabled :hint="false" />
        </div>
      </DocPreview>
    </DocSection>

    <DocSection title="API">
      <DocPropsTable :sections="propsSections" />
    </DocSection>
  </div>
</template>

<style lang="scss" scoped>
  .demo-chat-input {
    max-width: 900px;
    margin: 0 auto;
    padding: 2rem;

    &__col {
      display: flex;
      flex-direction: column;
      gap: 20px;
      width: 100%;

      // місце над полем для списку історії
      &--top {
        padding-top: 200px;
      }
    }

    &__sent {
      font-size: 13px;
      color: var(--color-gray-2);
      white-space: pre-wrap;
    }
  }
</style>
