<script lang="ts" setup>
  import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
  import type { VtInputEmits, VtInputMethods, VtInputProps } from './types';
  import VIcon from '@/components/icon/VIcon.vue';
  import { useI18n } from '@/locales/useI18n';
  import { LOCALE_KEYS } from '@/locales/types';
  import { isInputPlaceholderOverflowing, useTruncatedLabel } from '@/composables/useTruncatedLabel';

  const { t } = useI18n();

  // Пропси з дефолтними значеннями
  const props = withDefaults(defineProps<VtInputProps>(), {
    type: 'text',
    size: 'medium',
    status: 'default',
    disabled: false,
    clearable: false,
    showPassword: false,
    outlined: false,
    rows: 3,
    resize: 'vertical',
    autosize: false,
    autoGrow: false,
    validateOnInput: true,
    validateOnBlur: true,
  });

  // Відображення label

  const floatingLabelRef = ref<HTMLElement>();
  const { isTruncated: isLabelTruncated, tooltipText: floatingLabelTooltip } = useTruncatedLabel(
    floatingLabelRef,
    () => props.label
  );

  // Плейсхолдер (тільки для не-outlined input, поки поле порожнє)
  const inputRef = ref<HTMLInputElement | HTMLTextAreaElement>();
  const { tooltipText: placeholderTooltip } = useTruncatedLabel(
    inputRef,
    () => {
      const value = props.modelValue;
      const isEmpty = value === undefined || value === null || value === '';
      return !props.outlined && isEmpty ? props.placeholder : '';
    },
    isInputPlaceholderOverflowing
  );

  // Емітери
  const emit = defineEmits<VtInputEmits>();

  // Реактивні змінні
  const textareaRef = ref<HTMLTextAreaElement>();
  const isFocused = ref(false);
  const isPasswordVisible = ref(false);
  const textareaHeight = ref<string>();
  const validationErrors = ref<string[]>([]);
  const isValid = ref(true);
  const isResizing = ref(false);

  // Валідаційні функції
  const validators = {
    email: (value: string): boolean => {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      return emailRegex.test(value);
    },

    url: (value: string): boolean => {
      try {
        new URL(value);
        return true;
      } catch {
        return false;
      }
    },

    number: (value: string): boolean => {
      return !isNaN(Number(value)) && isFinite(Number(value));
    },

    required: (value: string | number): boolean => {
      return value !== '' && value !== null && value !== undefined;
    },

    minlength: (value: string, min: number): boolean => {
      return String(value).length >= min;
    },

    maxlength: (value: string, max: number): boolean => {
      return String(value).length <= max;
    },

    min: (value: string, min: number): boolean => {
      const num = Number(value);
      return !isNaN(num) && num >= min;
    },

    max: (value: string, max: number): boolean => {
      const num = Number(value);
      return !isNaN(num) && num <= max;
    },

    pattern: (value: string, pattern: string): boolean => {
      const regex = new RegExp(pattern);
      return regex.test(value);
    },

    custom: (value: string | number, validator: (val: string | number) => boolean): boolean => {
      return validator(value);
    },
  };

  // Валідація значення
  const validateValue = (value: string | number): void => {
    const errors: string[] = [];
    const stringValue = String(value || '');

    // Перевірка required
    if (props.required && !validators.required(value)) {
      errors.push(props.requiredMessage || t(LOCALE_KEYS.VALIDATION_REQUIRED));
    }

    // Якщо значення порожнє і не required, пропускаємо інші валідації
    if (!stringValue && !props.required) {
      validationErrors.value = errors;
      isValid.value = errors.length === 0;
      return;
    }

    // Валідація за типом
    switch (props.type) {
      case 'email':
        if (stringValue && !validators.email(stringValue)) {
          errors.push(props.emailMessage || t(LOCALE_KEYS.VALIDATION_INVALID_EMAIL));
        }
        break;

      case 'url':
        if (stringValue && !validators.url(stringValue)) {
          errors.push(props.urlMessage || t(LOCALE_KEYS.VALIDATION_INVALID_URL));
        }
        break;

      case 'number':
        if (stringValue && !validators.number(stringValue)) {
          errors.push(props.numberMessage || t(LOCALE_KEYS.VALIDATION_INVALID_NUMBER));
        }
        break;
    }

    // Валідація довжини
    if (props.minlength && stringValue && !validators.minlength(stringValue, props.minlength)) {
      errors.push(props.minlengthMessage || t(LOCALE_KEYS.VALIDATION_MIN_LENGTH, { length: props.minlength }));
    }

    if (props.maxlength && stringValue && !validators.maxlength(stringValue, props.maxlength)) {
      errors.push(props.maxlengthMessage || t(LOCALE_KEYS.VALIDATION_MAX_LENGTH, { length: props.maxlength }));
    }

    // Валідація діапазону для чисел
    if (props.type === 'number' && stringValue && validators.number(stringValue)) {
      if (props.min !== undefined && !validators.min(stringValue, props.min)) {
        errors.push(props.minMessage || t(LOCALE_KEYS.VALIDATION_MIN_NUMBER, { number: props.min }));
      }

      if (props.max !== undefined && !validators.max(stringValue, props.max)) {
        errors.push(props.maxMessage || t(LOCALE_KEYS.VALIDATION_MAX_NUMBER, { number: props.max }));
      }
    }

    // Валідація за патерном
    if (props.pattern && stringValue && !validators.pattern(stringValue, props.pattern)) {
      errors.push(props.patternMessage || t(LOCALE_KEYS.VALIDATION_INVALID_FORMAT));
    }

    // Кастомна валідація
    if (props.customValidator && !validators.custom(value, props.customValidator)) {
      errors.push(props.customValidatorMessage || t(LOCALE_KEYS.VALIDATION_INVALID_FORMAT));
    }

    validationErrors.value = errors;
    isValid.value = errors.length === 0;

    // Емітимо результат валідації
    emit('validation', { isValid: isValid.value, errors: errors });
  };

  // Focus

  const getField = () => (isTextarea.value ? textareaRef.value : inputRef.value);

  const focusField = () => {
    if (props.disabled) return;
    getField()?.focus();
  };

  // Обчислювані властивості
  const isAutoGrow = computed(() => !!props.autoGrow && (props.type === 'text' || props.type === 'textarea'));
  const isTextarea = computed(() => props.type === 'textarea' || isAutoGrow.value);
  // autoGrow для type="text" — без переносів рядків
  const isSingleLineAutoGrow = computed(() => isAutoGrow.value && props.type === 'text');

  // Автоматичні іконки для типів полів
  const getAutomaticPrefixIcon = computed(() => {
    // Для password полів не додаємо автоматичні іконки
    if (props.type === 'password') return null;

    switch (props.type) {
      case 'email':
        return 'mail_email';
      case 'url':
        return 'input_url';
      default:
        return null;
    }
  });

  // Дефолтні іконки для станів
  const getDefaultStatusIcon = computed(() => {
    // Якщо передана користувацька prefix іконка, не показуємо дефолтні
    if (props.prefixIcon) return null;

    // Показуємо дефолтні іконки тільки якщо немає автоматичних іконок типу
    if (getAutomaticPrefixIcon.value) return null;

    // У випадку якщо є errorMessage відображаємо іконку типу error
    if (props.errorMessage) return 'input_alert_triangle';

    // Показуємо іконки для всіх станів, включаючи явно встановлені
    switch (props.status) {
      case 'error':
        return 'input_alert_triangle';
      case 'warning':
        return 'input_alert_circle';
      case 'success':
        return 'input_check_circle';
      default:
        // Для дефолтного стану показуємо іконку тільки при помилці валідації
        if (!isValid.value) {
          return 'input_alert_triangle';
        }
        return null;
    }
  });

  // Іконка помилки показує повний текст помилки, якщо він не вміщається
  const isErrorStatusIcon = computed(() => finalPrefixIcon.value === 'input_alert_circle' && !props.prefixIcon);

  // Визначаємо чи є prefix іконка (користувацька, автоматична або стану)
  const hasPrefix = computed(() => {
    return !!props.prefixIcon || !!getAutomaticPrefixIcon.value || !!getDefaultStatusIcon.value;
  });

  // Визначаємо фінальну prefix іконку
  const finalPrefixIcon = computed(() => {
    return props.prefixIcon || getAutomaticPrefixIcon.value || getDefaultStatusIcon.value;
  });

  // Клас для prefix іконки залежно від стану
  const prefixIconClass = computed(() => {
    const baseClass = 'vt-input__icon';

    // Визначаємо стан для підсвічування іконки
    const iconStatus = props.status !== 'default' ? props.status : isValid.value ? 'default' : 'error';

    // Якщо передана користувацька іконка, підсвічуємо її кольором стану
    if (props.prefixIcon) {
      return baseClass;
    }

    // Для дефолтних іконок стану
    if (getDefaultStatusIcon.value) {
      switch (iconStatus) {
        case 'error':
          return `${baseClass} vt-input__icon--error`;
        case 'warning':
          return `${baseClass} vt-input__icon--warning`;
        case 'success':
          return `${baseClass} vt-input__icon--success`;
        default:
          return baseClass;
      }
    }

    return baseClass;
  });

  // Для suffix іконок забороняємо додавати користувацькі для email/url та password
  const hasSuffix = computed(() => {
    // Для email, url та password не дозволяємо suffix іконки
    if (['email', 'url', 'password'].includes(props.type) && props.suffixIcon) {
      return props.clearable || props.showPassword;
    }
    return !!props.suffixIcon || props.clearable || props.showPassword;
  });

  // Фінальна suffix іконка (тільки якщо дозволено)
  const finalSuffixIcon = computed(() => {
    // Для email, url та password не показуємо користувацькі suffix іконки
    if (['email', 'url', 'password'].includes(props.type)) {
      return null;
    }
    return props.suffixIcon;
  });

  const showClearButton = computed(
    () => props.clearable && !props.disabled && props.modelValue && String(props.modelValue).length > 0
  );

  const currentStatus = computed(() => {
    if (props.status !== 'default') return props.status;
    if (props.errorMessage) return 'error';
    if (!isValid.value) return 'error';
    return 'default';
  });

  // Для outlined стилю визначаємо чи label має бути вгорі
  const isLabelFloating = computed(() => {
    if (!props.outlined) return false;

    const value = props.modelValue;
    const isEmpty = value === undefined || value === null || value === '';

    return isFocused.value || !isEmpty;
  });

  const inputClasses = computed(() => [
    'vt-input',
    props.size ? `vt-input--${props.size}` : 'vt-input--medium',
    `vt-input--${currentStatus.value}`,
    {
      'vt-input--disabled': props.disabled,
      'vt-input--focused': isFocused.value,
      'vt-input--textarea': isTextarea.value,
      'vt-input--auto-grow': isAutoGrow.value,
      'vt-input--has-prefix': hasPrefix.value,
      'vt-input--has-suffix': hasSuffix.value,
      'vt-input--invalid': !isValid.value,
      'vt-input--outlined': props.outlined,
      'vt-input--label-floating': isLabelFloating.value,
    },
  ]);

  const currentInputType = computed(() => {
    if (props.type === 'password') {
      return isPasswordVisible.value ? 'text' : 'password';
    }
    return props.type === 'textarea' ? 'text' : props.type;
  });

  const displayErrorMessage = computed(() => {
    if (props.errorMessage) return props.errorMessage;
    if (validationErrors.value.length > 0) return validationErrors.value[0];
    return '';
  });

  // Помилка на бордері (outlined)
  const borderErrorRef = ref<HTMLElement>();
  const { tooltipText: borderErrorTooltip } = useTruncatedLabel(borderErrorRef, () => displayErrorMessage.value);

  // Визначаємо стиль resize для textarea
  const textareaResize = computed(() => {
    if (isAutoGrow.value) return props.resize;
    // Якщо autosize включений і є maxRows, відключаємо ручний resize
    if (props.autosize && typeof props.autosize === 'object' && props.autosize.maxRows) {
      return 'none';
    }
    // Якщо autosize включений але немає maxRows, дозволяємо ручний resize
    return props.resize;
  });

  // Методи
  const handleInput = (event: Event) => {
    const target = event.target as HTMLInputElement | HTMLTextAreaElement;
    let value: string | number = target.value;

    // Для однорядкового autoGrow прибираємо переноси рядків (наприклад, із вставленого тексту)
    if (isSingleLineAutoGrow.value && /[\r\n]/.test(value)) {
      value = value.replace(/\r?\n/g, ' ');
      target.value = value;
    }

    // Конвертація для number типу
    if (props.type === 'number' && value !== '') {
      const numValue = Number(value);
      if (!isNaN(numValue)) {
        value = numValue;
      }
    }

    emit('update:modelValue', value);
    emit('input', event);

    // Валідація при введенні
    if (props.validateOnInput) {
      validateValue(value);
    }

    // Автоматичне підлаштування висоти тільки при введенні тексту
    if (isTextarea.value && props.autosize && !isResizing.value) {
      nextTick(() => calculateTextareaHeight());
    }

    if (isAutoGrow.value) {
      nextTick(calculateAutoGrowHeight);
    }
  };

  const handleTextareaKeydown = (event: KeyboardEvent) => {
    if (isSingleLineAutoGrow.value && event.key === 'Enter') {
      event.preventDefault();
    }
    emit('keydown', event);
  };

  const handleChange = (event: Event) => {
    emit('change', event);

    // Валідація при зміні
    if (!props.validateOnInput) {
      const target = event.target as HTMLInputElement | HTMLTextAreaElement;
      validateValue(target.value);
    }
  };

  const handleFocus = (event: FocusEvent) => {
    isFocused.value = true;
    emit('focus', event);
  };

  const handleBlur = (event: FocusEvent) => {
    isFocused.value = false;
    emit('blur', event);

    // Валідація при втраті фокусу
    if (props.validateOnBlur) {
      const target = event.target as HTMLInputElement | HTMLTextAreaElement;
      validateValue(target.value);
    }
  };

  const handleClear = () => {
    emit('update:modelValue', '');
    emit('clear');
    getField()?.focus();

    // Очистка помилок валідації
    validationErrors.value = [];
    isValid.value = true;
    emit('validation', { isValid: true, errors: [] });
  };

  const togglePasswordVisibility = () => {
    isPasswordVisible.value = !isPasswordVisible.value;
    nextTick(() => {
      getField()?.focus();
    });
  };

  const calculateTextareaHeight = () => {
    if (!textareaRef.value || !props.autosize || isResizing.value) return;

    const textarea = textareaRef.value;

    // Зберігаємо поточну висоту
    const currentHeight = textarea.style.height;

    // Тимчасово скидаємо висоту для точного вимірювання
    textarea.style.height = 'auto';

    let height = textarea.scrollHeight;

    if (typeof props.autosize === 'object') {
      const lineHeight = parseInt(getComputedStyle(textarea).lineHeight);
      const minHeight = props.autosize.minRows ? props.autosize.minRows * lineHeight : 0;
      const maxHeight = props.autosize.maxRows ? props.autosize.maxRows * lineHeight : Infinity;

      height = Math.max(minHeight, Math.min(height, maxHeight));
    }

    const newHeight = `${height}px`;

    // Встановлюємо нову висоту тільки якщо вона відрізняється
    if (newHeight !== currentHeight) {
      textareaHeight.value = newHeight;
      textarea.style.height = newHeight;
    }
  };

  // AutoGrow: висота за вмістом (до maxRows), але не менша за висоту, яку користувач задав вручну
  const AUTO_GROW_DEFAULT_MAX_ROWS = 6;
  let autoGrowManualHeight = 0;
  let autoGrowHeight = 0;

  const calculateAutoGrowHeight = () => {
    if (!textareaRef.value || !isAutoGrow.value || isResizing.value) return;

    const textarea = textareaRef.value;
    const style = getComputedStyle(textarea);
    const lineHeight = parseFloat(style.lineHeight) || 20;
    const paddings = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
    const maxRows =
      (typeof props.autoGrow === 'object' && props.autoGrow.maxRows) || AUTO_GROW_DEFAULT_MAX_ROWS;
    const maxHeight = lineHeight * maxRows + paddings;

    textarea.style.height = 'auto';
    const contentHeight = textarea.scrollHeight;
    autoGrowHeight = Math.max(Math.min(contentHeight, maxHeight), autoGrowManualHeight);

    textareaHeight.value = `${autoGrowHeight}px`;
    textarea.style.height = textareaHeight.value;
    textarea.style.overflowY = contentHeight > autoGrowHeight ? 'auto' : 'hidden';
  };

  // Після ручного ресайзу запам'ятовуємо висоту, щоб автопідбір її не скидав
  const saveAutoGrowManualHeight = () => {
    if (!textareaRef.value || !isAutoGrow.value) return;

    const textarea = textareaRef.value;
    const height = parseFloat(textarea.style.height);
    if (!height || Math.abs(height - autoGrowHeight) < 1) return;

    autoGrowManualHeight = height;
    autoGrowHeight = height;
    textareaHeight.value = `${height}px`;
    textarea.style.overflowY = textarea.scrollHeight > height ? 'auto' : 'hidden';
  };

  // Додаємо обробники для відстеження ручного ресайзу
  const handleMouseDown = (event: MouseEvent) => {
    if (!textareaRef.value) return;

    // Перевіряємо, чи дозволений ручний resize
    const isResizeAllowed = textareaResize.value !== 'none';
    if (!isResizeAllowed) return;

    const textarea = textareaRef.value;
    const rect = textarea.getBoundingClientRect();

    // Перевіряємо, чи клік відбувся в правому нижньому куті (зона ресайзу)
    const isResizeHandle = event.clientX > rect.right - 20 && event.clientY > rect.bottom - 20;

    if (isResizeHandle) {
      isResizing.value = true;

      const handleMouseUp = () => {
        isResizing.value = false;
        saveAutoGrowManualHeight();
        document.removeEventListener('mouseup', handleMouseUp);
      };

      document.addEventListener('mouseup', handleMouseUp);
    }
  };

  // Методи для експорту (ref methods)
  const focus = () => getField()?.focus();
  const blur = () => getField()?.blur();
  const select = () => getField()?.select();

  const clear = () => {
    handleClear();
  };

  const validate = () => {
    validateValue(props.modelValue || '');
    return isValid.value;
  };

  const clearValidation = () => {
    validationErrors.value = [];
    isValid.value = true;
    emit('validation', { isValid: true, errors: [] });
  };

  const getInputElement = () => {
    return getField() || null;
  };

  const getValidationState = () => {
    return {
      isValid: isValid.value,
      errors: [...validationErrors.value],
    };
  };

  // Експорт методів через defineExpose
  defineExpose<VtInputMethods>({
    focus,
    blur,
    select,
    clear,
    validate,
    clearValidation,
    getInputElement,
    getValidationState,
  });

  // Watchers
  watch(
    () => props.modelValue,
    newValue => {
      if (isTextarea.value && props.autosize && !isResizing.value) {
        nextTick(calculateTextareaHeight);
      }

      if (isAutoGrow.value) {
        nextTick(calculateAutoGrowHeight);
      }

      // Валідація при зміні modelValue ззовні
      if (props.validateOnInput) {
        validateValue(newValue || '');
      }
    }
  );

  // Початкова валідація
  watch(
    () => [props.required, props.minlength, props.maxlength, props.min, props.max, props.pattern],
    () => {
      if (props.modelValue !== undefined && props.modelValue !== '') {
        validateValue(props.modelValue);
      }
    },
    { immediate: true }
  );

  // Lifecycle
  onMounted(() => {
    if (isTextarea.value && props.autosize) {
      calculateTextareaHeight();
    }

    if (isAutoGrow.value) {
      nextTick(calculateAutoGrowHeight);
    }

    // Початкова валідація якщо є значення
    if (props.modelValue !== undefined && props.modelValue !== '') {
      validateValue(props.modelValue);
    }
  });

  // Resize observer тільки для autosize без можливості ручного ресайзу
  let resizeObserver: ResizeObserver | null = null;

  onMounted(() => {
    // ResizeObserver використовуємо тільки якщо autosize включений
    // і ручний resize відключений
    if (isTextarea.value && props.autosize) {
      // Не використовуємо ResizeObserver, щоб уникнути конфліктів
      // Замість цього покладаємося на обробники подій
    }
  });

  onUnmounted(() => {
    if (resizeObserver) {
      resizeObserver.disconnect();
      resizeObserver = null;
    }
  });
</script>

<template>
  <div :class="inputClasses">
    <!-- Label для не-outlined стилю -->
    <label v-if="label && !outlined" :for="id" class="vt-input__label">
      {{ label }}
      <span v-if="required" class="vt-input__required">*</span>
    </label>

    <!-- Input Container -->
    <div class="vt-input__container">
      <!-- Floating Label для outlined стилю -->
      <label
        v-if="label && outlined"
        ref="floatingLabelRef"
        v-tooltip="floatingLabelTooltip()"
        :class="{ 'vt-input__floating-label--truncated': isLabelTruncated }"
        class="vt-input__floating-label"
        data-placement="top"
        @mousedown.prevent
        @click="focusField"
      >
        {{ label }}
        <span v-if="required" class="vt-input__required">*</span>
      </label>

      <!-- Prefix Icon -->
      <div
        v-if="hasPrefix"
        v-tooltip="isErrorStatusIcon ? borderErrorTooltip() : ''"
        class="vt-input__prefix"
        data-placement="top"
      >
        <VIcon :class="prefixIconClass" :name="finalPrefixIcon!" />
      </div>

      <!-- Input Element -->
      <textarea
        v-if="isTextarea"
        :id="id"
        ref="textareaRef"
        :autocomplete="autocomplete"
        :cols="cols"
        :disabled="disabled"
        :maxlength="maxlength"
        :minlength="minlength"
        :name="name"
        :placeholder="outlined ? '' : placeholder"
        :required="required"
        :rows="isAutoGrow ? 1 : rows"
        :style="{ resize: textareaResize, height: textareaHeight }"
        :tabindex="tabindex"
        :value="modelValue"
        class="vt-input__field vt-input__textarea"
        @blur="handleBlur"
        @change="handleChange"
        @click="$emit('click', $event)"
        @focus="handleFocus"
        @input="handleInput"
        @keydown="handleTextareaKeydown"
        @keypress="$emit('keypress', $event)"
        @keyup="$emit('keyup', $event)"
        @mousedown="handleMouseDown"
      />

      <input
        v-else
        :id="id"
        ref="inputRef"
        v-tooltip="placeholderTooltip()"
        :autocomplete="autocomplete"
        data-placement="top"
        :disabled="disabled"
        :max="max"
        :maxlength="maxlength"
        :min="min"
        :minlength="minlength"
        :name="name"
        :pattern="pattern"
        :placeholder="outlined ? '' : placeholder"
        :required="required"
        :step="step"
        :tabindex="tabindex"
        :type="currentInputType"
        :value="modelValue"
        class="vt-input__field"
        @blur="handleBlur"
        @change="handleChange"
        @click="$emit('click', $event)"
        @focus="handleFocus"
        @input="handleInput"
        @keydown="$emit('keydown', $event)"
        @keypress="$emit('keypress', $event)"
        @keyup="$emit('keyup', $event)"
      />

      <!-- Suffix Icons -->
      <div v-if="hasSuffix" class="vt-input__suffix">
        <!-- Clear Button -->
        <button v-if="showClearButton" class="vt-input__clear-btn" type="button" @click="handleClear">
          <VIcon class="vt-input__icon" name="input_close" />
        </button>

        <!-- Password Toggle -->
        <button
          v-if="showPassword && type === 'password'"
          class="vt-input__password-btn"
          type="button"
          @click="togglePasswordVisibility"
        >
          <VIcon :name="isPasswordVisible ? 'input_eye_opened' : 'input_eye_closed'" class="vt-input__icon" />
        </button>

        <!-- Suffix Icon -->
        <VIcon v-if="finalSuffixIcon" :name="finalSuffixIcon" class="vt-input__icon" />
      </div>

      <!-- Error Message на бордері для outlined -->
      <div
        v-if="outlined && displayErrorMessage"
        ref="borderErrorRef"
        v-tooltip="borderErrorTooltip()"
        class="vt-input__border-error"
        data-placement="bottom"
      >
        {{ displayErrorMessage }}
      </div>
    </div>

    <!-- Helper Text / Error Message для не-outlined -->
    <div v-if="!outlined && (helperText || displayErrorMessage)" class="vt-input__help">
      <span v-if="displayErrorMessage" class="vt-input__error">
        {{ displayErrorMessage }}
      </span>
      <span v-else-if="helperText" class="vt-input__helper">
        {{ helperText }}
      </span>
    </div>

    <!-- Helper Text для outlined (без помилок) -->
    <div v-if="outlined && helperText && !displayErrorMessage" class="vt-input__help">
      <span class="vt-input__helper">
        {{ helperText }}
      </span>
    </div>

    <!-- Multiple Validation Errors -->
    <div v-if="!outlined && validationErrors.length > 1 && showAllErrors" class="vt-input__errors">
      <div v-for="(error, index) in validationErrors" :key="index" class="vt-input__error-item">
        <span>{{ error }}</span>
      </div>
    </div>
  </div>
</template>
