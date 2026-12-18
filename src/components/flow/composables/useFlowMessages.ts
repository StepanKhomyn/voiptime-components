import { useI18n } from '@/locales/useI18n';
import { LOCALE_KEYS } from '@/locales/types';
import type { VFlowIssueCode } from '../types';

const KEYS: Record<VFlowIssueCode, LOCALE_KEYS> = {
  self: LOCALE_KEYS.FLOW_ERROR_SELF,
  duplicate: LOCALE_KEYS.FLOW_ERROR_DUPLICATE,
  reverse: LOCALE_KEYS.FLOW_ERROR_REVERSE,
  'no-input': LOCALE_KEYS.FLOW_ERROR_NO_INPUT,
  'no-output': LOCALE_KEYS.FLOW_ERROR_NO_OUTPUT,
  'unknown-node': LOCALE_KEYS.FLOW_ERROR_UNKNOWN_NODE,
  custom: LOCALE_KEYS.FLOW_ERROR_CUSTOM,
  'duplicate-id': LOCALE_KEYS.FLOW_ERROR_DUPLICATE_ID,
  unreachable: LOCALE_KEYS.FLOW_ERROR_UNREACHABLE,
};

export function useFlowMessages() {
  const { t } = useI18n();
  return (code: VFlowIssueCode) => t(KEYS[code]);
}
