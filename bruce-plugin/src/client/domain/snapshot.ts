import type { WireSnapshot } from '../../shared/wire';
import { parseLocalDate } from './date';
import type { BruceState } from './types';

/** Convert the Host's JSON-safe snapshot back into the Date-based UI view model. */
export function hydrateSnapshot(wire: WireSnapshot): BruceState {
  return {
    focus: wire.focus,
    goals: { ...wire.goals },
    today: wire.today === null ? null : {
      meals: wire.today.meals.map((meal) => ({
        ...meal,
        items: [...meal.items],
        macros: { ...meal.macros },
      })),
      workout: {
        ...wire.today.workout,
        exercises: wire.today.workout.exercises.map((exercise) => ({ ...exercise })),
        notes: [...wire.today.workout.notes],
      },
    },
    rationale: wire.rationale,
    bodySeries: wire.bodySeries.map((row) => ({
      date: parseLocalDate(row.date),
      weight: row.weight,
      bodyFat: row.bodyFat,
      leanMass: row.leanMass,
    })),
    dietHistory: wire.dietHistory.map((row) => ({
      date: parseLocalDate(row.date),
      breakfast: [...row.breakfast],
      lunch: [...row.lunch],
      dinner: [...row.dinner],
      protein: row.protein,
      carbs: row.carbs,
      fat: row.fat,
      energy: row.energy,
    })),
    workoutHistory: wire.workoutHistory.map((row) => ({
      date: parseLocalDate(row.date),
      exercises: [...row.exercises],
      kcal: row.kcal,
    })),
  };
}
