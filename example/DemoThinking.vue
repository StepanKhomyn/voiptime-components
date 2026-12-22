<script lang="ts" setup>
  import VThinking from '@/components/thinking/VThinking.vue';
  import { ORB_PRESETS } from '@/components/orb/renderer';
  import DocSection from './helper/DocSection.vue';
  import DocPreview from './helper/DocPreview.vue';
  import DocPropsTable, { TableSection } from './helper/DocPropsTable.vue';

  const propsSections: TableSection[] = [
    {
      title: 'VThinking',
      rows: [
        { name: 'text', type: 'string', default: "'Думаю'", description: 'Текст (лічильник секунд додається сам)' },
        { name: 'hint', type: 'string', default: "''", description: 'Другий рядок' },
        { name: 'timer', type: 'boolean', default: 'true', description: 'Показувати секунди з 3-ї' },
        { name: 'orbSize', type: 'number', default: '32', description: 'Діаметр кулі' },
        { name: 'colors', type: 'string[]', default: 'ORB_COLORS', description: 'Кольори кулі' },
        { name: 'slots', type: 'default, hint', description: 'Свій текст' },
      ],
    },
  ];
</script>

<template>
  <div class="demo-thinking">
    <DocSection title="VThinking" description="Індикатор роботи AI: куля в стані thinking і текст із відблиском">
      <DocPreview>
        <div class="demo-thinking__col">
          <VThinking />
          <VThinking text="Аналізую розмову" hint="Бачу: промпт, 3 інструменти" />
          <VThinking text="Шукаю в базі знань" :timer="false" :colors="ORB_PRESETS.mint" :orb-size="24" />
        </div>
      </DocPreview>
    </DocSection>

    <DocSection title="API">
      <DocPropsTable :sections="propsSections" />
    </DocSection>
  </div>
</template>

<style lang="scss" scoped>
  .demo-thinking {
    max-width: 900px;
    margin: 0 auto;
    padding: 2rem;

    &__col {
      display: flex;
      flex-direction: column;
      gap: 20px;
    }
  }
</style>
