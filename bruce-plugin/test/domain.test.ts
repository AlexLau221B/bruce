import assert from 'node:assert/strict';
import test from 'node:test';
import { niceScale } from '../src/client/domain/chart';
import { addDays, dateKey, mondayOf } from '../src/client/domain/date';
import { fmt1, fmtInt, fmtNum, round1 } from '../src/client/domain/format';
import { energyOfMacros } from '../src/client/domain/nutrition';
import { filterByDays, summarizeDiet, summarizeWorkout } from '../src/client/domain/selectors';
import { createSampleState } from './sampleData';

const TODAY = new Date(2026, 11, 20);

test('date helpers use the local calendar', () => {
  assert.equal(dateKey(new Date(2026, 0, 2)), '2026-01-02');
  assert.equal(dateKey(addDays(new Date(2026, 11, 31), 1)), '2027-01-01');
  assert.equal(dateKey(mondayOf(TODAY)), '2026-12-14');
});

test('number and macro helpers keep the existing display rules', () => {
  assert.equal(round1(72.36), 72.4);
  assert.equal(fmt1(72.36), '72.4');
  assert.equal(fmtInt(1000), '1,000');
  assert.equal(fmtNum(12.5), '12.5');
  assert.equal(fmtNum(12), '12');
  assert.equal(energyOfMacros({ protein: 29, carbs: 64, fat: 17 }), 525);
});

test('the sample snapshot has stable values and history lengths', () => {
  const state = createSampleState(TODAY);
  assert.equal(state.focus, 'legs');
  assert.equal(state.goals.age, 30);
  assert.equal(state.goals.heightCm, 175);
  assert.equal(state.goals.dailyWorkoutMinutes, 45);
  assert.equal(state.bodySeries.length, 52);
  assert.equal(state.bodySeries[51].weight, 72.4);
  assert.equal(state.bodySeries[51].bodyFat, 17.1);
  assert.equal(state.dietHistory.length, 365);
  assert.equal(state.workoutHistory.length, 365);
  assert.ok(state.dietHistory[0].breakfast.join('、').includes('燕麦'));
  assert.ok(state.dietHistory[0].lunch.join('、').includes('鸡胸'));
  assert.ok(state.dietHistory[0].dinner.join('、').includes('鲈鱼'));
  assert.equal(state.workoutHistory[0].kcal, 300);
  assert.ok(state.rationale.length > 0);
});

test('history range filtering and summaries compute from the rows', () => {
  const state = createSampleState(TODAY);
  assert.equal(filterByDays(state.dietHistory, TODAY, 15).length, 15);
  assert.equal(filterByDays(state.dietHistory, TODAY, 30).length, 30);
  assert.equal(filterByDays(state.dietHistory, TODAY, 90).length, 90);
  assert.equal(filterByDays(state.dietHistory, TODAY, 180).length, 180);
  assert.equal(filterByDays(state.dietHistory, TODAY, 365).length, 365);
  const diet = summarizeDiet(filterByDays(state.dietHistory, TODAY, 15));
  assert.equal(diet.count, 15);
  assert.ok(diet.avgEnergy > 0 && diet.avgProtein > 0 && diet.avgCarbs > 0 && diet.avgFat > 0);
  const workout = summarizeWorkout(filterByDays(state.workoutHistory, TODAY, 15));
  assert.equal(workout.count, 15);
  assert.ok(workout.totalKcal > workout.avgKcal);
});

test('nice scale covers the series with readable ticks', () => {
  const scale = niceScale(72.4, 75.2);
  assert.ok(scale.lo <= 72.4);
  assert.ok(scale.hi >= 75.2);
  assert.ok(scale.ticks.length >= 2);
  assert.deepEqual(scale.ticks, [...scale.ticks].sort((a, b) => a - b));
});
