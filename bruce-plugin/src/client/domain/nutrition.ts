import type { Macros, MealPlan } from './types';

/** The UI's calorie estimate from the three macronutrients (4/4/9 kcal per gram). */
export function energyOfMacros(macros: Macros): number {
  return macros.protein * 4 + macros.carbs * 4 + macros.fat * 9;
}

export function energyOfMeal(meal: MealPlan): number {
  return energyOfMacros(meal.macros);
}
