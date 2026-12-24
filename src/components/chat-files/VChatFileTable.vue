<script lang="ts" setup>
  import { computed } from 'vue';
  import type { VChatFileSheet } from './sheets';

  // Таблиця з файлу: перший рядок — липка шапка, номери рядків — липкі зліва
  const props = defineProps<{ sheet: VChatFileSheet }>();

  // числові стовпці — вправо разом із заголовком; телефони й довгі номери числами не вважаємо
  const isNumber = (value: string) => value.length < 20 && /^[-−]?\d[\d\s.,]*\s?[%$€₴]?$/.test(value) && !/^\d{10,}$/.test(value);
  const numeric = computed(() =>
    (props.sheet.rows[0] ?? []).map((_, c) => {
      const values = props.sheet.rows.slice(1).map(row => (row[c] ?? '').trim()).filter(Boolean);
      return values.length > 0 && values.every(isNumber);
    }),
  );
</script>

<template>
  <table class="vt-chat-table">
    <thead>
      <tr>
        <th class="vt-chat-table__number">1</th>
        <th v-for="(cell, c) in sheet.rows[0]" :key="c" scope="col" :class="{ 'is-number': numeric[c] }" :title="cell">{{ cell }}</th>
      </tr>
    </thead>
    <tbody>
      <tr v-for="(row, r) in sheet.rows.slice(1)" :key="r">
        <td class="vt-chat-table__number">{{ r + 2 }}</td>
        <td v-for="(_, c) in sheet.rows[0]" :key="c" :class="{ 'is-number': numeric[c] }" :title="row[c]">{{ row[c] }}</td>
      </tr>
    </tbody>
  </table>
</template>
