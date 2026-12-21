// VOption.vue - виправлена версія
<script lang="ts" setup>
  import { computed, inject, onBeforeUnmount, onMounted, useSlots, watch } from 'vue';
  import type { VtOptionEmits, VtSelectContext, VtSelectOption } from './types';
  import { VtSelectContextKey } from './types';

  // Пропси
  const props = defineProps<VtSelectOption>();

  // Емітери
  const emit = defineEmits<VtOptionEmits>();

  // Слоти
  const slots = useSlots();

  // Інжектимо контекст від батьківського Select
  const selectContext = inject<VtSelectContext>(VtSelectContextKey);

  if (!selectContext) {
    console.warn('VOption повинен використовуватися всередині VSelect');
  }

  // Створюємо об'єкт опції
  const option = computed(() => ({
    label: props.label,
    value: props.value,
    disabled: props.disabled || false,
  }));

  // Реєструємо опцію при монтуванні
  onMounted(() => {
    if (selectContext) {
      // ВИПРАВЛЕННЯ: правильно передаємо слот контент
      const slotContent = slots.default ? () => slots.default!() : null;
      selectContext.registerOption(option.value, slotContent);
    }
  });

  // Пропси змінились (disabled, label, value) — перереєструємо, інакше VSelect
  // далі показує знімок, зроблений при монтуванні
  // Стежимо за вмістом, а не за посиланням: value-об'єкт (напр. return-object в AsyncSelect)
  // створюється заново на кожен рендер. Реєстрація змінює стан VSelect → рендер → новий
  // об'єкт → знову реєстрація: нескінченний цикл (Maximum recursive updates).
  const contentKey = (value: unknown) => (value !== null && typeof value === 'object' ? JSON.stringify(value) : value);
  let registeredValue = props.value;

  // Масив ДЖЕРЕЛ (не getter, що повертає масив): Vue порівнює кожне окремо, а новий
  // масив з getter-а був би «зміною» на кожен перерахунок — і цикл повернувся б
  watch(
    [() => contentKey(props.value), () => props.label, () => props.disabled || false],
    ([nextKey], [prevKey]) => {
      if (!selectContext) return;
      if (nextKey !== prevKey) selectContext.unregisterOption(registeredValue);
      registeredValue = props.value;
      const slotContent = slots.default ? () => slots.default!() : null;
      selectContext.registerOption(option.value, slotContent);
    }
  );

  // Видаляємо опцію при демонтуванні
  onBeforeUnmount(() => {
    if (selectContext) {
      selectContext.unregisterOption(props.value);
    }
  });
</script>

<template>
  <!-- VOption тепер тільки реєструється, але не рендериться -->
  <!-- Рендеринг відбувається в VtSelect через v-for -->
  <div style="display: none">
    <slot />
  </div>
</template>
