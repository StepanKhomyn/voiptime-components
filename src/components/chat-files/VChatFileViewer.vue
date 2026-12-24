<script lang="ts" setup>
  import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue';
  import VButton from '@/components/button/VButton.vue';
  import VIcon from '@/components/icon/VIcon.vue';
  import { tooltipDirective as vTooltip } from '@/directives/tooltip/tooltip';
  import { useI18n } from '@/locales/useI18n';
  import { LOCALE_KEYS } from '@/locales/types';
  import VChatFileTable from './VChatFileTable.vue';
  import { readDocx, renderDocx, type DocxBlock } from './docx';
  import { renderMarkdown } from './markdown';
  import { readCsv, readWorkbook, type VChatFileSheet } from './sheets';
  import type { VChatFile } from './types';

  // Перегляд файлу без завантаження: PDF — сторінками, зображення — лайтбоксом, Excel і CSV — таблицею,
  // Word і Markdown — оформленими, код — з номерами рядків, решта — текстом
  const props = withDefaults(
    defineProps<{
      file: VChatFile;
      load: (file: VChatFile) => Promise<string | Blob>;
      /** Файли того ж повідомлення: між ними можна гортати */
      files?: VChatFile[];
    }>(),
    { files: () => [] },
  );
  const emit = defineEmits<{ close: []; download: []; select: [file: VChatFile] }>();
  const { t } = useI18n();

  const PDF = 'application/pdf';
  const IMAGES: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp' };
  /** Документи з оформленням: текстом видно не все */
  const FORMATTED = ['pdf', 'docx', 'xlsx', 'xls', 'html', 'htm'];
  const EXCEL = ['xlsx', 'xls'];
  const CSV = ['csv', 'tsv'];
  const MARKDOWN = ['md', 'markdown'];
  /** Довший Markdown показуємо текстом, щоб не підвісити сторінку */
  const MAX_MARKDOWN = 500_000;
  const CODE =
    'json,js,mjs,cjs,ts,jsx,tsx,vue,css,scss,less,html,htm,xml,svg,yml,yaml,toml,ini,conf,env,sh,bat,ps1,sql,py,php,rb,go,rs,java,kt,swift,c,h,cpp,hpp,cs,lua,log'.split(
      ',',
    );

  const dialog = ref<HTMLElement | null>(null);
  const content = ref<HTMLElement | null>(null);
  const state = ref<'loading' | 'ready' | 'error'>('loading');
  const text = ref('');
  const url = ref('');
  const sheets = shallowRef<VChatFileSheet[]>([]);
  const blocks = shallowRef<DocxBlock[]>([]);
  const sheetIndex = ref(0);
  const size = ref(0);
  const copied = ref(false);
  const zoomable = ref(false);
  const zoomed = ref(false);

  const ext = computed(() => (props.file.name.includes('.') ? props.file.name.split('.').pop()!.toLowerCase() : ''));
  // вид відомий з назви ще до завантаження, щоб вікно одразу мало потрібну форму
  const kind = computed(() => {
    if (state.value !== 'ready' || url.value) {
      if (ext.value === 'pdf') return 'pdf';
      if (IMAGES[ext.value]) return 'image';
    }
    if (sheets.value.length || (state.value === 'loading' && (EXCEL.includes(ext.value) || CSV.includes(ext.value)))) return 'table';
    if (blocks.value.length) return 'markdown';
    if (MARKDOWN.includes(ext.value) && text.value.length <= MAX_MARKDOWN) return 'markdown';
    return CODE.includes(ext.value) ? 'code' : 'text';
  });
  const textOnly = computed(() => state.value === 'ready' && !url.value && !sheets.value.length && !blocks.value.length && FORMATTED.includes(ext.value));
  const lines = computed(() => (text.value ? text.value.replace(/\r?\n$/, '').split('\n').length : 0));
  const sheet = computed<VChatFileSheet | undefined>(() => sheets.value[sheetIndex.value]);
  const cut = computed(() => {
    const s = sheet.value;
    if (!s?.rows.length || (s.rows.length >= s.rowCount && s.rows[0].length >= s.colCount)) return '';
    return t(LOCALE_KEYS.CHAT_FILE_TABLE_CUT, { rows: s.rows.length, rowCount: s.rowCount, cols: s.rows[0].length, colCount: s.colCount });
  });
  // функціональний компонент: розбираємо файл один раз, а не на кожен рендер вікна
  const MarkdownView = (p: { source: string }) => renderMarkdown(p.source);
  MarkdownView.props = ['source'];
  const DocxView = (p: { blocks: DocxBlock[] }) => renderDocx(p.blocks);
  DocxView.props = ['blocks'];
  const lineNumbers = computed(() => (kind.value === 'code' ? Array.from({ length: lines.value }, (_, i) => i + 1).join('\n') : ''));
  const details = computed(() => {
    if (state.value !== 'ready') return '';
    const parts: string[] = [];
    if (size.value) parts.push(formatSize(size.value));
    const count = sheet.value ? sheet.value.rowCount : textOnly.value || blocks.value.length ? 0 : lines.value;
    if (count) parts.push(t(LOCALE_KEYS.CHAT_FILE_LINES, { count }));
    return parts.join(' · ');
  });

  const index = computed(() => props.files.findIndex(f => f.id === props.file.id));
  const canStep = (step: number) => index.value >= 0 && !!props.files[index.value + step];
  function go(step: number) {
    if (canStep(step)) emit('select', props.files[index.value + step]);
  }

  function formatSize(bytes: number) {
    const units = t(LOCALE_KEYS.CHAT_FILE_SIZE_UNITS).split(',');
    const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
    const value = bytes / 1024 ** i;
    return `${i && value < 10 ? Math.round(value * 10) / 10 : Math.round(value)} ${units[i]}`;
  }

  function reset() {
    if (url.value) URL.revokeObjectURL(url.value);
    url.value = '';
    text.value = '';
    sheets.value = [];
    blocks.value = [];
    sheetIndex.value = 0;
    size.value = 0;
    copied.value = false;
    zoomable.value = false;
    zoomed.value = false;
    state.value = 'loading';
  }

  // поки файл вантажився, могли перегорнути далі або закрити вікно — тоді відповідь уже не потрібна
  let request = 0;
  let loading: AbortController | undefined;

  // CSV з Excel часто в windows-1251, а не в UTF-8
  async function decode(blob: Blob) {
    const bytes = await blob.arrayBuffer();
    try {
      return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch {
      return new TextDecoder('windows-1251').decode(bytes);
    }
  }

  async function open() {
    const current = ++request;
    loading?.abort();
    const { signal } = (loading = new AbortController());
    reset();
    try {
      const data = await props.load(props.file);
      // тип — лише з цього списку, а не з відповіді сервера: HTML чи SVG клієнта не має виконатись на сторінці
      const type = ext.value === 'pdf' ? PDF : IMAGES[ext.value];
      const asIs = typeof data !== 'string' && !!type;
      const excel = typeof data !== 'string' && EXCEL.includes(ext.value);
      const word = typeof data !== 'string' && ext.value === 'docx';
      if (current !== request) return;
      const doc = word ? await readDocx(await data.arrayBuffer(), signal) : [];
      const book = excel ? await readWorkbook(await data.arrayBuffer(), signal) : [];
      const plain = typeof data === 'string' ? data : asIs || excel || word ? '' : await decode(data);
      if (current !== request) return;
      if (word && !doc.length) throw new Error('empty document');
      if (excel && !book.length) throw new Error('empty workbook');
      // двійковий вміст (наприклад, docx без витягнутого тексту) показувати текстом немає сенсу
      if (plain.includes('\0')) throw new Error('binary');
      if (typeof data !== 'string') size.value = data.size;
      if (asIs) url.value = URL.createObjectURL(new Blob([data], { type }));
      else text.value = plain;
      if (CSV.includes(ext.value)) sheets.value = [readCsv(plain, ext.value === 'tsv' ? '\t' : undefined)];
      else sheets.value = book;
      blocks.value = doc;
      state.value = 'ready';
      content.value?.scrollTo(0, 0);
    } catch {
      if (current === request) state.value = 'error';
    }
  }
  watch(() => props.file.id, open);

  let returnFocus: HTMLElement | null = null;
  onMounted(() => {
    returnFocus = document.activeElement as HTMLElement | null;
    document.addEventListener('keydown', onKeydown);
    dialog.value?.focus();
    open();
  });
  onBeforeUnmount(() => {
    request++;
    loading?.abort();
    clearTimeout(copiedTimer);
    document.removeEventListener('keydown', onKeydown);
    if (url.value) URL.revokeObjectURL(url.value);
    returnFocus?.focus?.({ preventScroll: true });
  });

  function onKeydown(e: KeyboardEvent) {
    if (e.key === 'Escape') emit('close');
    else if (e.key === 'Tab') keepFocus(e);
    else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
      // широкий код і збільшену картинку стрілки прокручують, а не гортають
      const el = content.value;
      if (el && el.scrollWidth > el.clientWidth) return;
      go(e.key === 'ArrowLeft' ? -1 : 1);
    }
  }
  // Tab не виходить за межі вікна
  function keepFocus(e: KeyboardEvent) {
    const items = dialog.value?.querySelectorAll<HTMLElement>('button:not(:disabled), iframe, [tabindex="0"]');
    if (!items?.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;
    const inside = dialog.value!.contains(active);
    if (e.shiftKey && (!inside || active === first || active === dialog.value)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && (!inside || active === last)) {
      e.preventDefault();
      first.focus();
    }
  }

  // закриваємо, лише якщо й натиснули на фон: виділення тексту, відпущене за вікном, не рахується
  let pressedBackdrop = false;
  function onPointerDown(e: PointerEvent) {
    pressedBackdrop = e.target === e.currentTarget;
  }
  function onBackdropClick() {
    if (pressedBackdrop) emit('close');
  }

  function onImageLoad(e: Event) {
    const img = e.target as HTMLImageElement;
    zoomable.value = img.naturalWidth > img.clientWidth + 1 || img.naturalHeight > img.clientHeight + 1;
  }
  // збільшуємо там, куди натиснули
  async function zoom(e: MouseEvent) {
    if (!zoomable.value) return;
    const box = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const x = e.detail ? (e.clientX - box.left) / box.width : 0.5;
    const y = e.detail ? (e.clientY - box.top) / box.height : 0.5;
    zoomed.value = !zoomed.value;
    await nextTick();
    const el = content.value;
    if (zoomed.value && el) el.scrollTo(x * el.scrollWidth - el.clientWidth / 2, y * el.scrollHeight - el.clientHeight / 2);
  }

  function openSheet(i: number) {
    sheetIndex.value = i;
    content.value?.scrollTo(0, 0);
  }

  let copiedTimer: ReturnType<typeof setTimeout> | undefined;
  async function copy() {
    try {
      await navigator.clipboard.writeText(text.value);
      copied.value = true;
      clearTimeout(copiedTimer);
      copiedTimer = setTimeout(() => (copied.value = false), 1600);
    } catch {
      /* буфер обміну недоступний */
    }
  }
</script>

<template>
  <Teleport to="body">
    <div
      class="vt-chat-viewer"
      :class="`vt-chat-viewer--${kind}`"
      @pointerdown="onPointerDown"
      @click.self="onBackdropClick"
    >
      <div ref="dialog" class="vt-chat-viewer__dialog" role="dialog" aria-modal="true" :aria-label="file.name" tabindex="-1">
        <div class="vt-chat-viewer__header">
          <span class="vt-chat-files__ext">{{ ext.slice(0, 4) || '•' }}</span>
          <div class="vt-chat-viewer__heading">
            <div class="vt-chat-viewer__name" :title="file.name">{{ file.name }}</div>
            <div v-if="details" class="vt-chat-viewer__details">{{ details }}</div>
          </div>

          <div v-if="files.length > 1 && index >= 0" class="vt-chat-viewer__nav">
            <button
              type="button"
              class="vt-chat-viewer__action"
              :disabled="!canStep(-1)"
              :aria-label="t(LOCALE_KEYS.CHAT_FILE_PREV)"
              @click="go(-1)"
            >
              <VIcon name="arrows_left" width="20" height="20" />
            </button>
            <span>{{ index + 1 }} / {{ files.length }}</span>
            <button
              type="button"
              class="vt-chat-viewer__action"
              :disabled="!canStep(1)"
              :aria-label="t(LOCALE_KEYS.CHAT_FILE_NEXT)"
              @click="go(1)"
            >
              <VIcon name="arrows_right" width="20" height="20" />
            </button>
          </div>

          <button
            v-if="text"
            type="button"
            class="vt-chat-viewer__action"
            :class="{ 'is-done': copied }"
            :aria-label="t(copied ? LOCALE_KEYS.CONVERSATION_COPIED : LOCALE_KEYS.CONVERSATION_COPY)"
            v-tooltip="t(copied ? LOCALE_KEYS.CONVERSATION_COPIED : LOCALE_KEYS.CONVERSATION_COPY)"
            data-placement="bottom"
            @click="copy"
          >
            <VIcon :name="copied ? 'input_check_circle' : 'actions_copy'" width="18" height="18" />
          </button>
          <button
            type="button"
            class="vt-chat-viewer__action"
            :aria-label="t(LOCALE_KEYS.CHAT_FILE_DOWNLOAD)"
            v-tooltip="t(LOCALE_KEYS.CHAT_FILE_DOWNLOAD)"
            data-placement="bottom"
            @click="emit('download')"
          >
            <VIcon name="files_download" width="20" height="20" />
          </button>
          <span class="vt-chat-viewer__separator" />
          <button type="button" class="vt-chat-viewer__action" :aria-label="t(LOCALE_KEYS.CHAT_FILE_CLOSE)" @click="emit('close')">
            <VIcon name="input_close" width="20" height="20" />
          </button>
        </div>

        <div ref="content" class="vt-chat-viewer__content" tabindex="0">
          <div v-if="state === 'loading'" class="vt-chat-viewer__skeleton" role="status" :aria-label="t(LOCALE_KEYS.CHAT_FILE_OPENING)">
            <template v-if="kind !== 'pdf' && kind !== 'image'"><span v-for="i in 9" :key="i" /></template>
          </div>
          <div v-else-if="state === 'error'" class="vt-chat-viewer__error" role="alert">
            <VIcon name="files_empty" width="32" height="32" />
            {{ t(LOCALE_KEYS.CHAT_FILE_OPEN_ERROR) }}
            <VButton icon="files_download" @click="emit('download')">{{ t(LOCALE_KEYS.CHAT_FILE_DOWNLOAD) }}</VButton>
          </div>
          <iframe v-else-if="kind === 'pdf'" class="vt-chat-viewer__pdf" :src="`${url}#navpanes=0`" :title="file.name" />
          <button
            v-else-if="kind === 'image'"
            type="button"
            class="vt-chat-viewer__image"
            :class="{ 'is-zoomable': zoomable, 'is-zoomed': zoomed }"
            :disabled="!zoomable"
            :aria-label="t(zoomed ? LOCALE_KEYS.CHAT_FILE_ZOOM_OUT : LOCALE_KEYS.CHAT_FILE_ZOOM_IN)"
            @click="zoom"
          >
            <img :src="url" :alt="file.name" @load="onImageLoad" @error="state = 'error'" />
          </button>
          <template v-else-if="kind === 'table'">
            <VChatFileTable v-if="sheet?.rows.length" :key="sheetIndex" :sheet="sheet" />
            <div v-else class="vt-chat-viewer__error">{{ t(LOCALE_KEYS.CHAT_FILE_EMPTY) }}</div>
          </template>
          <div v-else-if="kind === 'markdown'" class="vt-chat-viewer__text vt-chat-markdown">
            <DocxView v-if="blocks.length" :blocks="blocks" />
            <MarkdownView v-else :source="text" />
          </div>
          <template v-else>
            <div v-if="textOnly" class="vt-chat-viewer__note">{{ t(LOCALE_KEYS.CHAT_FILE_TEXT_ONLY) }}</div>
            <div v-if="kind === 'code'" class="vt-chat-viewer__code">
              <pre class="vt-chat-viewer__lines" aria-hidden="true">{{ lineNumbers }}</pre>
              <pre>{{ text }}</pre>
            </div>
            <div v-else class="vt-chat-viewer__text">{{ text }}</div>
          </template>
        </div>

        <div v-if="cut || sheets.length > 1" class="vt-chat-viewer__sheets">
          <template v-if="sheets.length > 1">
            <button
              v-for="(s, i) in sheets"
              :key="i"
              type="button"
              class="vt-chat-viewer__sheet"
              :class="{ 'is-active': i === sheetIndex }"
              :aria-pressed="i === sheetIndex"
              @click="openSheet(i)"
            >
              {{ s.name }}
            </button>
          </template>
          <span v-if="cut" class="vt-chat-viewer__cut">{{ cut }}</span>
        </div>
      </div>
    </div>
  </Teleport>
</template>
