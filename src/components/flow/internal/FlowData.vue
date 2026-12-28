<template>
  <dl v-if="rows.length" class="vt-flow-data">
    <template v-for="row in rows" :key="row.key">
      <dt>{{ row.key }}</dt>
      <dd :class="{ 'is-code': row.nested }">{{ row.value }}</dd>
    </template>
  </dl>
  <div v-else-if="text" class="vt-flow-data__text">{{ text }}</div>
  <div v-else class="vt-flow-data__empty">{{ emptyText || t(LOCALE_KEYS.FLOW_DETAILS_EMPTY) }}</div>
</template>

<script lang="ts" setup>
  import { computed } from 'vue';
  import { useI18n } from '@/locales/useI18n';
  import { LOCALE_KEYS } from '@/locales/types';

  /** Об'єкт або рядок з JSON — таблицею «ключ → значення», решта — текстом */
  const props = defineProps<{ data?: unknown; emptyText?: string }>();

  const { t } = useI18n();

  const isObject = (v: unknown): v is object => typeof v === 'object' && v !== null;

  const parsed = computed(() => {
    if (typeof props.data !== 'string') return props.data;
    try {
      const value = JSON.parse(props.data);
      return isObject(value) ? value : props.data; // «007» і «1e5» лишаємо, як прийшли
    } catch {
      return props.data;
    }
  });

  const show = (v: unknown) => {
    if (v === null || v === undefined || v === '') return '—';
    return isObject(v) ? JSON.stringify(v, null, 2) : String(v);
  };

  const rows = computed(() =>
    isObject(parsed.value) && !Array.isArray(parsed.value)
      ? Object.entries(parsed.value).map(([key, v]) => ({ key, value: show(v), nested: isObject(v) }))
      : []
  );

  const text = computed(() => {
    const value = parsed.value;
    if (value === null || value === undefined || value === '') return '';
    return isObject(value) && !Object.keys(value).length ? '' : show(value);
  });
</script>
