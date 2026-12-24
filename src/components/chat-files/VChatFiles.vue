<script lang="ts" setup>
  import VIcon from '@/components/icon/VIcon.vue';
  import { useI18n } from '@/locales/useI18n';
  import { LOCALE_KEYS } from '@/locales/types';
  import type { VChatFile, VChatFilesProps } from './types';

  withDefaults(defineProps<VChatFilesProps>(), {
    files: () => [],
    pending: () => [],
    removable: false,
  });
  const emit = defineEmits<{
    remove: [file: VChatFile];
    cancel: [key: number];
    open: [file: VChatFile];
  }>();
  const { t } = useI18n();

  const ext = (name: string) => (name.includes('.') ? name.split('.').pop()!.slice(0, 4) : '•');
</script>

<template>
  <div class="vt-chat-files">
    <component
      :is="removable ? 'span' : 'button'"
      v-for="file in files"
      :key="file.id"
      :type="removable ? undefined : 'button'"
      class="vt-chat-files__item"
      :title="file.name"
      @click="!removable && emit('open', file)"
    >
      <span class="vt-chat-files__ext">{{ ext(file.name) }}</span>
      <span class="vt-chat-files__name">{{ file.name }}</span>
      <button
        v-if="removable"
        type="button"
        class="vt-chat-files__remove"
        :aria-label="`${t(LOCALE_KEYS.CHAT_INPUT_FILE_REMOVE)}: ${file.name}`"
        @click="emit('remove', file)"
      >
        <VIcon name="input_close" width="14" height="14" />
      </button>
    </component>

    <span
      v-for="file in pending"
      :key="`p${file.key}`"
      class="vt-chat-files__item is-loading"
      role="status"
      :aria-label="`${t(LOCALE_KEYS.CHAT_INPUT_FILE_UPLOADING)}: ${file.name}`"
      :title="file.name"
    >
      <span class="vt-chat-files__ext"><span class="vt-chat-files__spinner" /></span>
      <span class="vt-chat-files__name">{{ file.name }}</span>
      <button
        type="button"
        class="vt-chat-files__remove"
        :aria-label="`${t(LOCALE_KEYS.CHAT_INPUT_FILE_REMOVE)}: ${file.name}`"
        @click="emit('cancel', file.key)"
      >
        <VIcon name="input_close" width="14" height="14" />
      </button>
    </span>
  </div>
</template>
