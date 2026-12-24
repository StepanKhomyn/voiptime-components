<script lang="ts" setup>
  import { computed, onBeforeUnmount, ref } from 'vue';
  import VChat from '@/components/chat/VChat.vue';
  import type { VChatFile, VChatHistoryId, VChatHistoryItem, VConversationMessage } from '@/index';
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
        {
          id: 1,
          role: 'user',
          content: 'Добрий день, мені потрібна допомога із замовленням ORDER-12345',
          files: [
            { id: 'f1', name: 'Договір.docx' },
            { id: 'f2', name: 'order.json' },
            { id: 'f3', name: 'Дзвінки за тиждень.png' },
            { id: 'f4', name: 'Звіт.xlsx' },
            { id: 'f5', name: 'Оператори.csv' },
            { id: 'f6', name: 'README.md' },
          ],
        },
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

  // демо: «сервер» приймає файл за секунду й пам’ятає його, щоб показати в перегляді
  const uploaded = new Map<VChatFile['id'], File>();
  const upload = (file: File) =>
    new Promise<VChatFile>(resolve =>
      setTimeout(() => {
        const id = `${Date.now()}-${file.name}`;
        uploaded.set(id, file);
        resolve({ id, name: file.name });
      }, 1000),
    );

  // приклади для перегляду: текст, код, зображення, таблиці й Markdown
  async function makeWorkbook() {
    const XLSX = await import('xlsx');
    const book = XLSX.utils.book_new();
    const calls = Array.from({ length: 700 }, (_, i) => [`+38050${1000000 + i * 37}`, ['Олена', 'Ігор', 'Марта'][i % 3], (i * 17) % 400, i % 5 ? 'Прийнято' : 'Пропущено']);
    XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([['Номер', 'Оператор', 'Тривалість, с', 'Статус'], ...calls]), 'Дзвінки');
    XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([['День', 'Дзвінків'], ['Понеділок', 420], ['Вівторок', 610]]), 'Підсумок');
    return new Blob([XLSX.write(book, { type: 'array', bookType: 'xlsx' })]);
  }
  const README = [
    '# Інтеграція з CRM',
    'Короткий опис **налаштувань** і *обмежень*. Деталі — на [сайті](https://example.com).',
    '## Кроки',
    '1. Створіть ключ у `Налаштування → API`\n2. Додайте вебхук:\n   - події дзвінків\n   - події чату\n3. Перевірте з’єднання',
    '```json\n{ "event": "call.finished", "retry": 3 }\n```',
    '| Подія | Затримка |\n|---|---:|\n| call.finished | 1 с |\n| chat.message | 200 мс |',
    '> Ключ показується лише один раз.',
    '- [x] Тестовий дзвінок\n- [ ] Запуск',
  ].join('\n\n');
  function drawChart() {
    const canvas = document.createElement('canvas');
    canvas.width = 2000;
    canvas.height = 1200;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#F2F6F6';
    ctx.fillRect(0, 0, 2000, 1200);
    [420, 610, 540, 780, 690, 320, 260].forEach((h, i) => {
      ctx.fillStyle = i === 3 ? '#FFBD3E' : '#00475A';
      ctx.fillRect(160 + i * 250, 1080 - h, 170, h);
    });
    return new Promise<Blob>((resolve, reject) => canvas.toBlob(b => (b ? resolve(b) : reject(new Error('canvas'))), 'image/png'));
  }
  const SAMPLES: Record<string, () => string | Blob | Promise<Blob>> = {
    f1: () =>
      'Договір про надання послуг\n\n1. Предмет договору\nВиконавець надає Замовнику послуги контакт-центру, а Замовник приймає та оплачує їх.\n\n2. Строк дії\nДоговір діє з моменту підписання протягом одного року.',
    f2: () => new Blob([JSON.stringify({ order: 'ORDER-12345', status: 'in_transit', items: [{ sku: 'A-1', qty: 2 }], sms: true }, null, 2)]),
    f3: drawChart,
    f4: makeWorkbook,
    f5: () => 'Оператор;Дзвінків;Коментар\nОлена;128;"Зміна 1; ранок"\nІгор;97;"Каже ""передзвоню"""\nМарта;143;',
    f6: () => README,
  };

  const preview = async (file: VChatFile) => {
    await new Promise(resolve => setTimeout(resolve, 600));
    const content = uploaded.get(file.id) ?? (await SAMPLES[file.id]?.());
    if (!content) throw new Error('Файл не знайдено');
    return content;
  };

  function download(file: VChatFile) {
    preview(file).then(content => {
      const url = URL.createObjectURL(new Blob([content]));
      Object.assign(document.createElement('a'), { href: url, download: file.name }).click();
      setTimeout(() => URL.revokeObjectURL(url));
    });
  }

  function submit(text: string, files: VChatFile[]) {
    let chat = active.value;
    if (!chat) {
      // перше повідомлення в новому чаті — створюємо чат, назва з повідомлення
      chat = { id: `n${Date.now()}`, title: (text || files[0]?.name || '').slice(0, 40), messages: [] };
      chats.value.unshift(chat);
      activeId.value = chat.id;
      chat = chats.value[0];
    }
    chat.messages.push({ id: Date.now(), role: 'user', content: text, files });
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
        {
          name: 'upload',
          type: '(file: File) => Promise<VChatFile>',
          default: '—',
          description: 'Вмикає файли: скріпка, перетягування, картки. Завантажує файл і повертає { id, name }',
        },
        {
          name: 'preview',
          type: '(file, message) => Promise<string | Blob>',
          default: '—',
          description: 'Перегляд файлу з переписки у вікні: текст, PDF, зображення, Excel (Blob), CSV, Markdown. Без нього натискання — подія download',
        },
        { name: 'v-model:files', type: 'VChatFile[]', default: '—', description: 'Прикріплені файли; напр. повернути їх, якщо не вдалося надіслати' },
        { name: 'accept', type: 'string', default: '—', description: "Дозволені типи: '.pdf,.docx,image/*'" },
        { name: 'maxSize', type: 'number', default: '0', description: 'Максимальний розмір файлу, байт' },
        { name: 'maxFiles', type: 'number', default: '0', description: 'Файлів на повідомлення; 0 — без обмеження' },
        { name: 'attachHint', type: 'string', default: "'Прикріпити файл'", description: 'Підказка скріпки' },
        { name: 'historyKey', type: 'string', default: "''", description: 'localStorage для ↑ / ↓ у полі' },
        {
          name: 'events',
          type: 'submit(text, files), new, select, rename, delete, pin, retry, upload-error(error, file), download(file, message)',
          description: 'З файлами текст може бути порожнім. Новий чат створюйте на першому submit, коли activeId === null',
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
            :upload="upload"
            :preview="preview"
            :max-files="5"
            :max-size="10 * 1024 * 1024"
            @submit="submit"
            @download="download"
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
