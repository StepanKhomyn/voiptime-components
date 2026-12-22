<script lang="ts" setup>
  import { onBeforeUnmount, ref } from 'vue';
  import VChatInput from '@/components/chat-input/VChatInput.vue';
  import VConversation from '@/components/conversation/VConversation.vue';
  import type { VConversationMessage, VOrbState } from '@/index';
  import DocSection from './helper/DocSection.vue';
  import DocPreview from './helper/DocPreview.vue';
  import DocPropsTable, { TableSection } from './helper/DocPropsTable.vue';

  const REPLIES = [
    'Дякую! Замовлення ORDER-12345 оформлене 15 березня, зараз воно в дорозі. Орієнтовна доставка — завтра до 18:00.',
    'Звісно. Я передам запит оператору, і з вами зв’яжуться протягом 15 хвилин.',
    'Можу ще чимось допомогти?',
  ];

  // «голос» агента для кулі-аватара
  const speaking = ref(false);
  const orbState = ref<VOrbState>('idle');
  const level = () => (speaking.value ? 0.25 + 0.35 * Math.abs(Math.sin(performance.now() / 150)) : 0);

  function useChat(start: VConversationMessage[]) {
    const messages = ref<VConversationMessage[]>(start);
    const thinking = ref(false);
    const history = ref<string[]>([]);
    let n = 0;
    const timers: ReturnType<typeof setTimeout>[] = [];

    // відповідь друкується по словах — як стрімінг від моделі
    function stream(text: string) {
      const msg: VConversationMessage = { id: Date.now() + 1, role: 'assistant', content: '', streaming: true };
      messages.value.push(msg);
      const live = messages.value[messages.value.length - 1];
      const words = text.split(' ');
      speaking.value = true;
      orbState.value = 'talking';
      let i = 0;
      const tick = () => {
        live.content += (i ? ' ' : '') + words[i++];
        if (i < words.length) timers.push(setTimeout(tick, 45 + Math.random() * 70));
        else {
          live.streaming = false;
          live.meta = new Date().toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' });
          speaking.value = false;
          orbState.value = 'idle';
        }
      };
      tick();
    }

    function ask(text: string) {
      messages.value.push({ id: Date.now(), role: 'user', content: text });
      thinking.value = true;
      orbState.value = 'thinking';
      timers.push(
        setTimeout(() => {
          thinking.value = false;
          stream(REPLIES[n++ % REPLIES.length]);
        }, 1400),
      );
    }
    onBeforeUnmount(() => timers.forEach(clearTimeout));
    return { messages, thinking, history, ask };
  }

  const start = (): VConversationMessage[] => [
    { id: 1, role: 'user', content: 'Добрий день, мені потрібна допомога із замовленням' },
    { id: 2, role: 'assistant', content: 'Вітаю! Залюбки допоможу. Підкажіть, будь ласка, номер замовлення?', meta: '12:03' },
    { id: 3, role: 'user', content: 'ORDER-12345' },
  ];
  const voice = useChat(start());
  const plain = useChat(start());
  const empty = useChat([]);

  const propsSections: TableSection[] = [
    {
      title: 'VConversation',
      rows: [
        {
          name: 'messages',
          type: "{ id?, role: 'user' | 'assistant' | 'error' | 'system', content, meta?: string | string[], streaming? }[]",
          default: '[]',
          description: 'Повідомлення; streaming — в кінці блимає курсор',
        },
        { name: 'variant', type: "'bubble' | 'plain'", default: "'bubble'", description: 'plain — відповідь AI простим текстом' },
        { name: 'avatar', type: 'boolean', default: 'true для bubble', description: 'Куля-аватар біля агента' },
        { name: 'orbState / orbLevel', type: 'VOrbState / VOrbLevel', description: 'Куля біля останньої відповіді (напр. talking)' },
        { name: 'copyable', type: 'boolean', default: 'false', description: 'Кнопка «Копіювати» під відповіддю' },
        { name: 'thinking', type: 'boolean', default: 'false', description: 'Індикатор «думаю» в кінці' },
        { name: 'emptyText / emptyDescription', type: 'string', description: 'Порожній стан' },
        { name: 'maxWidth', type: 'number', default: '0', description: 'Ширина колонки по центру' },
        { name: 'slots', type: 'empty, message, actions, meta, thinking, footer', description: 'Свій вміст; meta — свій текст поруч із діями' },
        { name: 'expose', type: 'scrollToBottom()', description: 'Кнопка «вниз» з’являється сама, якщо відгорнути вгору' },
      ],
    },
  ];
</script>

<template>
  <div class="demo-conversation">
    <DocSection title="bubble" description="Голосовий агент: куля-аватар говорить разом з відповіддю">
      <DocPreview>
        <div class="demo-conversation__chat">
          <VConversation
            :messages="voice.messages.value"
            :thinking="voice.thinking.value"
            :orb-state="orbState"
            :orb-level="level"
            copyable
          />
          <div class="demo-conversation__input">
            <VChatInput
              v-model:history-items="voice.history.value"
              compact
              :loading="voice.thinking.value"
              :hint="false"
              @submit="voice.ask"
            />
          </div>
        </div>
      </DocPreview>
    </DocSection>

    <DocSection title="plain" description="Чат з AI: відповідь простим текстом, дії під нею">
      <DocPreview>
        <div class="demo-conversation__chat">
          <VConversation
            :messages="plain.messages.value"
            variant="plain"
            :thinking="plain.thinking.value"
            :max-width="680"
            copyable
          />
          <div class="demo-conversation__input demo-conversation__input--narrow">
            <VChatInput v-model:history-items="plain.history.value" :loading="plain.thinking.value" @submit="plain.ask" />
          </div>
        </div>
      </DocPreview>
    </DocSection>

    <DocSection title="Порожній стан">
      <DocPreview>
        <div class="demo-conversation__chat demo-conversation__chat--short">
          <VConversation
            :messages="empty.messages.value"
            :thinking="empty.thinking.value"
            empty-text="Чим можу допомогти?"
            empty-description="Запитайте про замовлення, доставку чи повернення — відповім одразу"
            copyable
          />
          <div class="demo-conversation__input">
            <VChatInput compact :loading="empty.thinking.value" :hint="false" @submit="empty.ask" />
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
  .demo-conversation {
    max-width: 900px;
    margin: 0 auto;
    padding: 2rem;

    &__chat {
      display: flex;
      flex-direction: column;
      width: 100%;
      height: 480px;
      border: 1px solid var(--color-gray-5);
      border-radius: 16px;
      background: var(--color-white);

      &--short {
        height: 400px;
      }
    }

    &__input {
      padding: 0 16px 16px;

      &--narrow {
        box-sizing: border-box;
        width: 100%;
        max-width: 712px;
        margin: 0 auto;
      }
    }
  }
</style>
