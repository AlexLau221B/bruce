/**
 * Deterministic fixtures for tests: 365 days of diet/workout history and 52
 * weekly body points. The live app reads its snapshot from the Host instead.
 */

import { addDays, mondayOf } from '../src/client/domain/date';
import { round1 } from '../src/client/domain/format';
import { energyOfMacros } from '../src/client/domain/nutrition';
import type {
  BodyPoint,
  BruceState,
  DietRecord,
  Macros,
  MealPlan,
  TodayPlan,
  WorkoutPlan,
  WorkoutRecord,
} from '../src/client/domain/types';

interface MealOption {
  text: string;
  macros: Macros;
}

const macros = (protein: number, carbs: number, fat: number): Macros => ({ protein, carbs, fat });

const SAMPLE_MEALS: MealPlan[] = [
  {
    id: 'breakfast',
    time: '07:30',
    items: ['燕麦牛奶碗（燕麦 50g、牛奶 250ml）', '水煮蛋 ×2', '蓝莓 一小把'],
    macros: macros(29, 64, 17),
  },
  {
    id: 'lunch',
    time: '12:10',
    items: ['鸡胸肉糙米饭（鸡胸 150g、糙米 100g）', '清炒西兰花', '番茄蛋汤'],
    macros: macros(52, 81, 18),
  },
  {
    id: 'dinner',
    time: '18:30',
    items: ['清蒸鲈鱼（鲈鱼 180g）', '杂粮饭 100g', '蒜蓉菠菜'],
    macros: macros(44, 58, 17),
  },
];

const SAMPLE_WORKOUT: WorkoutPlan = {
  focus: '下肢 + 核心',
  durationMin: 50,
  intensity: '中等强度',
  exercises: [
    { name: '高脚杯深蹲', target: '股四头肌 · 臀大肌', dose: '4 组 × 10 次' },
    { name: '罗马尼亚硬拉', target: '臀部 · 腘绳肌', dose: '4 组 × 8 次' },
    { name: '保加利亚分腿蹲', target: '臀部 · 股四头肌', dose: '3 组 × 12 次 / 侧' },
    { name: '平板支撑', target: '核心 · 腹横肌', dose: '3 组 × 45 秒' },
    { name: '死虫式', target: '腹直肌 · 腹横肌', dose: '3 组 × 12 次 / 侧' },
  ],
  notes: [
    '训练前先做 8–10 分钟动态热身，活动髋、膝和踝。',
    '深蹲和硬拉时保持脊柱中立，膝盖与脚尖方向一致。',
    '组间休息 60–90 秒；动作质量优先，不要急着加重量。',
    '训练后拉伸 5 分钟，并补水约 500 ml。',
  ],
};

const BREAKFAST_OPTIONS: readonly MealOption[] = [
  { text: '燕麦牛奶碗、水煮蛋、蓝莓', macros: macros(28, 62, 18) },
  { text: '全麦吐司、煎蛋、牛油果', macros: macros(30, 46, 26) },
  { text: '小米粥、鸡蛋饼、凉拌菠菜', macros: macros(24, 64, 15) },
  { text: '希腊酸奶、香蕉、核桃', macros: macros(28, 54, 20) },
  { text: '无糖豆浆、菜包、水煮蛋', macros: macros(26, 46, 16) },
  { text: '蒸红薯、水煮蛋、无糖豆浆', macros: macros(22, 58, 14) },
];

const LUNCH_OPTIONS: readonly MealOption[] = [
  { text: '鸡胸肉糙米饭、清炒西兰花、番茄蛋汤', macros: macros(52, 80, 18) },
  { text: '牛肉荞麦面、凉拌黄瓜', macros: macros(44, 88, 18) },
  { text: '三文鱼藜麦碗、烤时蔬', macros: macros(46, 68, 26) },
  { text: '虾仁炒饭、紫菜蛋花汤', macros: macros(42, 84, 22) },
  { text: '卤鸡腿饭、烫青菜', macros: macros(50, 80, 24) },
  { text: '金枪鱼全麦三明治、蔬菜沙拉', macros: macros(39, 62, 20) },
];

const DINNER_OPTIONS: readonly MealOption[] = [
  { text: '清蒸鲈鱼、杂粮饭、蒜蓉油麦菜', macros: macros(46, 60, 18) },
  { text: '番茄牛肉汤、玉米、蒸南瓜', macros: macros(40, 54, 16) },
  { text: '豆腐蔬菜煲、糙米饭', macros: macros(34, 50, 16) },
  { text: '香煎鸡胸、烤红薯、芦笋', macros: macros(48, 42, 20) },
  { text: '鸡蛋蔬菜炒饭、味噌汤', macros: macros(32, 62, 18) },
  { text: '三文鱼、烤西兰花、藜麦', macros: macros(44, 34, 22) },
];

const WORKOUT_ROTATION: readonly { items: string; kcal: number }[] = [
  { items: '力量训练 · 下肢 + 核心（深蹲、硬拉、分腿蹲等）', kcal: 300 },
  { items: '休息日 · 拉伸 20 分钟', kcal: 70 },
  { items: '慢跑 5 公里', kcal: 340 },
  { items: '力量训练 · 上肢（卧推、划船、肩推）', kcal: 260 },
  { items: '室内骑行 40 分钟', kcal: 320 },
  { items: 'HIIT 间歇训练 25 分钟', kcal: 330 },
  { items: '快走 45 分钟', kcal: 180 },
];

const SAMPLE_TODAY_PLAN: TodayPlan = {
  meals: SAMPLE_MEALS,
  workout: SAMPLE_WORKOUT,
};

const SAMPLE_RATIONALE =
  '过去一周体重和体脂率都在稳步下降，去脂体重基本持平；训练频率稳定，但力量训练只有 2 次。所以今天继续温和的热量缺口，把蛋白质提到 125 g，并用 50 分钟下肢 + 核心力量把训练结构补齐。';

function makeRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeBodySeries(today: Date): BodyPoint[] {
  const weeks = 52;
  const start = addDays(mondayOf(today), -(weeks - 1) * 7);
  const out: BodyPoint[] = [];
  for (let i = 0; i < weeks; i++) {
    const t = i / (weeks - 1);
    const taper = 1 - t;
    let weight = 72.4 + (80.8 - 72.4) * Math.pow(1 - t, 0.72) + Math.sin(i * 1.7) * 0.16 * taper;
    let bodyFat = 17.1 + (26.0 - 17.1) * Math.pow(1 - t, 0.85) + Math.sin(i * 1.9 + 0.6) * 0.26 * taper;
    if (i === weeks - 1) {
      weight = 72.4;
      bodyFat = 17.1;
    }
    weight = round1(weight);
    bodyFat = round1(bodyFat);
    out.push({
      date: addDays(start, i * 7),
      weight,
      bodyFat,
      leanMass: round1(weight * (1 - bodyFat / 100)),
    });
  }
  return out;
}

function makeDietHistory(today: Date): DietRecord[] {
  const rows: DietRecord[] = [];
  const rng = makeRng(20261220);
  for (let back = 0; back < 365; back++) {
    const date = addDays(today, -back);
    if (back === 0) {
      const protein = SAMPLE_MEALS.reduce((sum, meal) => sum + meal.macros.protein, 0);
      const carbs = SAMPLE_MEALS.reduce((sum, meal) => sum + meal.macros.carbs, 0);
      const fat = SAMPLE_MEALS.reduce((sum, meal) => sum + meal.macros.fat, 0);
      rows.push({
        date,
        breakfast: [...SAMPLE_MEALS[0].items],
        lunch: [...SAMPLE_MEALS[1].items],
        dinner: [...SAMPLE_MEALS[2].items],
        protein,
        carbs,
        fat,
        energy: energyOfMacros({ protein, carbs, fat }),
      });
    } else {
      const b = BREAKFAST_OPTIONS[Math.floor(rng() * BREAKFAST_OPTIONS.length)];
      const l = LUNCH_OPTIONS[Math.floor(rng() * LUNCH_OPTIONS.length)];
      const d = DINNER_OPTIONS[Math.floor(rng() * DINNER_OPTIONS.length)];
      const protein = b.macros.protein + l.macros.protein + d.macros.protein;
      const carbs = b.macros.carbs + l.macros.carbs + d.macros.carbs;
      const fat = b.macros.fat + l.macros.fat + d.macros.fat;
      rows.push({
        date,
        breakfast: b.text.split('、'),
        lunch: l.text.split('、'),
        dinner: d.text.split('、'),
        protein,
        carbs,
        fat,
        energy: energyOfMacros({ protein, carbs, fat }),
      });
    }
  }
  return rows;
}

function makeWorkoutHistory(today: Date): WorkoutRecord[] {
  const rows: WorkoutRecord[] = [];
  const rng = makeRng(16122026);
  for (let back = 0; back < 365; back++) {
    const template = WORKOUT_ROTATION[back % 7];
    const kcal = back === 0
      ? template.kcal
      : Math.round((template.kcal * (0.92 + rng() * 0.16)) / 5) * 5;
    rows.push({ date: addDays(today, -back), exercises: [template.items], kcal });
  }
  return rows;
}

export function createSampleState(today: Date): BruceState {
  return {
    focus: 'legs',
    goals: {
      age: 30,
      heightCm: 175,
      healthNotes: '无长期用药',
      bodyFatTargetPct: 15,
      weightTargetKg: 70,
      dailyWorkoutMinutes: 45,
    },
    today: SAMPLE_TODAY_PLAN,
    rationale: SAMPLE_RATIONALE,
    bodySeries: makeBodySeries(today),
    dietHistory: makeDietHistory(today),
    workoutHistory: makeWorkoutHistory(today),
  };
}
