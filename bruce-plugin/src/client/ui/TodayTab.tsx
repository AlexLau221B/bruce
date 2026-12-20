import { useState, type CSSProperties } from 'react';
import { energyOfMeal } from '../domain/nutrition';
import { filterByDays } from '../domain/selectors';
import { fmt1, fmtInt, round1 } from '../domain/format';
import type {
  BodyPoint,
  DietRecord,
  MealId,
  MealPlan,
  TodayPlan,
  WorkoutPlan,
  WorkoutRecord,
} from '../domain/types';
import type { MessageKey, Translate } from '../i18n';
import { Icon, type IconName } from './Icon';

const MEAL_META: Record<MealId, { labelKey: MessageKey; icon: IconName; color: string }> = {
  breakfast: { labelKey: 'meal.breakfast', icon: 'cup', color: 'var(--br-amber)' },
  lunch: { labelKey: 'meal.lunch', icon: 'sun', color: 'var(--br-green)' },
  dinner: { labelKey: 'meal.dinner', icon: 'moon', color: 'var(--br-violet)' },
};

function MealCard({ meal, t }: { meal: MealPlan; t: Translate }) {
  const meta = MEAL_META[meal.id];
  const mealKcal = energyOfMeal(meal);
  return (
    <article className="bruce-meal-card" style={{ '--meal-color': meta.color } as CSSProperties}>
      <div className="bruce-meal-head">
        <span className="bruce-meal-icon">
          <Icon name={meta.icon} size={18} />
        </span>
        <div>
          <div className="bruce-meal-name">{t(meta.labelKey)}</div>
          <div className="bruce-meal-time">{meal.time}</div>
        </div>
        <div className="bruce-meal-kcal">
          <span className="bruce-kcal-num">{fmtInt(mealKcal)}</span>
          <span className="bruce-kcal-unit"> kcal</span>
        </div>
      </div>
      <ul className="bruce-meal-items">
        {meal.items.map((item, index) => (
          <li className="bruce-meal-item" key={index}>
            {item}
          </li>
        ))}
      </ul>
      <div className="bruce-meal-macros">
        <span>
          {t('macro.short.protein')} <strong>{meal.macros.protein}g</strong>
        </span>
        <span>
          {t('macro.short.carbs')} <strong>{meal.macros.carbs}g</strong>
        </span>
        <span>
          {t('macro.short.fat')} <strong>{meal.macros.fat}g</strong>
        </span>
      </div>
    </article>
  );
}

function WorkoutPlanCard({ plan, t }: { plan: WorkoutPlan; t: Translate }) {
  return (
    <section className="bruce-workout-card">
      <div className="bruce-workout-head">
        <div>
          <div className="bruce-eyebrow">{t('workout.focus')}</div>
          <div className="bruce-workout-focus">{plan.focus}</div>
        </div>
        <div className="bruce-workout-facts">
          <span className="bruce-chip">{t('workout.minutes', { n: plan.durationMin })}</span>
          <span className="bruce-chip">{plan.intensity}</span>
        </div>
      </div>
      <div className="bruce-workout-body">
        <div className="bruce-ex-list">
          <div className="bruce-ex-head">
            <span>{t('workout.exercise')}</span>
            <span>{t('workout.target')}</span>
            <span>{t('workout.dose')}</span>
          </div>
          {plan.exercises.map((exercise, index) => (
            <div className="bruce-ex-row" key={index}>
              <div className="bruce-ex-name">
                <span className="bruce-ex-index">{index + 1}</span>
                <span>{exercise.name}</span>
              </div>
              <span className="bruce-ex-target">{exercise.target}</span>
              <span className="bruce-ex-dose">{exercise.dose}</span>
            </div>
          ))}
        </div>
        <aside className="bruce-notes">
          <div className="bruce-notes-title">
            <Icon name="info" size={15} />
            {t('workout.notes')}
          </div>
          <ul>
            {plan.notes.map((note, index) => (
              <li key={index}>{note}</li>
            ))}
          </ul>
        </aside>
      </div>
    </section>
  );
}

interface RationaleStat {
  id: string;
  labelKey: MessageKey;
  value: string;
  note: string;
}

function direction(diff: number): string {
  return diff > 0 ? '↑' : diff < 0 ? '↓' : '→';
}

/** Derive compact 7-day context stats from the live snapshot (never from sample copy). */
function buildRationaleStats(
  t: Translate,
  today: Date,
  bodySeries: readonly BodyPoint[],
  dietHistory: readonly DietRecord[],
  workoutHistory: readonly WorkoutRecord[],
): RationaleStat[] {
  const stats: RationaleStat[] = [];
  const latest = bodySeries[bodySeries.length - 1];
  const previous = bodySeries[bodySeries.length - 2];
  if (latest !== undefined) {
    const value = previous === undefined
      ? `${fmt1(latest.weight)} kg`
      : `${fmt1(previous.weight)} → ${fmt1(latest.weight)} kg`;
    const note = previous === undefined
      ? t('rationale.stat.noPrev')
      : `${t('rationale.stat.vsPrev')} ${direction(round1(latest.weight - previous.weight))} ${fmt1(Math.abs(round1(latest.weight - previous.weight)))} kg`;
    stats.push({ id: 'weight', labelKey: 'rationale.stat.weight', value, note });

    const fatValue = previous === undefined
      ? `${fmt1(latest.bodyFat)}%`
      : `${fmt1(previous.bodyFat)} → ${fmt1(latest.bodyFat)}%`;
    const fatDiff = previous === undefined ? 0 : round1(latest.bodyFat - previous.bodyFat);
    const fatNote = previous === undefined
      ? t('rationale.stat.noPrev')
      : `${t('rationale.stat.vsPrev')} ${direction(fatDiff)} ${fmt1(Math.abs(fatDiff))} ${t('rationale.stat.points')}`;
    stats.push({ id: 'bodyFat', labelKey: 'rationale.stat.bodyFat', value: fatValue, note: fatNote });
  }

  const recentDiet = filterByDays(dietHistory, today, 7);
  if (recentDiet.length > 0) {
    const energy = Math.round(recentDiet.reduce((sum, row) => sum + row.energy, 0) / recentDiet.length);
    const protein = Math.round(recentDiet.reduce((sum, row) => sum + row.protein, 0) / recentDiet.length);
    stats.push({
      id: 'intake',
      labelKey: 'rationale.stat.intake',
      value: `${fmtInt(energy)} kcal`,
      note: t('rationale.stat.intakeNote', { n: protein }),
    });
  }

  const recentWorkout = filterByDays(workoutHistory, today, 7);
  if (recentWorkout.length > 0) {
    const total = recentWorkout.reduce((sum, row) => sum + row.kcal, 0);
    stats.push({
      id: 'training',
      labelKey: 'rationale.stat.training',
      value: t('rationale.stat.trainingValue', { n: recentWorkout.length }),
      note: t('rationale.stat.trainingNote', { n: fmtInt(total) }),
    });
  }
  return stats;
}

function RationaleCard({ t, rationale, stats }: { t: Translate; rationale: string; stats: readonly RationaleStat[] }) {
  return (
    <section className="bruce-rationale" aria-labelledby="bruce-rationale-title">
      <div className="bruce-rationale-head">
        <div className="bruce-rationale-heading">
          <span className="bruce-rationale-icon">
            <Icon name="sparkle" size={17} />
          </span>
          <div>
            <div className="bruce-eyebrow">{t('rationale.eyebrow')}</div>
            <h2 className="bruce-h2" id="bruce-rationale-title">
              {t('rationale.title')}
            </h2>
          </div>
        </div>
        <span className="bruce-chip">{t('rationale.range')}</span>
      </div>
      <p className="bruce-rationale-lead">{rationale}</p>
      {stats.length > 0 ? (
        <ul className="bruce-rationale-stats">
          {stats.map((stat) => (
            <li className="bruce-rationale-stat" key={stat.id}>
              <span className="bruce-rationale-stat-label">{t(stat.labelKey)}</span>
              <span className="bruce-rationale-stat-value">{stat.value}</span>
              <span className="bruce-rationale-stat-note">{stat.note}</span>
            </li>
          ))}
        </ul>
      ) : null}
      <p className="bruce-rationale-foot">
        <Icon name="sparkle" size={13} />
        {t('focus.hint')}
      </p>
    </section>
  );
}

export interface TodayTabProps {
  t: Translate;
  plan: TodayPlan | null;
  rationale: string;
  today: Date;
  bodySeries: readonly BodyPoint[];
  dietHistory: readonly DietRecord[];
  workoutHistory: readonly WorkoutRecord[];
  onUpdatePlan: () => Promise<void>;
}

export function TodayTab({
  t,
  plan,
  rationale,
  today,
  bodySeries,
  dietHistory,
  workoutHistory,
  onUpdatePlan,
}: TodayTabProps) {
  const [updating, setUpdating] = useState(false);
  const [updateError, setUpdateError] = useState('');

  const handleUpdate = async () => {
    if (updating) return;
    setUpdating(true);
    setUpdateError('');
    try {
      await onUpdatePlan();
    } catch (error) {
      setUpdateError(error instanceof Error ? error.message : String(error));
    } finally {
      setUpdating(false);
    }
  };

  const stats = plan === null
    ? []
    : buildRationaleStats(t, today, bodySeries, dietHistory, workoutHistory);
  const dietKcal = plan === null
    ? 0
    : plan.meals.reduce((sum, meal) => sum + energyOfMeal(meal), 0);

  return (
    <>
      <div className="bruce-toolbar">
        <div>
          <h2 className="bruce-h2">{t('today.title')}</h2>
          <p className="bruce-sub">{t('today.subtitle')}</p>
        </div>
        <button
          type="button"
          className="bruce-plan-update"
          onClick={() => { void handleUpdate(); }}
          disabled={updating}
          aria-busy={updating}
        >
          <Icon name="refresh" size={15} />
          {updating ? t('today.updating') : t('today.updatePlan')}
        </button>
      </div>
      {updateError ? (
        <p className="bruce-update-note" role="alert">
          {t('today.updateFailed')} {updateError}
        </p>
      ) : null}
      {plan === null ? (
        <RationaleCard t={t} rationale={t('today.noPlan')} stats={[]} />
      ) : (
        <>
          <RationaleCard t={t} rationale={rationale} stats={stats} />
          <div className="bruce-section-head">
            <h2 className="bruce-h2">{t('section.diet')}</h2>
            <span className="bruce-meta">{t('diet.summary', { kcal: fmtInt(dietKcal) })}</span>
          </div>
          <div className="bruce-meals">
            {plan.meals.map((meal) => (
              <MealCard key={meal.id} meal={meal} t={t} />
            ))}
          </div>
          <div className="bruce-section-head">
            <h2 className="bruce-h2">{t('section.workout')}</h2>
            <span className="bruce-meta">
              {t('workout.summary', { n: plan.workout.exercises.length, m: plan.workout.durationMin })}
            </span>
          </div>
          <WorkoutPlanCard plan={plan.workout} t={t} />
        </>
      )}
    </>
  );
}
