import type { ChatTurn } from '../shared/wire';
import {
  addDaysKey,
  BODY_COLUMNS,
  DIET_COLUMNS,
  FOCUS_LABELS,
  recentDietRows,
  recentWorkoutRows,
  WORKOUT_COLUMNS,
  type StoredData,
} from './data';

const PLAN_OUTPUT_RULES = `输出必须是一个 JSON 对象，不要 Markdown、代码围栏或任何额外文字，结构如下：
{
  "rationale": "1–2 句简体中文，简短说明今天为什么这样安排，不能超过 120 个汉字。",
  "meals": [
    {"id":"breakfast","time":"07:30","items":["具体食物"],"macros":{"protein":0,"carbs":0,"fat":0}},
    {"id":"lunch","time":"12:10","items":["具体食物"],"macros":{"protein":0,"carbs":0,"fat":0}},
    {"id":"dinner","time":"18:30","items":["具体食物"],"macros":{"protein":0,"carbs":0,"fat":0}}
  ],
  "workout": {
    "focus":"中文训练重点",
    "durationMin":50,
    "intensity":"中等强度",
    "exercises":[{"name":"动作名","target":"目标肌群","dose":"4 组 × 10 次"}],
    "notes":["注意事项"]
  }
}
约束：
- meals 必须正好 3 项，id 依次为 breakfast、lunch、dinner；每项 1–4 个食物，macros 为蛋白质/碳水/脂肪克数（数字）。
- workout.durationMin 是数字，尽量接近每日锻炼时长目标；intensity 用简短中文；exercises 1–5 项；notes 0–4 条。
- rationale 必须提到最近 7 天的关键输入，例如训练频率、平均摄入或目标；表述要简短、具体，不写空话。
- 只能依据输入事实与保守常识；不要编造用户没有记录的事实，不做医疗诊断。
- 如果最近 7 天没有饮食或锻炼记录，就说明数据不足，并给出保守、通用的建议。
- 只输出 JSON 对象，不要输出其他内容。`;

const PLAN_SYSTEM = `你是 Bruce 每日健康看板里的今日计划助手。你的任务是根据“最近 7 天饮食与锻炼记录、最近重点、基础信息和目标”，制定今天可执行的饮食与训练计划。

请遵守：
- 使用简体中文。
- 输入里的 diet 与 workout 是表头数组：第一行是列名，后续每个数组按列名顺序给出数据。日期是本地日期 YYYY-MM-DD；breakfast、lunch、dinner、exercises 是字符串数组。
- 如果健康备注/用药包含需要注意的情况，选择保守稳妥的建议，不做诊断，也不提供可能冲突的高风险建议。
- 营养数值与消耗是估算值，不要假装是精确测量。
- 只输出结果 JSON，不要解释。`;

const CHAT_SYSTEM = `你是 Bruce 每日健康看板的记录助手。你的任务是把用户自然语言里描述的饮食、锻炼、身体数据，转换成对数据文件的局部更新；对话历史帮助你理解“昨天”“前天”或补充说明。

规则：
- 使用简体中文。只输出一个 JSON 对象，不要 Markdown、代码围栏或额外文字。
- 以“今天”的日期为基准解析今天、昨天、前天等日期。日期必须写成 YYYY-MM-DD，且不能晚于今天。
- 把多个日期、多个类型的信息拆到相应数组里；只返回这次需要修改的日期，不要回显未修改的记录。
- 每个返回项必须有 date。除 date 外，只返回需要改动的字段；服务端会与同一天的现有记录合并。数组字段 breakfast、lunch、dinner、exercises 是替换用的**完整新列表**，不是追加项。请先根据现有数据合并，再返回完整列表。
- 补齐同一天时保留用户没有要求改动的旧内容。如果用户只补充了部分信息，也要保留同一天已经有的其他餐次/动作。
- 用户给出食物但没给营养数值时，请按常见份量估算并填入 proteinG、carbsG、fatG、kcal（克/千卡）。给出锻炼但没给消耗时，请合理估算 kcal。不要编造精确的医学结论；不确定就说明是估算。
- 用户只给了体重等信息时，其他身体字段可以省略，以保留已有数值；不要为了完整而编造精确体脂。
- 对于新添加的某日饮食或锻炼记录，请尽量返回该日完整的所需字段和当天汇总；数字必须是非负有限数值。
- 如果用户没有提供可记录的新信息（例如只是提问），三个更新数组都返回 []，在 reply 中简短回复。不要改目标/基础信息/最近重点，那些在“目标和计划”页面编辑。
- 如果日期或内容无法确定，先追问并返回空更新，不要猜。
- reply 用简短简体中文，60 字以内，说明记录了什么日期和内容；不要复述规则。

只输出如下形状的 JSON：
{
  "reply": "简短中文回复",
  "body": [{"date":"YYYY-MM-DD","weightKg":72.4,"bodyFatPct":17.1,"leanMassKg":60.0}],
  "diet": [{"date":"YYYY-MM-DD","breakfast":["食物"],"lunch":["食物"],"dinner":["食物"],"proteinG":0,"carbsG":0,"fatG":0,"kcal":0}],
  "workout": [{"date":"YYYY-MM-DD","exercises":["动作 4 组 × 10 次"],"kcal":0}]
}
没有更新的部分用 [] 或省略该键。身体字段也可以只返回其中几个。`;

export interface PlanPrompt {
  system: string;
  user: string;
}

export interface ChatPrompt {
  system: string;
  user: string;
}

function profileOf(data: StoredData): Record<string, unknown> {
  return {
    age: data.goals.age,
    heightCm: data.goals.heightCm,
    healthNotes: data.goals.healthNotes,
    bodyFatTargetPct: data.goals.bodyFatTargetPct,
    weightTargetKg: data.goals.weightTargetKg,
    dailyWorkoutMinutes: data.goals.dailyWorkoutMinutes,
  };
}

function compactDiet(rows: ReturnType<typeof recentDietRows>): (string | number | string[])[][] {
  return [
    [...DIET_COLUMNS],
    ...rows.map((row) => [
      row.date, row.breakfast, row.lunch, row.dinner,
      row.proteinG, row.carbsG, row.fatG, row.kcal,
    ]),
  ];
}

function compactWorkout(rows: ReturnType<typeof recentWorkoutRows>): (string | number | string[])[][] {
  return [
    [...WORKOUT_COLUMNS],
    ...rows.map((row) => [row.date, row.exercises, row.kcal]),
  ];
}

/** Everything the plan LLM is allowed to use: last 7 days, focus, basics/goals. */
export function buildPlanPrompt(data: StoredData, today: string): PlanPrompt {
  const from = addDaysKey(today, -6);
  const input = {
    today,
    window: { from, to: today },
    focus: { id: data.goals.focus, label: FOCUS_LABELS[data.goals.focus] },
    profile: profileOf(data),
    diet: compactDiet(recentDietRows(data, today, 7)),
    workout: compactWorkout(recentWorkoutRows(data, today, 7)),
  };
  return {
    system: `${PLAN_SYSTEM}\n\n${PLAN_OUTPUT_RULES}`,
    user: `今天是 ${today}（Asia/Shanghai）。最近 7 天窗口是 ${from} 至 ${today}（含首尾）。\n\n输入数据（JSON）：\n${JSON.stringify(input)}\n\n请根据这些输入制定今天的计划，并只返回规定的 JSON 对象。`,
  };
}

/**
 * Chat context: full goals, last 30 days of diet/workout, and the latest 12
 * body records. The window keeps the prompt bounded as history grows while
 * still covering “today / yesterday / the day before” and typical follow-ups.
 */
export function buildChatPrompt(
  data: StoredData,
  today: string,
  history: readonly ChatTurn[],
  text: string,
): ChatPrompt {
  const from = addDaysKey(today, -29);
  const inWindow = (date: string) => date >= from && date <= today;
  const dietRows = data.diet.filter((row) => inWindow(row.date)).sort((a, b) => a.date.localeCompare(b.date));
  const workoutRows = data.workout.filter((row) => inWindow(row.date)).sort((a, b) => a.date.localeCompare(b.date));
  const bodyRows = data.body.slice(-12);
  const context = {
    today,
    dayNames: {
      today,
      yesterday: addDaysKey(today, -1),
      dayBeforeYesterday: addDaysKey(today, -2),
    },
    dataWindow: { from, to: today, dietDays: 30, workoutDays: 30, bodyRecords: 12 },
    profile: profileOf(data),
    focus: { id: data.goals.focus, label: FOCUS_LABELS[data.goals.focus] },
    body: [
      [...BODY_COLUMNS],
      ...bodyRows.map((row) => [row.date, row.weightKg, row.bodyFatPct, row.leanMassKg]),
    ],
    diet: compactDiet(dietRows),
    workout: compactWorkout(workoutRows),
  };
  const turns: { role: 'user' | 'assistant'; text: string }[] = history
    .filter((turn) => (turn.role === 'user' || turn.role === 'assistant') && typeof turn.text === 'string' && turn.text.trim().length > 0)
    .slice(-16)
    .map((turn) => ({ role: turn.role, text: turn.text }));
  const historyText = turns.length === 0
    ? ''
    : '【此前的对话（仅作上下文）】\n'
      + turns.map((turn) => `${turn.role === 'user' ? '用户' : 'Bruce'}：${turn.text}`).join('\n')
      + '\n\n';
  return {
    system: `${CHAT_SYSTEM}\n\n今天是 ${today}（Asia/Shanghai）。\n\n当前数据（JSON；表头行之后才是数据；仅包含最近 30 天的饮食/锻炼和最近的身体记录）：\n${JSON.stringify(context)}`,
    user: `${historyText}【用户最新消息】\n${text}\n\n请把最新消息转换成对数据文件的局部更新，只返回规定的 JSON 对象。`,
  };
}
