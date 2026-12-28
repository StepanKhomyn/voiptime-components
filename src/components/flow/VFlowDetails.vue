<template>
  <div v-if="item" ref="rootRef" :style="{ '--vt-flow-color': item.color }" class="vt-flow-details">
    <!-- Пройдений шлях: видно, де цей крок у розмові й де сталася помилка -->
    <div v-if="items.length > 1" class="vt-flow-details__path">
      <button :aria-label="t(LOCALE_KEYS.FLOW_DETAILS_PREV)" :disabled="!index" type="button" @click="go(index - 1)">
        <VIcon name="arrows_left" />
      </button>
      <ol ref="railRef" class="vt-flow-details__rail">
        <li
          v-for="(step, n) in items"
          :key="n"
          :class="{ 'is-passed': n < index, 'is-current': n === index, 'is-error': hasError(step) }"
          :style="{ '--vt-flow-color': step.color }"
        >
          <button
            :aria-current="n === index ? 'step' : undefined"
            :aria-label="`${n + 1}. ${step.title}`"
            :title="step.title"
            type="button"
            @click="go(n)"
          >
            <VIcon v-if="step.icon" :name="step.icon" height="16" width="16" />
            <template v-else>{{ n + 1 }}</template>
          </button>
        </li>
      </ol>
      <button
        :aria-label="t(LOCALE_KEYS.FLOW_DETAILS_NEXT)"
        :disabled="index === items.length - 1"
        type="button"
        @click="go(index + 1)"
      >
        <VIcon name="arrows_right" />
      </button>
    </div>

    <div :key="`head-${index}`" class="vt-flow-details__head">
      <span v-if="item.icon" class="vt-flow-details__icon"><VIcon :name="item.icon" height="26" width="26" /></span>
      <div class="vt-flow-details__heading">
        <div v-if="item.subtitle" class="vt-flow-details__subtitle">{{ item.subtitle }}</div>
        <div class="vt-flow-details__title">{{ item.title }}</div>
      </div>
      <div v-if="item.stats?.length" class="vt-flow-details__stats">
        <div v-for="s in item.stats" :key="s.label">
          <b>{{ s.value }}</b>
          <span>{{ s.label }}</span>
        </div>
      </div>
    </div>

    <div v-if="siblings.length > 1" class="vt-flow-details__passes">
      <button
        v-for="(s, n) in siblings"
        :key="s.index"
        :aria-pressed="s.index === index"
        type="button"
        @click="go(s.index)"
      >
        {{ s.item.passLabel || n + 1 }}
      </button>
    </div>

    <div v-if="item.notice" class="vt-flow-details__notice">{{ item.notice }}</div>

    <!-- key: під час переходу між кроками розділи з'являються наново, а не перемальовуються на місці -->
    <div v-if="item.sections?.length" :key="index" :class="{ 'is-back': back }" class="vt-flow-details__sections">
      <section
        v-for="(section, i) in item.sections"
        :key="i"
        :class="[`is-${section.type}`, { 'is-error': sectionError(section) }]"
        class="vt-flow-details__section"
      >
        <h4 v-if="section.title">{{ section.title }}</h4>

        <div v-if="section.type === 'text'" class="vt-flow-details__text">{{ section.text }}</div>

        <FlowData v-else-if="section.type === 'fields'" :data="section.data" :empty-text="section.emptyText" />

        <div v-else-if="section.type === 'messages'" class="vt-flow-details__messages">
          <div v-for="(m, j) in section.messages" :key="j" :class="{ 'is-user': m.role === 'user' }">
            <small v-if="m.meta">{{ m.meta }}</small>
            <p>{{ m.text }}</p>
          </div>
        </div>

        <template v-else-if="section.type === 'exchange'">
          <div
            v-for="(e, j) in section.items"
            :key="j"
            :class="{ 'is-error': e.error }"
            class="vt-flow-details__exchange"
          >
            <div class="vt-flow-details__exchange-head">
              <b>{{ e.title }}</b>
              <VTag v-if="e.status" :color="e.statusColor || (e.error ? 'danger' : 'success')" :label="e.status" />
            </div>
            <div class="vt-flow-details__sides">
              <div v-if="e.sent">
                <h5 v-if="e.sent.title">{{ e.sent.title }}</h5>
                <FlowData :data="e.sent.data" :empty-text="e.sent.emptyText" />
              </div>
              <span v-if="e.sent && e.received" aria-hidden="true" class="vt-flow-details__arrow">
                <VIcon name="arrows_right" height="14" width="14" />
              </span>
              <div v-if="e.received" class="vt-flow-details__received">
                <h5 v-if="e.received.title">{{ e.received.title }}</h5>
                <FlowData :data="e.received.data" :empty-text="e.received.emptyText" />
              </div>
            </div>
          </div>
        </template>

        <button
          v-else-if="section.type === 'link'"
          :disabled="!items[section.to]"
          :style="{ '--vt-flow-color': section.color }"
          class="vt-flow-details__link"
          type="button"
          @click="go(section.to)"
        >
          <span v-if="items[section.to]?.icon" class="vt-flow-details__link-icon">
            <VIcon :name="items[section.to].icon!" height="16" width="16" />
          </span>
          <span class="vt-flow-details__link-text">
            <b>{{ section.label }}</b>
            <span v-if="section.hint">{{ section.hint }}</span>
          </span>
          <VIcon
            :name="section.to < index ? 'arrows_left' : 'arrows_right'"
            class="vt-flow-details__link-arrow"
            height="16"
            width="16"
          />
        </button>

        <slot v-else :item="item" :section="section" name="custom" />
      </section>
    </div>
  </div>
</template>

<script lang="ts" setup>
  import { computed, onMounted, ref, watch } from 'vue';
  import VIcon from '../icon/VIcon.vue';
  import VTag from '../tag/VTag.vue';
  import FlowData from './internal/FlowData.vue';
  import { useI18n } from '@/locales/useI18n';
  import { LOCALE_KEYS } from '@/locales/types';
  import type { VFlowDetailsCustomSection, VFlowDetailsItem, VFlowDetailsProps, VFlowDetailsSection } from './types';

  /**
   * Подробиці вузлів графа: що відбувалось на кожному кроці. Зазвичай — вміст модального вікна.
   * Про предметну область не знає: заголовки, тексти й дані розділів готує застосунок.
   */
  const props = defineProps<VFlowDetailsProps>();

  // Без v-model:current компонент гортає сам — так він працює у $modal.open, де props сталі
  const current = defineModel<number>('current', { default: 0 });

  defineSlots<{ custom?: (props: { section: VFlowDetailsCustomSection; item: VFlowDetailsItem }) => any }>();

  const { t } = useI18n();

  const index = computed(() => Math.min(Math.max(current.value, 0), Math.max(props.items.length - 1, 0)));
  const item = computed<VFlowDetailsItem | undefined>(() => props.items[index.value]);

  // Новий крок читають згори, навіть якщо перейшли посиланням знизу
  const rootRef = ref<HTMLElement | null>(null);
  const railRef = ref<HTMLElement | null>(null);
  const back = ref(false);

  /** Довгий шлях не влазить: тримаємо поточний крок посередині стрічки */
  function centerCurrent(behavior: ScrollBehavior) {
    const rail = railRef.value;
    const step = rail?.children[index.value] as HTMLElement | undefined;
    if (!rail || !step) return;
    rail.scrollTo({ left: step.offsetLeft - (rail.clientWidth - step.offsetWidth) / 2, behavior });
  }

  watch(index, (to, from) => (back.value = to < from), { flush: 'sync' });
  watch(
    index,
    () => {
      rootRef.value?.scrollTo({ top: 0 });
      centerCurrent('smooth');
    },
    { flush: 'post' }
  );
  onMounted(() => centerCurrent('auto'));

  const sectionError = (s: VFlowDetailsSection) => s.type === 'exchange' && s.items.some(e => e.error);
  const hasError = (i: VFlowDetailsItem) => !!i.sections?.some(sectionError);

  const siblings = computed(() => {
    const id = item.value?.nodeId;
    if (id === undefined) return [];
    return props.items.map((i, n) => ({ item: i, index: n })).filter(s => s.item.nodeId === id);
  });

  function go(to: number) {
    if (props.items[to]) current.value = to;
  }
</script>
