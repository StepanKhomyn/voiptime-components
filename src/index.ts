// index.ts - оновлений головний файл бібліотеки
import type { App } from 'vue';
import VButton from './components/button/VButton.vue';
import VIcon from './components/icon/VIcon.vue';
import VLoader from './components/loader/VLoader.vue';
import VModal from './components/modal/VModal.vue';
import VPagination from './components/pagination/VPagination.vue';
import VCheckbox from './components/checkbox/VCheckbox.vue';
import VRadiobox from './components/radiobox/VRadiobox.vue';
import VTable from './components/table/VTable.vue';
import VTableColumn from './components/table/VTableColumn.vue';
import VDropdown from './components/dropdown/VDropdown.vue';
import VDropdownItem from './components/dropdown/VDropdownItem.vue';
import VInput from './components/input/VInput.vue';
import VSelect from './components/select/VSelect.vue';
import VLocaleSelect from '@/components/select/VLocaleSelect.vue';
import VOption from './components/select/VOption.vue';
import VDatePicker from './components/datepicker/VDatePicker.vue';
import VTimePicker from './components/timepicker/VTimePicker.vue';
import VCollapse from './components/collapse/VCollapse.vue';
import VCollapseItem from './components/collapse/VCollapseItem.vue';
import VTabs from './components/tabs/VTabs.vue';
import VTabItem from './components/tabs/VTabItem.vue';
import VUpload from './components/upload/VUpload.vue';
import VSidebar from './components/sidebar/VSidebar.vue';
import VLogin from '@/components/login/VLogin.vue';
import VLoginLogo from '@/components/login/VLoginLogo.vue';
import VDynamicFilter from '@/components/dynamic-filter/VDynamicFilter.vue';
import VSlider from '@/components/slider/VSlider.vue';
import VSliderMarkRange from '@/components/slider/VSliderMarkRange.vue';
import VChart from '@/components/charts/VChart.vue';
import VInfoBox from '@/components/info-box/VInfoBox.vue';
import VTransferList from '@/components/transfer-list/VTransferList.vue';
import VAvatar from '@/components/avatar/VAvatar.vue';
import VAvatarUpload from '@/components/avatar-upload/VAvatarUpload.vue';
import VColorPicker from '@/components/color-picker/VColorPicker.vue';
import VTimerDuration from '@/components/timer/VTimerDuration.vue';
import VImageFullscreen from '@/components/image-fullscreen/VImageFullscreen.vue';
import VBreadcrumb from '@/components/breadcrumb/VBreadcrumb.vue';
import VBreadcrumbItem from '@/components/breadcrumb/VBreadcrumbItem.vue';
import VAudio from '@/components/audio/VAudio.vue';
import VEmpty from '@/components/empty/VEmpty.vue';
import VEditor from '@/components/editor/VEditor.vue';
import VBadge from '@/components/badge/VBadge.vue';
import VTag from '@/components/tag/VTag.vue';
import VDivider from '@/components/divider/VDivider.vue';
import VAppBar from '@/components/app-bar/VAppBar.vue';
import VNavRail from '@/components/nav-rail/VNavRail.vue';
import VWidgetGrid from '@/components/widget-grid/VWidgetGrid.vue';
import VWidgetCard from '@/components/widget-card/VWidgetCard.vue';
import VDonutSummary from '@/components/donut-summary/VDonutSummary.vue';
import VFlow from '@/components/flow/VFlow.vue';
import VFlowDetails from '@/components/flow/VFlowDetails.vue';
import VOrb from '@/components/orb/VOrb.vue';
import VOrbPlayer from '@/components/orb/VOrbPlayer.vue';
import VThinking from '@/components/thinking/VThinking.vue';
import VChatInput from '@/components/chat-input/VChatInput.vue';
import VConversation from '@/components/conversation/VConversation.vue';
import VChatHistory from '@/components/chat-history/VChatHistory.vue';
import VChat from '@/components/chat/VChat.vue';

import './assets/main.scss';
import { tooltipDirective } from './directives/tooltip/tooltip';
import { loaderDirective } from './directives/loader/loader';
import { VModalPlugin } from './components/modal/plugin';
import { VMessagePlugin } from './components/message/message-plugin';
import { I18nPlugin, setLocale as internalSetLocale } from './locales/index';
import { LANGUAGES } from './locales/types';

// ----------------- Експортуємо компоненти ----------------
export {
  VButton,
  VIcon,
  VLoader,
  VModal,
  VPagination,
  VCheckbox,
  VRadiobox,
  VTable,
  VTableColumn,
  VDropdown,
  VDropdownItem,
  VInput,
  VSelect,
  VLocaleSelect,
  VOption,
  VDatePicker,
  VTimePicker,
  VCollapse,
  VCollapseItem,
  VTabs,
  VTabItem,
  VUpload,
  VSidebar,
  VLogin,
  VLoginLogo,
  VDynamicFilter,
  VSlider,
  VSliderMarkRange,
  VChart,
  VInfoBox,
  VTransferList,
  VAvatar,
  VAvatarUpload,
  VColorPicker,
  VTimerDuration,
  VImageFullscreen,
  VBreadcrumb,
  VBreadcrumbItem,
  VAudio,
  VEmpty,
  VEditor,
  VBadge,
  VTag,
  VDivider,
  VAppBar,
  VNavRail,
  VWidgetGrid,
  VWidgetCard,
  VDonutSummary,
  VFlow,
  VFlowDetails,
  VOrb,
  VOrbPlayer,
  VThinking,
  VChatInput,
  VConversation,
  VChatHistory,
  VChat,
};

// ----------------- Експортуємо директиви -----------------
export { tooltipDirective };
export { loaderDirective };

// ----------------- Експортуємо типи -----------------
export type { VButtonProps, VButtonEmits, VButtonType } from './components/button/types';
export type { IconName, GroupIconName, IconGroup, LegacyIconName } from './components/icon/icons';
export { iconGroups } from './components/icon/icons';
export type { TooltipPlacement } from './directives/tooltip/types';

// AI: куля, «думаю», поле чату, переписка
export type {
  VOrbProps,
  VOrbState,
  VOrbLevel,
  VOrbPlayerProps,
  VOrbPlayerEmits,
  VOrbPlayerSource,
} from './components/orb/types';
export { ORB_COLORS, ORB_PRESETS, getOrbColors } from './components/orb/renderer';
export type { VThinkingProps } from './components/thinking/types';
export type { VChatFile, VChatUploadProps } from './components/chat-files/types';
export type { VChatInputProps, VChatInputEmits, VChatInputSubmitKey } from './components/chat-input/types';
export type {
  VConversationProps,
  VConversationMessage,
  VConversationRole,
  VConversationVariant,
  VConversationEmits,
} from './components/conversation/types';
export type {
  VChatHistoryProps,
  VChatHistoryEmits,
  VChatHistoryItem,
  VChatHistoryId,
} from './components/chat-history/types';
export type { VChatProps, VChatEmits } from './components/chat/types';

export type { VModalProps, VModalEmits, VModalSize, VModalConfig, VModalInstance } from './components/modal/types';

// VMessage типи
export type { VMessageType, VMessageOptions, VMessageInstance, VMessageMethods } from './components/message/types';

export type {
  PaginationProps,
  PaginationEmits,
  PaginationChangeData,
  PaginationState,
  PaginationCalculations,
} from './components/pagination/types';

export type { VCheckboxProps, VCheckboxEmits, VCheckboxSlots } from './components/checkbox/types';
export type { VRadioboxProps, VRadioboxEmits } from './components/radiobox/types';

// ----------------- Експортуємо валідацію -----------------
export * from './validation';

// Таблиця
export type {
  VTableProps,
  VTableEmits,
  VTableColumnProps,
  VTableColumnGroup,
  VTableStyleConfig,
  VTableRenderSlot,
  SortDirection,
  SortState,
  StickyPosition,
  ResizeState,
  SortChangeEventData,
  SelectionChangeEventData,
  VTableRowHighlightType,
  VTableRowHighlight,
  VTableRowHighlightFunction,
} from './components/table/types';

// Dropdown
export type {
  DropdownProps,
  DropdownItemProps,
  DropdownEmits,
  DropdownItemEmits,
  DropdownExpose,
  DropdownContext,
  DropdownTriggerType,
  DropdownPlacement,
} from './components/dropdown/types';

export type {
  VtInputProps,
  VtInputEmits,
  VtInputMethods,
  VtInputValidationResult,
  VtInputAutosizeConfig,
  VtInputSize,
  VtInputStatus,
  VtInputType,
  VtInputResize,
} from './components/input/types';

export type {
  VtSelectProps,
  VtSelectEmits,
  VtSelectMethods,
  VtSelectOption,
  VtSelectStatus,
  VtSelectContext,
  VtOptionEmits,
  VLocaleSelectProps,
  VLocale,
  VLocaleEmits,
} from './components/select/types';

// VDatePicker
export type {
  DatePickerType,
  DatePickerSize,
  DateValue,
  DateRangeValue,
  DatePickerValue,
  VDatePickerProps,
  VDatePickerEmits,
  VDatePickerMethods,
  DatePickerShortcut,
  FormatToken,
  DateValidationResult,
} from './components/datepicker/types';

// VTimePicker
export type {
  TimePickerType,
  TimePickerSize,
  TimeValue,
  TimeRangeValue,
  TimePickerValue,
  VTimePickerProps,
  VTimePickerEmits,
  VTimePickerMethods,
  TimeObject,
  TimeValidationResult,
} from './components/timepicker/types';

// VCollapse
export type {
  CollapseItemProps,
  CollapseProps,
  CollapseEmits,
  CollapseItemEmits,
  CollapseContext,
} from './components/collapse/types';

// VTabs
export type { VTabsProps, VTabItemProps, VTabsEmits } from './components/tabs/types';

// ----------------- login ------------------
export type {
  VAuthentificationProps,
  VAuthentificationData,
  VAuthentificationEmits,
  VLoginLogoProps,
} from './components/login/types';

// ----------------- Upload -----------------
export { FileValidator, FileParser } from './components/upload/types';

export type {
  UploadFile,
  VUploadProps,
  VUploadEmits,
  UploadError,
  ParseResult,
  SheetParseResult,
} from './components/upload/types';

export type {
  VSliderProps,
  VSliderEmits,
  VSingleMarkRangeProps,
  VSingleMarkRangeEmits,
} from './components/slider/types';

export type { VChartType, VChartProps } from './components/charts/types';

//InfoBoxProps
export type { VInfoBoxProps, VInfoBoxType } from './components/info-box/types';

//TransferListProps
export type { VTransferListProps, VTransferListEmits } from './components/transfer-list/types';

//ColorPickerProps
export type { VColorPickerProps, VColorPickerEmits } from './components/color-picker/types';

//AvatarProps
export type { VAvatarProps } from './components/avatar/types';

//AvatarUploadProps
export type { VAvatarUploadProps, VAvatarUploadEmits } from './components/avatar-upload/types';

//TimerDurationProps
export type { VTimerDurationProps } from './components/timer/types';

//Breadcrumb
export type { VBreadcrumbProps, VBreadcrumbItemProps, VBreadcrumbItemEmits } from './components/breadcrumb/types';

//AudioProps
export type { VAudioProps, VAudioEmits } from './components/audio/types';

//EmptyProps
export type { VEmptyProps } from './components/empty/types';

//EditorProps
export type { VtEditorProps, VtEditorEmits, VtEditorCommand } from './components/editor/types';

//BadgeProps
export type { VBadgeProps } from './components/badge/types';

//TagProps
export type { VTagProps, VTagEmits, VTagColor, VTagPresetColor, VTagSize, VTagVariant } from './components/tag/types';
export { TAG_PRESET_COLORS } from './components/tag/types';

//DividerProps
export type { VDividerProps } from './components/divider/types';

//AppBarProps
export type { VAppBarProps } from './components/app-bar/types';

//NavRailProps
export type { VNavRailProps, VNavRailEmits } from './components/nav-rail/types';

//WidgetGrid
export type {
  VWidgetGridProps,
  VWidgetGridEmits,
  VWidgetGridItem,
  VWidgetGridLayout,
  VWidgetGridId,
  VWidgetGridResizeHandle,
  VWidgetGridSlotProps,
} from './components/widget-grid/types';
export { compactLayout as compactWidgetGridLayout } from './components/widget-grid/layout';

//WidgetCard
export type { VWidgetCardProps, VWidgetCardEmits } from './components/widget-card/types';

//DonutSummary
export type { VDonutSummaryProps, VDonutSummaryItem, VDonutSummaryLayout } from './components/donut-summary/types';
export type { ChartSegment } from './components/charts/types';

//Flow
export type {
  VFlowProps,
  VFlowEmits,
  VFlowNode,
  VFlowEdge,
  VFlowPoint,
  VFlowViewport,
  VFlowConnection,
  VFlowSelection,
  VFlowLayoutOptions,
  VFlowNodeSlotProps,
  VFlowRules,
  VFlowIssue,
  VFlowIssueCode,
  VFlowConnectionError,
  VFlowConnectionErrorCode,
  VFlowDetailsProps,
  VFlowDetailsItem,
  VFlowDetailsSection,
  VFlowDetailsTextSection,
  VFlowDetailsFieldsSection,
  VFlowDetailsMessagesSection,
  VFlowDetailsExchangeSection,
  VFlowDetailsLinkSection,
  VFlowDetailsCustomSection,
  VFlowDetailsExchange,
  VFlowDetailsData,
} from './components/flow/types';
export { layoutFlow } from './components/flow/layout';
export { validateFlow, checkConnection as checkFlowConnection } from './components/flow/validation';

// ----------------- Експортуємо константи -----------------
export { DEFAULT_COLUMN_CONFIG } from './components/table/types';
export { DropdownContextKey } from './components/dropdown/types';
export { VtSelectContextKey } from './components/select/types';

// VDatePicker константи
export { FORMAT_TOKENS, DEFAULT_FORMATS, isValidDate, validateDateValue } from './components/datepicker/types';

// VTimePicker константи
export {
  DEFAULT_TIME_FORMATS,
  isValidTimeString,
  validateTimeValue,
  formatTime,
  parseTimeString,
  generateTimeOptions,
} from './components/timepicker/types';

// ----------------- Плагіни -----------------
export { VModalPlugin, modalManager } from './components/modal/plugin';
export { VMessagePlugin, VMessage, messageManager } from './components/message/message-plugin';

// ----------------- Локалізація (тільки публічний API) -----------------

// Публічна функція для зміни мови
export function setLocale(locale: LANGUAGES): void {
  internalSetLocale(locale);
}

export { LANGUAGES };

// ----------------- Інтерфейс опцій плагіна -----------------
export interface VUIPluginOptions {
  prefix?: string;
  modal?: boolean;
  message?: boolean;
  locale?: LANGUAGES; // Початкова мова (за замовчуванням: uk)
}

const VUIPlugin = {
  install(app: App, options: VUIPluginOptions = {}) {
    const { prefix = 'V', modal = true, message = true, locale = LANGUAGES.uk } = options;

    // Реєстрація компонентів
    app.component(`${prefix}Button`, VButton);
    app.component(`${prefix}Icon`, VIcon);
    app.component(`${prefix}Loader`, VLoader);
    app.component(`${prefix}Modal`, VModal);
    app.component(`${prefix}Pagination`, VPagination);
    app.component(`${prefix}Checkbox`, VCheckbox);
    app.component(`${prefix}Radiobox`, VRadiobox);
    app.component(`${prefix}Table`, VTable);
    app.component(`${prefix}TableColumn`, VTableColumn);
    app.component(`${prefix}Dropdown`, VDropdown);
    app.component(`${prefix}DropdownItem`, VDropdownItem);
    app.component(`${prefix}Input`, VInput);
    app.component(`${prefix}Select`, VSelect);
    app.component(`${prefix}Option`, VOption);
    app.component(`${prefix}DatePicker`, VDatePicker);
    app.component(`${prefix}TimePicker`, VTimePicker);
    app.component(`${prefix}Collapse`, VCollapse);
    app.component(`${prefix}CollapseItem`, VCollapseItem);
    app.component(`${prefix}Tabs`, VTabs);
    app.component(`${prefix}TabItem`, VTabItem);
    app.component(`${prefix}Upload`, VUpload);
    app.component(`${prefix}Sidebar`, VSidebar);
    app.component(`${prefix}Login`, VLogin);
    app.component(`${prefix}LoginLogo`, VLoginLogo);
    app.component(`${prefix}LocaleSelect`, VLocaleSelect);
    app.component(`${prefix}DynamicFilter`, VDynamicFilter);
    app.component(`${prefix}Slider`, VSlider);
    app.component(`${prefix}SliderMarkRange`, VSliderMarkRange);
    app.component(`${prefix}Chart`, VChart);
    app.component(`${prefix}InfoBox`, VInfoBox);
    app.component(`${prefix}TransferList`, VTransferList);
    app.component(`${prefix}Avatar`, VAvatar);
    app.component(`${prefix}AvatarUpload`, VAvatarUpload);
    app.component(`${prefix}ImageFullscreen`, VImageFullscreen);
    app.component(`${prefix}Breadcrumb`, VBreadcrumb);
    app.component(`${prefix}BreadcrumbItem`, VBreadcrumbItem);
    app.component(`${prefix}Audio`, VAudio);
    app.component(`${prefix}Empty`, VEmpty);
    app.component(`${prefix}Editor`, VEditor);
    app.component(`${prefix}Badge`, VBadge);
    app.component(`${prefix}Tag`, VTag);
    app.component(`${prefix}Divider`, VDivider);
    app.component(`${prefix}AppBar`, VAppBar);
    app.component(`${prefix}NavRail`, VNavRail);
    app.component(`${prefix}WidgetGrid`, VWidgetGrid);
    app.component(`${prefix}WidgetCard`, VWidgetCard);
    app.component(`${prefix}DonutSummary`, VDonutSummary);
    app.component(`${prefix}Flow`, VFlow);
    app.component(`${prefix}FlowDetails`, VFlowDetails);
    app.component(`${prefix}Orb`, VOrb);
    app.component(`${prefix}OrbPlayer`, VOrbPlayer);
    app.component(`${prefix}Thinking`, VThinking);
    app.component(`${prefix}ChatInput`, VChatInput);
    app.component(`${prefix}Conversation`, VConversation);
    app.component(`${prefix}ChatHistory`, VChatHistory);
    app.component(`${prefix}Chat`, VChat);

    // Директиви
    app.directive('tooltip', tooltipDirective);
    app.directive('loader', loaderDirective);

    // Плагіни
    if (modal) {
      app.use(VModalPlugin);
    }

    if (message) {
      app.use(VMessagePlugin);
    }

    // Ініціалізація локалізації з вибраною мовою
    app.use(I18nPlugin, { locale: locale as LANGUAGES });
  },
};

export default VUIPlugin;
export const install = VUIPlugin.install;

// ----------------- Глобальні властивості -----------------
declare module 'vue' {
  interface ComponentCustomProperties {
    $modal: import('./components/modal/types').VModalInstance;
    $message: import('./components/message/types').VMessageMethods;
    $messageStack: {
      closeAll: () => void;
      getCount: () => number;
      closeById: (id: number) => void;
    };
  }
}

export {};
