import { useState, type FormEvent } from 'react';
import type { FocusAreaId, GoalSettings } from '../domain/types';
import type { MessageKey, Translate } from '../i18n';
import { FocusSelect } from './Controls';

interface GoalsDraft {
  age: string;
  heightCm: string;
  healthNotes: string;
  bodyFatTargetPct: string;
  weightTargetKg: string;
  dailyWorkoutMinutes: string;
}

type NumericGoalKey = Exclude<keyof GoalsDraft, 'healthNotes'>;

const BASIC_FIELDS: readonly { key: NumericGoalKey; labelKey: MessageKey; step: string }[] = [
  { key: 'age', labelKey: 'goals.age', step: '1' },
  { key: 'heightCm', labelKey: 'goals.height', step: '0.1' },
];

const TARGET_FIELDS: readonly { key: NumericGoalKey; labelKey: MessageKey; step: string }[] = [
  { key: 'bodyFatTargetPct', labelKey: 'goals.bodyFatTarget', step: '0.1' },
  { key: 'weightTargetKg', labelKey: 'goals.weightTarget', step: '0.1' },
  { key: 'dailyWorkoutMinutes', labelKey: 'goals.workoutTarget', step: '1' },
];

const NUMERIC_KEYS: readonly NumericGoalKey[] = [
  'age', 'heightCm', 'bodyFatTargetPct', 'weightTargetKg', 'dailyWorkoutMinutes',
];

function toDraft(goals: GoalSettings): GoalsDraft {
  return {
    age: String(goals.age),
    heightCm: String(goals.heightCm),
    healthNotes: goals.healthNotes,
    bodyFatTargetPct: String(goals.bodyFatTargetPct),
    weightTargetKg: String(goals.weightTargetKg),
    dailyWorkoutMinutes: String(goals.dailyWorkoutMinutes),
  };
}

function GoalNumberField({
  t,
  labelKey,
  value,
  step,
  onChange,
}: {
  t: Translate;
  labelKey: MessageKey;
  value: string;
  step: string;
  onChange: (value: string) => void;
}) {
  const label = t(labelKey);
  return (
    <label className="bruce-field">
      <span className="bruce-field-label">{label}</span>
      <input
        className="bruce-input"
        type="number"
        min={0}
        step={step}
        inputMode="decimal"
        value={value}
        aria-label={label}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

export interface GoalsTabProps {
  t: Translate;
  goals: GoalSettings;
  focus: FocusAreaId;
  onFocusChange: (focus: FocusAreaId) => void;
  onSave: (goals: GoalSettings) => Promise<void> | void;
}

export function GoalsTab({ t, goals, focus, onFocusChange, onSave }: GoalsTabProps) {
  const [draft, setDraft] = useState<GoalsDraft>(() => toDraft(goals));
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  const setField = (key: keyof GoalsDraft, value: string) => {
    setDraft((previous) => ({ ...previous, [key]: value }));
    setSaved(false);
    if (error) setError('');
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const numbers = {
      age: Number(draft.age),
      heightCm: Number(draft.heightCm),
      bodyFatTargetPct: Number(draft.bodyFatTargetPct),
      weightTargetKg: Number(draft.weightTargetKg),
      dailyWorkoutMinutes: Number(draft.dailyWorkoutMinutes),
    };
    const valid = NUMERIC_KEYS.every((key) =>
      draft[key].trim() !== '' && Number.isFinite(numbers[key]) && numbers[key] >= 0,
    );
    if (!valid) {
      setError(t('goals.error.number'));
      setSaved(false);
      return;
    }
    setSaving(true);
    try {
      await onSave({ ...numbers, healthNotes: draft.healthNotes.trim() });
      setError('');
      setSaved(true);
    } catch (reason) {
      setSaved(false);
      setError(reason instanceof Error ? reason.message : t('goals.error.save'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div className="bruce-toolbar">
        <div>
          <h2 className="bruce-h2">{t('tab.goals')}</h2>
          <p className="bruce-sub">{t('goals.subtitle')}</p>
        </div>
      </div>

      <form className="bruce-goals-form" onSubmit={submit} noValidate>
        <section className="bruce-goal-card">
          <h3 className="bruce-goal-title">{t('goals.basics')}</h3>
          <div className="bruce-goal-grid">
            {BASIC_FIELDS.map((field) => (
              <GoalNumberField
                key={field.key}
                t={t}
                labelKey={field.labelKey}
                step={field.step}
                value={draft[field.key]}
                onChange={(value) => setField(field.key, value)}
              />
            ))}
          </div>
          <label className="bruce-field">
            <span className="bruce-field-label">{t('goals.health')}</span>
            <textarea
              className="bruce-textarea bruce-textarea-goal"
              rows={2}
              value={draft.healthNotes}
              onChange={(event) => setField('healthNotes', event.target.value)}
              placeholder={t('goals.healthPlaceholder')}
            />
          </label>
        </section>

        <section className="bruce-goal-card">
          <h3 className="bruce-goal-title">{t('goals.targets')}</h3>
          <div className="bruce-goal-grid bruce-goal-grid-targets">
            {TARGET_FIELDS.map((field) => (
              <GoalNumberField
                key={field.key}
                t={t}
                labelKey={field.labelKey}
                step={field.step}
                value={draft[field.key]}
                onChange={(value) => setField(field.key, value)}
              />
            ))}
          </div>
          <p className="bruce-sub">{t('goals.note')}</p>
        </section>

        <section className="bruce-goal-card">
          <h3 className="bruce-goal-title">{t('goals.focusTitle')}</h3>
          <div className="bruce-goal-focus">
            <FocusSelect t={t} value={focus} onChange={onFocusChange} />
            <p className="bruce-sub">{t('focus.hint')}</p>
          </div>
        </section>

        <div className="bruce-goal-actions">
          {error ? (
            <p className="bruce-dialog-error" role="alert">
              {error}
            </p>
          ) : null}
          {saved ? (
            <p className="bruce-goal-saved" role="status">
              {t('goals.saved')}
            </p>
          ) : null}
          <button type="submit" className="bruce-btn bruce-btn-primary" disabled={saving}>
            {saving ? t('goals.saving') : t('goals.save')}
          </button>
        </div>
      </form>
    </>
  );
}
