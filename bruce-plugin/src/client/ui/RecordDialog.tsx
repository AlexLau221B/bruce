import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { fullDate } from '../domain/date';
import type {
  DietRecord,
  DietRecordPatch,
  WorkoutRecord,
  WorkoutRecordPatch,
} from '../domain/types';
import type { Translate } from '../i18n';
import { Icon } from './Icon';

export type RecordEditTarget =
  | { kind: 'diet'; record: DietRecord }
  | { kind: 'workout'; record: WorkoutRecord };

type RecordDialogProps =
  | {
      t: Translate;
      kind: 'diet';
      record: DietRecord;
      onCancel: () => void;
      onSave: (patch: DietRecordPatch) => void;
    }
  | {
      t: Translate;
      kind: 'workout';
      record: WorkoutRecord;
      onCancel: () => void;
      onSave: (patch: WorkoutRecordPatch) => void;
    };

function DialogFrame({
  t,
  title,
  date,
  error,
  onCancel,
  onSubmit,
  children,
}: {
  t: Translate;
  title: string;
  date: Date;
  error: string;
  onCancel: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  children: ReactNode;
}) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    const node = dialogRef.current;
    if (!node) return undefined;
    if (typeof node.showModal === 'function') {
      if (!node.open) node.showModal();
    } else {
      node.setAttribute('open', '');
    }
    const first = node.querySelector<HTMLElement>('textarea, input');
    first?.focus();
    return () => {
      if (node.open && typeof node.close === 'function') node.close();
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className="bruce-dialog"
      aria-labelledby="bruce-dialog-title"
      onCancel={(event) => {
        event.preventDefault();
        onCancel();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onCancel();
      }}
    >
      <form className="bruce-dialog-form" onSubmit={onSubmit}>
        <div className="bruce-dialog-head">
          <div>
            <h2 className="bruce-dialog-title" id="bruce-dialog-title">
              {title}
            </h2>
            <div className="bruce-dialog-date">{fullDate(date)}</div>
          </div>
          <button type="button" className="bruce-dialog-close" aria-label={t('dialog.close')} onClick={onCancel}>
            <Icon name="x" size={16} />
          </button>
        </div>
        {children}
        {error ? (
          <p className="bruce-dialog-error" role="alert">
            {error}
          </p>
        ) : null}
        <div className="bruce-dialog-actions">
          <button type="button" className="bruce-btn" onClick={onCancel}>
            {t('dialog.cancel')}
          </button>
          <button type="submit" className="bruce-btn bruce-btn-primary">
            {t('dialog.save')}
          </button>
        </div>
      </form>
    </dialog>
  );
}

function NumberField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="bruce-field">
      <span className="bruce-field-label">{label}</span>
      <input
        className="bruce-input"
        type="number"
        min={0}
        step="0.1"
        inputMode="decimal"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

function splitLines(value: string): string[] {
  return value.split(/\r?\n/).map((line) => line.trim()).filter((line) => line.length > 0);
}

interface DietDraft {
  breakfast: string;
  lunch: string;
  dinner: string;
  protein: string;
  carbs: string;
  fat: string;
  energy: string;
}

function DietDialog({
  t,
  record,
  onCancel,
  onSave,
}: {
  t: Translate;
  record: DietRecord;
  onCancel: () => void;
  onSave: (patch: DietRecordPatch) => void;
}) {
  const [error, setError] = useState('');
  const [draft, setDraft] = useState<DietDraft>(() => ({
    breakfast: record.breakfast.join('\n'),
    lunch: record.lunch.join('\n'),
    dinner: record.dinner.join('\n'),
    protein: String(record.protein),
    carbs: String(record.carbs),
    fat: String(record.fat),
    energy: String(record.energy),
  }));

  const setField = (field: keyof DietDraft, value: string) => {
    setDraft((previous) => ({ ...previous, [field]: value }));
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if ([draft.breakfast, draft.lunch, draft.dinner].every((value) => !value.trim())) {
      setError(t('dialog.error.meals'));
      return;
    }
    if ([draft.protein, draft.carbs, draft.fat, draft.energy].some((value) => value.trim() === '')) {
      setError(t('dialog.error.number'));
      return;
    }
    const protein = Number(draft.protein);
    const carbs = Number(draft.carbs);
    const fat = Number(draft.fat);
    const energy = Number(draft.energy);
    if (![protein, carbs, fat, energy].every((value) => Number.isFinite(value) && value >= 0)) {
      setError(t('dialog.error.number'));
      return;
    }
    onSave({
      breakfast: splitLines(draft.breakfast),
      lunch: splitLines(draft.lunch),
      dinner: splitLines(draft.dinner),
      protein: Math.round(protein * 10) / 10,
      carbs: Math.round(carbs * 10) / 10,
      fat: Math.round(fat * 10) / 10,
      energy: Math.round(energy * 10) / 10,
    });
  };

  return (
    <DialogFrame
      t={t}
      title={t('dialog.diet.title')}
      date={record.date}
      error={error}
      onCancel={onCancel}
      onSubmit={submit}
    >
      {(['breakfast', 'lunch', 'dinner'] as const).map((meal) => (
        <label className="bruce-field" key={meal}>
          <span className="bruce-field-label">{t(`meal.${meal}`)}</span>
          <textarea
            className="bruce-textarea bruce-textarea-meal"
            rows={2}
            value={draft[meal]}
            onChange={(event) => setField(meal, event.target.value)}
            placeholder={t('dialog.meal.placeholder')}
          />
        </label>
      ))}
      <div className="bruce-field-row">
        <NumberField label={t('dialog.protein')} value={draft.protein} onChange={(value) => setField('protein', value)} />
        <NumberField label={t('dialog.carbs')} value={draft.carbs} onChange={(value) => setField('carbs', value)} />
        <NumberField label={t('dialog.fat')} value={draft.fat} onChange={(value) => setField('fat', value)} />
        <NumberField label={t('dialog.energy')} value={draft.energy} onChange={(value) => setField('energy', value)} />
      </div>
      <p className="bruce-dialog-hint">{t('dialog.diet.hint')}</p>
    </DialogFrame>
  );
}

function WorkoutDialog({
  t,
  record,
  onCancel,
  onSave,
}: {
  t: Translate;
  record: WorkoutRecord;
  onCancel: () => void;
  onSave: (patch: WorkoutRecordPatch) => void;
}) {
  const [error, setError] = useState('');
  const [items, setItems] = useState(record.exercises.join('\n'));
  const [kcal, setKcal] = useState(String(record.kcal));

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!items.trim()) {
      setError(t('dialog.error.text'));
      return;
    }
    if (kcal.trim() === '') {
      setError(t('dialog.error.number'));
      return;
    }
    const value = Number(kcal);
    if (!Number.isFinite(value) || value < 0) {
      setError(t('dialog.error.number'));
      return;
    }
    onSave({ exercises: splitLines(items), kcal: Math.round(value * 10) / 10 });
  };

  return (
    <DialogFrame
      t={t}
      title={t('dialog.workout.title')}
      date={record.date}
      error={error}
      onCancel={onCancel}
      onSubmit={submit}
    >
      <label className="bruce-field">
        <span className="bruce-field-label">{t('dialog.workout.label')}</span>
        <textarea
          className="bruce-textarea"
          rows={3}
          value={items}
          onChange={(event) => setItems(event.target.value)}
          placeholder={t('dialog.workout.placeholder')}
        />
      </label>
      <NumberField label={t('dialog.burn')} value={kcal} onChange={setKcal} />
      <p className="bruce-dialog-hint">{t('dialog.workout.hint')}</p>
    </DialogFrame>
  );
}

export function RecordDialog(props: RecordDialogProps) {
  if (props.kind === 'diet') {
    return <DietDialog t={props.t} record={props.record} onCancel={props.onCancel} onSave={props.onSave} />;
  }
  return <WorkoutDialog t={props.t} record={props.record} onCancel={props.onCancel} onSave={props.onSave} />;
}
