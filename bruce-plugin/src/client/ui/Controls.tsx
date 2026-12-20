import type { KeyboardEvent as ReactKeyboardEvent } from 'react';
import type { FocusAreaId, TabId } from '../domain/types';
import type { Translate } from '../i18n';
import { Icon } from './Icon';
import { FOCUS_OPTIONS, TABS, type ChoiceOption } from './options';

export interface TabBarProps {
  t: Translate;
  tab: TabId;
  onChange: (tab: TabId) => void;
}

export function TabBar({ t, tab, onChange }: TabBarProps) {
  const onKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const index = TABS.findIndex((item) => item.id === tab);
    if (index < 0) return;
    let next = index;
    if (event.key === 'ArrowLeft') next = (index + TABS.length - 1) % TABS.length;
    else if (event.key === 'ArrowRight') next = (index + 1) % TABS.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = TABS.length - 1;
    onChange(TABS[next].id);
    requestAnimationFrame(() => {
      document.getElementById(`bruce-tab-${TABS[next].id}`)?.focus();
    });
  };

  return (
    <div className="bruce-tabbar">
      <div className="bruce-tabs" role="tablist" aria-label={t('tabs.label')} onKeyDown={onKeyDown}>
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            id={`bruce-tab-${item.id}`}
            aria-selected={tab === item.id}
            aria-controls="bruce-panel"
            tabIndex={tab === item.id ? 0 : -1}
            className="bruce-tab"
            onClick={() => onChange(item.id)}
          >
            <Icon name={item.icon} size={16} />
            {t(item.labelKey)}
          </button>
        ))}
      </div>
    </div>
  );
}

interface RangeSwitchProps<T extends string> {
  t: Translate;
  options: readonly ChoiceOption<T>[];
  value: T;
  onChange: (value: T) => void;
}

export function RangeSwitch<T extends string>({ t, options, value, onChange }: RangeSwitchProps<T>) {
  return (
    <div className="bruce-segment" role="group" aria-label={t('range.label')}>
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          className="bruce-seg"
          aria-pressed={value === option.id}
          onClick={() => onChange(option.id)}
        >
          {t(option.labelKey)}
        </button>
      ))}
    </div>
  );
}

export interface FocusSelectProps {
  t: Translate;
  value: FocusAreaId;
  onChange: (value: FocusAreaId) => void;
}

export function FocusSelect({ t, value, onChange }: FocusSelectProps) {
  return (
    <label className="bruce-focus" title={t('focus.hint')}>
      <span className="bruce-focus-label">{t('focus.label')}</span>
      <span className="bruce-focus-control">
        <select
          className="bruce-focus-select"
          value={value}
          onChange={(event) => onChange(event.target.value as FocusAreaId)}
          aria-label={t('focus.label')}
          aria-describedby="bruce-focus-hint"
        >
          {FOCUS_OPTIONS.map((option) => (
            <option key={option.id} value={option.id}>
              {t(option.labelKey)}
            </option>
          ))}
        </select>
        <Icon name="chevron-down" size={14} />
      </span>
      <span id="bruce-focus-hint" className="bruce-sr">
        {t('focus.hint')}
      </span>
    </label>
  );
}
