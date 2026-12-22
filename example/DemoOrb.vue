<script lang="ts" setup>
  import { ref } from 'vue';
  import VOrb from '@/components/orb/VOrb.vue';
  import VButton from '@/components/button/VButton.vue';
  import VSlider from '@/components/slider/VSlider.vue';
  import { ORB_PRESETS } from '@/components/orb/renderer';
  import type { VOrbState } from '@/index';
  import DocSection from './helper/DocSection.vue';
  import DocPreview from './helper/DocPreview.vue';
  import DocPropsTable, { TableSection } from './helper/DocPropsTable.vue';

  const states: VOrbState[] = ['idle', 'thinking', 'connecting', 'listening', 'talking'];
  const orbState = ref<VOrbState>('talking');
  const volume = ref(0.4);
  // «голос»: гучність коливається довкола обраної
  const level = () => volume.value * (0.55 + 0.45 * Math.abs(Math.sin(performance.now() / 170)));

  const propsSections: TableSection[] = [
    {
      title: 'VOrb',
      rows: [
        { name: 'size', type: 'number', default: '64', description: 'Діаметр, px' },
        {
          name: 'state',
          type: "'idle' | 'thinking' | 'connecting' | 'listening' | 'talking'",
          default: "'idle'",
          description: 'Стан: listening / talking реагують на level',
        },
        {
          name: 'level',
          type: 'number | () => number',
          default: '0',
          description: 'Гучність 0..1 або функція, яку куля опитує щокадру (getInputVolume / getOutputVolume)',
        },
        {
          name: 'colors',
          type: 'string[]',
          default: 'ORB_COLORS',
          description: '2–3 hex: світлий, насичений, акцент. Готові набори — ORB_PRESETS',
        },
        { name: 'glow', type: 'boolean', default: 'true', description: 'Кругле світіння навколо' },
      ],
    },
  ];
</script>

<template>
  <div class="demo-orb">
    <DocSection title="Стани" description="WebGL-шейдер: м'які «пелюстки» кольору перетікають усередині кулі">
      <DocPreview>
        <div class="demo-orb__grid">
          <div v-for="s in states" :key="s" class="demo-orb__cell">
            <VOrb :size="96" :state="s" :level="level" />
            <span>{{ s }}</span>
          </div>
        </div>
      </DocPreview>
    </DocSection>

    <DocSection title="Голос" description="level — гучність 0..1 або функція, яку куля опитує щокадру">
      <DocPreview :script="`const level = () => conversation.getOutputVolume()`">
        <div class="demo-orb__voice">
          <VOrb :size="180" :state="orbState" :level="level" />
          <div class="demo-orb__controls">
            <div class="demo-orb__row">
              <VButton v-for="s in states" :key="s" :type="orbState === s ? 'primary' : 'default'" @click="orbState = s">
                {{ s }}
              </VButton>
            </div>
            <VSlider v-model="volume" :min="0" :max="1" :step="0.05" />
          </div>
        </div>
      </DocPreview>
    </DocSection>

    <DocSection title="Кольори" description="ORB_PRESETS або свої 2–3 кольори">
      <DocPreview>
        <div class="demo-orb__grid">
          <div v-for="(c, name) in ORB_PRESETS" :key="name" class="demo-orb__cell">
            <VOrb :size="96" :colors="c" state="talking" :level="level" />
            <span>{{ name }}</span>
          </div>
        </div>
      </DocPreview>
    </DocSection>

    <DocSection title="Розміри">
      <DocPreview>
        <div class="demo-orb__grid demo-orb__grid--end">
          <VOrb v-for="s in [20, 28, 40, 64, 120]" :key="s" :size="s" />
        </div>
      </DocPreview>
    </DocSection>

    <DocSection title="API">
      <DocPropsTable :sections="propsSections" />
    </DocSection>
  </div>
</template>

<style lang="scss" scoped>
  .demo-orb {
    max-width: 900px;
    margin: 0 auto;
    padding: 2rem;

    &__grid {
      display: flex;
      flex-wrap: wrap;
      gap: 32px;

      &--end {
        align-items: flex-end;
      }
    }

    &__cell {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 10px;
      font-size: 12px;
      color: var(--color-gray-3);
    }

    &__voice {
      display: flex;
      align-items: center;
      gap: 40px;
    }

    &__controls {
      display: flex;
      flex: 1;
      flex-direction: column;
      gap: 16px;
    }

    &__row {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }
  }
</style>
