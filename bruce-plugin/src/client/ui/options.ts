import type { MessageKey } from '../i18n';
import type {
  BodyMetricField,
  BodyMetricId,
  BodyRangeId,
  FocusAreaId,
  HistoryRangeId,
  TabId,
} from '../domain/types';
import type { IconName } from './Icon';

export interface ChoiceOption<T extends string> {
  id: T;
  labelKey: MessageKey;
}

export const TABS: readonly { id: TabId; labelKey: MessageKey; icon: IconName }[] = [
  { id: 'today', labelKey: 'tab.today', icon: 'today' },
  { id: 'body', labelKey: 'tab.body', icon: 'body' },
  { id: 'diet', labelKey: 'tab.diet', icon: 'diet' },
  { id: 'workout', labelKey: 'tab.workout', icon: 'workout' },
  { id: 'goals', labelKey: 'tab.goals', icon: 'goal' },
];

export const BODY_RANGES: readonly { id: BodyRangeId; weeks: number; labelKey: MessageKey }[] = [
  { id: '12w', weeks: 12, labelKey: 'body.range12' },
  { id: '26w', weeks: 26, labelKey: 'body.range26' },
  { id: '52w', weeks: 52, labelKey: 'body.range52' },
];

export const HISTORY_RANGES: readonly { id: HistoryRangeId; days: number; labelKey: MessageKey }[] = [
  { id: '15d', days: 15, labelKey: 'range.15d' },
  { id: '1m', days: 30, labelKey: 'range.1m' },
  { id: '3m', days: 90, labelKey: 'range.3m' },
  { id: '6m', days: 180, labelKey: 'range.6m' },
  { id: '1y', days: 365, labelKey: 'range.1y' },
];

export const FOCUS_OPTIONS: readonly ChoiceOption<FocusAreaId>[] = [
  { id: 'chest', labelKey: 'focus.chest' },
  { id: 'back', labelKey: 'focus.back' },
  { id: 'shoulders', labelKey: 'focus.shoulders' },
  { id: 'arms', labelKey: 'focus.arms' },
  { id: 'core', labelKey: 'focus.core' },
  { id: 'glutes', labelKey: 'focus.glutes' },
  { id: 'legs', labelKey: 'focus.legs' },
  { id: 'full', labelKey: 'focus.full' },
  { id: 'none', labelKey: 'focus.none' },
];

export interface MetricSpec {
  id: BodyMetricId;
  labelKey: MessageKey;
  field: BodyMetricField;
  unit: string;
  color: string;
  hintKey?: MessageKey;
}

export const METRIC_SPECS: readonly MetricSpec[] = [
  { id: 'weight', labelKey: 'body.metric.weight', field: 'weight', unit: 'kg', color: 'var(--br-blue)' },
  { id: 'bodyFat', labelKey: 'body.metric.bodyFat', field: 'bodyFat', unit: '%', color: 'var(--br-amber)' },
  {
    id: 'leanMass',
    labelKey: 'body.metric.leanMass',
    field: 'leanMass',
    unit: 'kg',
    color: 'var(--br-green)',
    hintKey: 'body.metric.leanMassHint',
  },
];
