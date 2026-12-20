// src/host/service.ts
import { existsSync } from "node:fs";
import path2 from "node:path";
import { fileURLToPath } from "node:url";

// src/host/data.ts
import { createHash } from "node:crypto";
var BODY_COLUMNS = ["date", "weightKg", "bodyFatPct", "leanMassKg"];
var DIET_COLUMNS = ["date", "breakfast", "lunch", "dinner", "proteinG", "carbsG", "fatG", "kcal"];
var WORKOUT_COLUMNS = ["date", "exercises", "kcal"];
var FOCUS_IDS = [
  "chest",
  "back",
  "shoulders",
  "arms",
  "core",
  "glutes",
  "legs",
  "full",
  "none"
];
var FOCUS_LABELS = {
  chest: "\u80F8\u90E8",
  back: "\u80CC\u90E8",
  shoulders: "\u80A9\u90E8",
  arms: "\u624B\u81C2",
  core: "\u6838\u5FC3",
  glutes: "\u81C0\u90E8",
  legs: "\u817F\u90E8",
  full: "\u5168\u8EAB",
  none: "\u6682\u4E0D\u8BBE\u91CD\u70B9"
};
var DataFileError = class extends Error {
  constructor(message) {
    super(message);
    this.name = "DataFileError";
  }
};
function isRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function isDateKey(value) {
  if (typeof value !== "string") return false;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}
function todayKey(now = /* @__PURE__ */ new Date(), timeZone = "Asia/Shanghai") {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(now);
  const part = (type) => parts.find((item) => item.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}
function addDaysKey(key, days) {
  const [year, month, day] = key.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  const pad = (value) => String(value).padStart(2, "0");
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}
function isInLastDays(date, today, days) {
  return date >= addDaysKey(today, -(days - 1)) && date <= today;
}
function numberValue(value, label, minimum = 0) {
  const parsed = typeof value === "number" ? value : typeof value === "string" && value.trim() !== "" ? Number(value) : Number.NaN;
  if (!Number.isFinite(parsed) || parsed < minimum) {
    throw new DataFileError(`${label} must be a finite number >= ${minimum}`);
  }
  return parsed;
}
function stringValue(value, label) {
  if (typeof value !== "string") throw new DataFileError(`${label} must be a string`);
  return value;
}
function stringList(value, label) {
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string")) {
    throw new DataFileError(`${label} must be an array of strings`);
  }
  return value.map((item) => String(item).trim()).filter((item) => item.length > 0);
}
function tableRecords(table, requiredColumns, label) {
  if (!Array.isArray(table) || table.length === 0) throw new DataFileError(`${label} must have a header row`);
  const header = stringList(table[0], `${label} header`);
  for (const column of requiredColumns) {
    if (!header.includes(column)) throw new DataFileError(`${label} is missing column ${column}`);
  }
  return table.slice(1).map((row, index) => {
    if (!Array.isArray(row)) throw new DataFileError(`${label} row ${index + 1} must be an array`);
    if (row.length !== header.length) throw new DataFileError(`${label} row ${index + 1} has the wrong length`);
    return Object.fromEntries(header.map((name, column) => [name, row[column]]));
  });
}
function byDateAscending(rows) {
  return [...rows].sort((a, b) => a.date.localeCompare(b.date));
}
function dedupeByDate(rows) {
  const map = /* @__PURE__ */ new Map();
  for (const row of rows) map.set(row.date, row);
  return [...map.values()];
}
function parseStoredData(raw) {
  if (!isRecord(raw)) throw new DataFileError("data.json must be a JSON object");
  if (raw.v !== 1) throw new DataFileError('data.json must have "v": 1');
  const body = tableRecords(raw.body, BODY_COLUMNS, "body").map((row, index) => {
    const date = stringValue(row.date, `body row ${index + 1} date`);
    if (!isDateKey(date)) throw new DataFileError(`body row ${index + 1} has an invalid date`);
    return {
      date,
      weightKg: numberValue(row.weightKg, `body row ${index + 1} weightKg`, 0.01),
      bodyFatPct: numberValue(row.bodyFatPct, `body row ${index + 1} bodyFatPct`, 0),
      leanMassKg: numberValue(row.leanMassKg, `body row ${index + 1} leanMassKg`, 0)
    };
  });
  const diet = tableRecords(raw.diet, DIET_COLUMNS, "diet").map((row, index) => {
    const date = stringValue(row.date, `diet row ${index + 1} date`);
    if (!isDateKey(date)) throw new DataFileError(`diet row ${index + 1} has an invalid date`);
    return {
      date,
      breakfast: stringList(row.breakfast, `diet row ${index + 1} breakfast`),
      lunch: stringList(row.lunch, `diet row ${index + 1} lunch`),
      dinner: stringList(row.dinner, `diet row ${index + 1} dinner`),
      proteinG: numberValue(row.proteinG, `diet row ${index + 1} proteinG`),
      carbsG: numberValue(row.carbsG, `diet row ${index + 1} carbsG`),
      fatG: numberValue(row.fatG, `diet row ${index + 1} fatG`),
      kcal: numberValue(row.kcal, `diet row ${index + 1} kcal`)
    };
  });
  const workout = tableRecords(raw.workout, WORKOUT_COLUMNS, "workout").map((row, index) => {
    const date = stringValue(row.date, `workout row ${index + 1} date`);
    if (!isDateKey(date)) throw new DataFileError(`workout row ${index + 1} has an invalid date`);
    return {
      date,
      exercises: stringList(row.exercises, `workout row ${index + 1} exercises`),
      kcal: numberValue(row.kcal, `workout row ${index + 1} kcal`)
    };
  });
  if (!isRecord(raw.goals)) throw new DataFileError("goals must be an object");
  const goals = raw.goals;
  const focus = stringValue(goals.focus, "goals.focus");
  if (!FOCUS_IDS.includes(focus)) throw new DataFileError("goals.focus is not a known focus id");
  const storedGoals = {
    age: numberValue(goals.age, "goals.age"),
    heightCm: numberValue(goals.heightCm, "goals.heightCm"),
    healthNotes: stringValue(goals.healthNotes, "goals.healthNotes"),
    bodyFatTargetPct: numberValue(goals.bodyFatTargetPct, "goals.bodyFatTargetPct"),
    weightTargetKg: numberValue(goals.weightTargetKg, "goals.weightTargetKg"),
    dailyWorkoutMinutes: numberValue(goals.dailyWorkoutMinutes, "goals.dailyWorkoutMinutes"),
    focus
  };
  return {
    v: 1,
    body: byDateAscending(dedupeByDate(body)),
    diet: dedupeByDate(diet).sort((a, b) => b.date.localeCompare(a.date)),
    workout: dedupeByDate(workout).sort((a, b) => b.date.localeCompare(a.date)),
    goals: storedGoals
  };
}
function bodyTable(rows) {
  return rows.map((row) => [row.date, row.weightKg, row.bodyFatPct, row.leanMassKg]);
}
function dietTable(rows) {
  return rows.map((row) => [
    row.date,
    row.breakfast,
    row.lunch,
    row.dinner,
    row.proteinG,
    row.carbsG,
    row.fatG,
    row.kcal
  ]);
}
function workoutTable(rows) {
  return rows.map((row) => [row.date, row.exercises, row.kcal]);
}
function serializeStoredData(data) {
  const lines = ["{", '  "v": 1,'];
  const appendTable = (name, header, rows, trailingComma) => {
    const allRows = [[...header], ...rows];
    lines.push(`  "${name}": [`);
    allRows.forEach((row, index) => {
      lines.push(`    ${JSON.stringify(row)}${index < allRows.length - 1 ? "," : ""}`);
    });
    lines.push(`  ]${trailingComma ? "," : ""}`);
  };
  appendTable("body", BODY_COLUMNS, bodyTable(data.body), true);
  appendTable("diet", DIET_COLUMNS, dietTable(data.diet), true);
  appendTable("workout", WORKOUT_COLUMNS, workoutTable(data.workout), true);
  lines.push(`  "goals": ${JSON.stringify({
    age: data.goals.age,
    heightCm: data.goals.heightCm,
    healthNotes: data.goals.healthNotes,
    bodyFatTargetPct: data.goals.bodyFatTargetPct,
    weightTargetKg: data.goals.weightTargetKg,
    dailyWorkoutMinutes: data.goals.dailyWorkoutMinutes,
    focus: data.goals.focus
  })}`);
  lines.push("}");
  return lines.join("\n") + "\n";
}
function recentDietRows(data, today, days = 7) {
  return byDateAscending(data.diet.filter((row) => isInLastDays(row.date, today, days)));
}
function recentWorkoutRows(data, today, days = 7) {
  return byDateAscending(data.workout.filter((row) => isInLastDays(row.date, today, days)));
}
function planFingerprint(data, today) {
  const start = addDaysKey(today, -6);
  const payload = {
    v: 1,
    date: today,
    window: [start, today],
    diet: recentDietRows(data, today, 7).map((row) => [
      row.date,
      row.breakfast,
      row.lunch,
      row.dinner,
      row.proteinG,
      row.carbsG,
      row.fatG,
      row.kcal
    ]),
    workout: recentWorkoutRows(data, today, 7).map((row) => [
      row.date,
      row.exercises,
      row.kcal
    ]),
    goals: {
      age: data.goals.age,
      heightCm: data.goals.heightCm,
      healthNotes: data.goals.healthNotes,
      bodyFatTargetPct: data.goals.bodyFatTargetPct,
      weightTargetKg: data.goals.weightTargetKg,
      dailyWorkoutMinutes: data.goals.dailyWorkoutMinutes,
      focus: data.goals.focus
    }
  };
  return createHash("sha256").update(JSON.stringify(payload)).digest("hex");
}
function copyGoalSettings(goals) {
  return {
    age: goals.age,
    heightCm: goals.heightCm,
    healthNotes: goals.healthNotes,
    bodyFatTargetPct: goals.bodyFatTargetPct,
    weightTargetKg: goals.weightTargetKg,
    dailyWorkoutMinutes: goals.dailyWorkoutMinutes
  };
}
function toWireSnapshot(data, plan, today) {
  const planIsToday = plan !== null && plan.date === today;
  return {
    todayDate: today,
    focus: data.goals.focus,
    goals: copyGoalSettings(data.goals),
    today: planIsToday ? { meals: plan.meals, workout: plan.workout } : null,
    rationale: planIsToday ? plan.rationale : "",
    bodySeries: data.body.map((row) => ({
      date: row.date,
      weight: row.weightKg,
      bodyFat: row.bodyFatPct,
      leanMass: row.leanMassKg
    })),
    dietHistory: data.diet.map((row) => ({
      date: row.date,
      breakfast: [...row.breakfast],
      lunch: [...row.lunch],
      dinner: [...row.dinner],
      protein: row.proteinG,
      carbs: row.carbsG,
      fat: row.fatG,
      energy: row.kcal
    })),
    workoutHistory: data.workout.map((row) => ({
      date: row.date,
      exercises: [...row.exercises],
      kcal: row.kcal
    }))
  };
}
var MEAL_IDS = ["breakfast", "lunch", "dinner"];
function plainText(value, label, allowEmpty = false) {
  const text = stringValue(value, label).trim();
  if (!allowEmpty && text.length === 0) throw new DataFileError(`${label} cannot be empty`);
  return text;
}
function finiteNumber(value, label, minimum = 0) {
  const parsed = typeof value === "number" ? value : typeof value === "string" && value.trim() !== "" ? Number(value) : Number.NaN;
  if (Number.isFinite(parsed) && parsed >= minimum) return parsed;
  throw new DataFileError(`${label} must be a finite number >= ${minimum}`);
}
function normalizeMeal(input, index) {
  if (!isRecord(input)) throw new DataFileError(`plan.meals[${index}] must be an object`);
  const id = input.id;
  if (id !== "breakfast" && id !== "lunch" && id !== "dinner") {
    throw new DataFileError(`plan.meals[${index}].id is invalid`);
  }
  const items = stringList(input.items, `plan.meals[${index}].items`);
  if (items.length === 0) throw new DataFileError(`plan.meals[${index}].items cannot be empty`);
  const macros = input.macros;
  if (!isRecord(macros)) throw new DataFileError(`plan.meals[${index}].macros must be an object`);
  return {
    id,
    time: plainText(input.time, `plan.meals[${index}].time`),
    items,
    macros: {
      protein: finiteNumber(macros.protein, `plan.meals[${index}].macros.protein`),
      carbs: finiteNumber(macros.carbs, `plan.meals[${index}].macros.carbs`),
      fat: finiteNumber(macros.fat, `plan.meals[${index}].macros.fat`)
    }
  };
}
function normalizeExercise(input, index) {
  if (!isRecord(input)) throw new DataFileError(`plan.workout.exercises[${index}] must be an object`);
  return {
    name: plainText(input.name, `plan.workout.exercises[${index}].name`),
    target: plainText(input.target, `plan.workout.exercises[${index}].target`),
    dose: plainText(input.dose, `plan.workout.exercises[${index}].dose`)
  };
}
function normalizePlanPayload(input) {
  if (!isRecord(input)) throw new DataFileError("plan output must be a JSON object");
  const rationale = plainText(input.rationale, "plan.rationale");
  if (!Array.isArray(input.meals) || input.meals.length !== 3) {
    throw new DataFileError("plan.meals must contain exactly breakfast, lunch, and dinner");
  }
  const meals = input.meals.map((meal, index) => normalizeMeal(meal, index));
  const ids = new Set(meals.map((meal) => meal.id));
  if (ids.size !== 3 || !MEAL_IDS.every((id) => ids.has(id))) {
    throw new DataFileError("plan.meals must contain one each of breakfast, lunch, and dinner");
  }
  meals.sort((a, b) => MEAL_IDS.indexOf(a.id) - MEAL_IDS.indexOf(b.id));
  const workoutValue = input.workout;
  if (!isRecord(workoutValue)) throw new DataFileError("plan.workout must be an object");
  if (!Array.isArray(workoutValue.exercises) || workoutValue.exercises.length === 0) {
    throw new DataFileError("plan.workout.exercises must be a non-empty array");
  }
  const durationMin = finiteNumber(workoutValue.durationMin, "plan.workout.durationMin");
  return {
    rationale,
    meals,
    workout: {
      focus: plainText(workoutValue.focus, "plan.workout.focus"),
      durationMin,
      intensity: plainText(workoutValue.intensity, "plan.workout.intensity"),
      exercises: workoutValue.exercises.map((exercise, index) => normalizeExercise(exercise, index)),
      notes: Array.isArray(workoutValue.notes) ? stringList(workoutValue.notes, "plan.workout.notes") : []
    }
  };
}
function parseStoredPlan(raw) {
  if (raw === null || raw === void 0) return null;
  if (!isRecord(raw)) throw new DataFileError("plan.json must be a JSON object");
  if (raw.v !== 1) throw new DataFileError('plan.json must have "v": 1');
  const date = stringValue(raw.date, "plan.date");
  if (!isDateKey(date)) throw new DataFileError("plan.date is invalid");
  const hash = plainText(raw.hash, "plan.hash");
  const payload = normalizePlanPayload(raw);
  return { v: 1, date, hash, ...payload };
}

// src/host/llm.ts
var REQUEST_TIMEOUT_MS = 75e3;
function toLlmMessages(messages) {
  return messages.map((message) => ({
    role: message.role,
    content: [{ type: "text", text: message.text }]
  }));
}
async function callModelText(ctx, system, messages, options) {
  const selection = ctx.agentDefaultModel.currentSelection();
  let reasoningEffort;
  if (ctx.llm.resolveModelInfo !== void 0) {
    try {
      const info = await ctx.llm.resolveModelInfo(selection.provider, selection.model);
      const efforts = info.reasoning?.efforts ?? [];
      const chosen = efforts.find((effort) => effort.id === "low") ?? efforts.find((effort) => effort.id === "off") ?? efforts.find((effort) => effort.id === info.reasoning?.defaultEffort) ?? efforts[0];
      if (chosen !== void 0) reasoningEffort = chosen.id;
    } catch {
    }
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  let text = "";
  let finish;
  try {
    for await (const chunk of ctx.llm.stream({
      provider: selection.provider,
      model: selection.model,
      ...reasoningEffort === void 0 ? {} : { reasoningEffort },
      system,
      messages: toLlmMessages(messages),
      maxTokens: options.maxTokens,
      ...options.temperature === void 0 ? {} : { temperature: options.temperature },
      signal: controller.signal
    })) {
      if (chunk.type === "text-delta" && typeof chunk.text === "string") {
        text += chunk.text;
      } else if (chunk.type === "finish") {
        finish = chunk.reason;
      }
    }
  } finally {
    clearTimeout(timeout);
  }
  if (finish === void 0) {
    throw new Error(controller.signal.aborted ? "\u6A21\u578B\u8BF7\u6C42\u8D85\u65F6" : "\u6A21\u578B\u6D41\u6CA1\u6709\u8FD4\u56DE\u7ED3\u675F\u72B6\u6001");
  }
  if (finish.kind === "error") {
    const message = finish.failure?.message ?? "\u6A21\u578B\u8C03\u7528\u5931\u8D25";
    throw new Error(message);
  }
  if (finish.kind === "aborted") {
    throw new Error(finish.failure?.message ?? (controller.signal.aborted ? "\u6A21\u578B\u8BF7\u6C42\u8D85\u65F6" : "\u6A21\u578B\u8C03\u7528\u88AB\u4E2D\u6B62"));
  }
  if (finish.kind === "max-tokens") {
    throw new Error("\u6A21\u578B\u8F93\u51FA\u8FBE\u5230\u6700\u5927 token \u6570\uFF0C\u7ED3\u679C\u88AB\u622A\u65AD");
  }
  if (finish.kind !== "stop") {
    throw new Error(`\u6A21\u578B\u4EE5\u610F\u5916\u72B6\u6001\u7ED3\u675F\uFF1A${finish.kind}`);
  }
  if (text.trim().length === 0) throw new Error("\u6A21\u578B\u8FD4\u56DE\u4E86\u7A7A\u6587\u672C");
  return text;
}
function extractJsonObject(text) {
  const cleaned = text.replace(/^\uFEFF/, "").trim();
  const first = cleaned.indexOf("{");
  const last = cleaned.lastIndexOf("}");
  if (first < 0 || last <= first) throw new DataFileError("\u6A21\u578B\u56DE\u590D\u4E2D\u6CA1\u6709 JSON \u5BF9\u8C61");
  const candidate = cleaned.slice(first, last + 1);
  try {
    return JSON.parse(candidate);
  } catch (error) {
    throw new DataFileError(
      `\u6A21\u578B\u8FD4\u56DE\u7684 JSON \u65E0\u6CD5\u89E3\u6790\uFF1A${error instanceof Error ? error.message : String(error)}`
    );
  }
}
async function requestJson(ctx, system, messages, validate, options) {
  let feedback = "";
  let lastOutput = "";
  for (let attempt = 0; attempt < 2; attempt++) {
    const attemptMessages = feedback.length === 0 ? [...messages] : [
      ...messages,
      {
        role: "user",
        text: `\u4F60\u4E0A\u4E00\u6B21\u7684\u8F93\u51FA\u662F\uFF1A
${lastOutput.slice(0, 4e3)}

\u5B83\u6CA1\u6709\u901A\u8FC7\u6821\u9A8C\uFF1A${feedback}\u3002\u8BF7\u91CD\u65B0\u53EA\u8F93\u51FA\u7B26\u5408\u8981\u6C42\u7684 JSON \u5BF9\u8C61\uFF0C\u4E0D\u8981\u89E3\u91CA\u3002`
      }
    ];
    const reply = await callModelText(ctx, system, attemptMessages, options);
    lastOutput = reply;
    try {
      return validate(extractJsonObject(reply));
    } catch (error) {
      feedback = error instanceof Error ? error.message : String(error);
    }
  }
  throw new DataFileError(`\u6A21\u578B\u4E24\u6B21\u8F93\u51FA\u90FD\u672A\u901A\u8FC7\u6821\u9A8C\uFF1A${feedback}`);
}

// src/host/prompts.ts
var PLAN_OUTPUT_RULES = `\u8F93\u51FA\u5FC5\u987B\u662F\u4E00\u4E2A JSON \u5BF9\u8C61\uFF0C\u4E0D\u8981 Markdown\u3001\u4EE3\u7801\u56F4\u680F\u6216\u4EFB\u4F55\u989D\u5916\u6587\u5B57\uFF0C\u7ED3\u6784\u5982\u4E0B\uFF1A
{
  "rationale": "1\u20132 \u53E5\u7B80\u4F53\u4E2D\u6587\uFF0C\u7B80\u77ED\u8BF4\u660E\u4ECA\u5929\u4E3A\u4EC0\u4E48\u8FD9\u6837\u5B89\u6392\uFF0C\u4E0D\u80FD\u8D85\u8FC7 120 \u4E2A\u6C49\u5B57\u3002",
  "meals": [
    {"id":"breakfast","time":"07:30","items":["\u5177\u4F53\u98DF\u7269"],"macros":{"protein":0,"carbs":0,"fat":0}},
    {"id":"lunch","time":"12:10","items":["\u5177\u4F53\u98DF\u7269"],"macros":{"protein":0,"carbs":0,"fat":0}},
    {"id":"dinner","time":"18:30","items":["\u5177\u4F53\u98DF\u7269"],"macros":{"protein":0,"carbs":0,"fat":0}}
  ],
  "workout": {
    "focus":"\u4E2D\u6587\u8BAD\u7EC3\u91CD\u70B9",
    "durationMin":50,
    "intensity":"\u4E2D\u7B49\u5F3A\u5EA6",
    "exercises":[{"name":"\u52A8\u4F5C\u540D","target":"\u76EE\u6807\u808C\u7FA4","dose":"4 \u7EC4 \xD7 10 \u6B21"}],
    "notes":["\u6CE8\u610F\u4E8B\u9879"]
  }
}
\u7EA6\u675F\uFF1A
- meals \u5FC5\u987B\u6B63\u597D 3 \u9879\uFF0Cid \u4F9D\u6B21\u4E3A breakfast\u3001lunch\u3001dinner\uFF1B\u6BCF\u9879 1\u20134 \u4E2A\u98DF\u7269\uFF0Cmacros \u4E3A\u86CB\u767D\u8D28/\u78B3\u6C34/\u8102\u80AA\u514B\u6570\uFF08\u6570\u5B57\uFF09\u3002
- workout.durationMin \u662F\u6570\u5B57\uFF0C\u5C3D\u91CF\u63A5\u8FD1\u6BCF\u65E5\u953B\u70BC\u65F6\u957F\u76EE\u6807\uFF1Bintensity \u7528\u7B80\u77ED\u4E2D\u6587\uFF1Bexercises 1\u20135 \u9879\uFF1Bnotes 0\u20134 \u6761\u3002
- rationale \u5FC5\u987B\u63D0\u5230\u6700\u8FD1 7 \u5929\u7684\u5173\u952E\u8F93\u5165\uFF0C\u4F8B\u5982\u8BAD\u7EC3\u9891\u7387\u3001\u5E73\u5747\u6444\u5165\u6216\u76EE\u6807\uFF1B\u8868\u8FF0\u8981\u7B80\u77ED\u3001\u5177\u4F53\uFF0C\u4E0D\u5199\u7A7A\u8BDD\u3002
- \u53EA\u80FD\u4F9D\u636E\u8F93\u5165\u4E8B\u5B9E\u4E0E\u4FDD\u5B88\u5E38\u8BC6\uFF1B\u4E0D\u8981\u7F16\u9020\u7528\u6237\u6CA1\u6709\u8BB0\u5F55\u7684\u4E8B\u5B9E\uFF0C\u4E0D\u505A\u533B\u7597\u8BCA\u65AD\u3002
- \u5982\u679C\u6700\u8FD1 7 \u5929\u6CA1\u6709\u996E\u98DF\u6216\u953B\u70BC\u8BB0\u5F55\uFF0C\u5C31\u8BF4\u660E\u6570\u636E\u4E0D\u8DB3\uFF0C\u5E76\u7ED9\u51FA\u4FDD\u5B88\u3001\u901A\u7528\u7684\u5EFA\u8BAE\u3002
- \u53EA\u8F93\u51FA JSON \u5BF9\u8C61\uFF0C\u4E0D\u8981\u8F93\u51FA\u5176\u4ED6\u5185\u5BB9\u3002`;
var PLAN_SYSTEM = `\u4F60\u662F Bruce \u6BCF\u65E5\u5065\u5EB7\u770B\u677F\u91CC\u7684\u4ECA\u65E5\u8BA1\u5212\u52A9\u624B\u3002\u4F60\u7684\u4EFB\u52A1\u662F\u6839\u636E\u201C\u6700\u8FD1 7 \u5929\u996E\u98DF\u4E0E\u953B\u70BC\u8BB0\u5F55\u3001\u6700\u8FD1\u91CD\u70B9\u3001\u57FA\u7840\u4FE1\u606F\u548C\u76EE\u6807\u201D\uFF0C\u5236\u5B9A\u4ECA\u5929\u53EF\u6267\u884C\u7684\u996E\u98DF\u4E0E\u8BAD\u7EC3\u8BA1\u5212\u3002

\u8BF7\u9075\u5B88\uFF1A
- \u4F7F\u7528\u7B80\u4F53\u4E2D\u6587\u3002
- \u8F93\u5165\u91CC\u7684 diet \u4E0E workout \u662F\u8868\u5934\u6570\u7EC4\uFF1A\u7B2C\u4E00\u884C\u662F\u5217\u540D\uFF0C\u540E\u7EED\u6BCF\u4E2A\u6570\u7EC4\u6309\u5217\u540D\u987A\u5E8F\u7ED9\u51FA\u6570\u636E\u3002\u65E5\u671F\u662F\u672C\u5730\u65E5\u671F YYYY-MM-DD\uFF1Bbreakfast\u3001lunch\u3001dinner\u3001exercises \u662F\u5B57\u7B26\u4E32\u6570\u7EC4\u3002
- \u5982\u679C\u5065\u5EB7\u5907\u6CE8/\u7528\u836F\u5305\u542B\u9700\u8981\u6CE8\u610F\u7684\u60C5\u51B5\uFF0C\u9009\u62E9\u4FDD\u5B88\u7A33\u59A5\u7684\u5EFA\u8BAE\uFF0C\u4E0D\u505A\u8BCA\u65AD\uFF0C\u4E5F\u4E0D\u63D0\u4F9B\u53EF\u80FD\u51B2\u7A81\u7684\u9AD8\u98CE\u9669\u5EFA\u8BAE\u3002
- \u8425\u517B\u6570\u503C\u4E0E\u6D88\u8017\u662F\u4F30\u7B97\u503C\uFF0C\u4E0D\u8981\u5047\u88C5\u662F\u7CBE\u786E\u6D4B\u91CF\u3002
- \u53EA\u8F93\u51FA\u7ED3\u679C JSON\uFF0C\u4E0D\u8981\u89E3\u91CA\u3002`;
var CHAT_SYSTEM = `\u4F60\u662F Bruce \u6BCF\u65E5\u5065\u5EB7\u770B\u677F\u7684\u8BB0\u5F55\u52A9\u624B\u3002\u4F60\u7684\u4EFB\u52A1\u662F\u628A\u7528\u6237\u81EA\u7136\u8BED\u8A00\u91CC\u63CF\u8FF0\u7684\u996E\u98DF\u3001\u953B\u70BC\u3001\u8EAB\u4F53\u6570\u636E\uFF0C\u8F6C\u6362\u6210\u5BF9\u6570\u636E\u6587\u4EF6\u7684\u5C40\u90E8\u66F4\u65B0\uFF1B\u5BF9\u8BDD\u5386\u53F2\u5E2E\u52A9\u4F60\u7406\u89E3\u201C\u6628\u5929\u201D\u201C\u524D\u5929\u201D\u6216\u8865\u5145\u8BF4\u660E\u3002

\u89C4\u5219\uFF1A
- \u4F7F\u7528\u7B80\u4F53\u4E2D\u6587\u3002\u53EA\u8F93\u51FA\u4E00\u4E2A JSON \u5BF9\u8C61\uFF0C\u4E0D\u8981 Markdown\u3001\u4EE3\u7801\u56F4\u680F\u6216\u989D\u5916\u6587\u5B57\u3002
- \u4EE5\u201C\u4ECA\u5929\u201D\u7684\u65E5\u671F\u4E3A\u57FA\u51C6\u89E3\u6790\u4ECA\u5929\u3001\u6628\u5929\u3001\u524D\u5929\u7B49\u65E5\u671F\u3002\u65E5\u671F\u5FC5\u987B\u5199\u6210 YYYY-MM-DD\uFF0C\u4E14\u4E0D\u80FD\u665A\u4E8E\u4ECA\u5929\u3002
- \u628A\u591A\u4E2A\u65E5\u671F\u3001\u591A\u4E2A\u7C7B\u578B\u7684\u4FE1\u606F\u62C6\u5230\u76F8\u5E94\u6570\u7EC4\u91CC\uFF1B\u53EA\u8FD4\u56DE\u8FD9\u6B21\u9700\u8981\u4FEE\u6539\u7684\u65E5\u671F\uFF0C\u4E0D\u8981\u56DE\u663E\u672A\u4FEE\u6539\u7684\u8BB0\u5F55\u3002
- \u6BCF\u4E2A\u8FD4\u56DE\u9879\u5FC5\u987B\u6709 date\u3002\u9664 date \u5916\uFF0C\u53EA\u8FD4\u56DE\u9700\u8981\u6539\u52A8\u7684\u5B57\u6BB5\uFF1B\u670D\u52A1\u7AEF\u4F1A\u4E0E\u540C\u4E00\u5929\u7684\u73B0\u6709\u8BB0\u5F55\u5408\u5E76\u3002\u6570\u7EC4\u5B57\u6BB5 breakfast\u3001lunch\u3001dinner\u3001exercises \u662F\u66FF\u6362\u7528\u7684**\u5B8C\u6574\u65B0\u5217\u8868**\uFF0C\u4E0D\u662F\u8FFD\u52A0\u9879\u3002\u8BF7\u5148\u6839\u636E\u73B0\u6709\u6570\u636E\u5408\u5E76\uFF0C\u518D\u8FD4\u56DE\u5B8C\u6574\u5217\u8868\u3002
- \u8865\u9F50\u540C\u4E00\u5929\u65F6\u4FDD\u7559\u7528\u6237\u6CA1\u6709\u8981\u6C42\u6539\u52A8\u7684\u65E7\u5185\u5BB9\u3002\u5982\u679C\u7528\u6237\u53EA\u8865\u5145\u4E86\u90E8\u5206\u4FE1\u606F\uFF0C\u4E5F\u8981\u4FDD\u7559\u540C\u4E00\u5929\u5DF2\u7ECF\u6709\u7684\u5176\u4ED6\u9910\u6B21/\u52A8\u4F5C\u3002
- \u7528\u6237\u7ED9\u51FA\u98DF\u7269\u4F46\u6CA1\u7ED9\u8425\u517B\u6570\u503C\u65F6\uFF0C\u8BF7\u6309\u5E38\u89C1\u4EFD\u91CF\u4F30\u7B97\u5E76\u586B\u5165 proteinG\u3001carbsG\u3001fatG\u3001kcal\uFF08\u514B/\u5343\u5361\uFF09\u3002\u7ED9\u51FA\u953B\u70BC\u4F46\u6CA1\u7ED9\u6D88\u8017\u65F6\uFF0C\u8BF7\u5408\u7406\u4F30\u7B97 kcal\u3002\u4E0D\u8981\u7F16\u9020\u7CBE\u786E\u7684\u533B\u5B66\u7ED3\u8BBA\uFF1B\u4E0D\u786E\u5B9A\u5C31\u8BF4\u660E\u662F\u4F30\u7B97\u3002
- \u7528\u6237\u53EA\u7ED9\u4E86\u4F53\u91CD\u7B49\u4FE1\u606F\u65F6\uFF0C\u5176\u4ED6\u8EAB\u4F53\u5B57\u6BB5\u53EF\u4EE5\u7701\u7565\uFF0C\u4EE5\u4FDD\u7559\u5DF2\u6709\u6570\u503C\uFF1B\u4E0D\u8981\u4E3A\u4E86\u5B8C\u6574\u800C\u7F16\u9020\u7CBE\u786E\u4F53\u8102\u3002
- \u5BF9\u4E8E\u65B0\u6DFB\u52A0\u7684\u67D0\u65E5\u996E\u98DF\u6216\u953B\u70BC\u8BB0\u5F55\uFF0C\u8BF7\u5C3D\u91CF\u8FD4\u56DE\u8BE5\u65E5\u5B8C\u6574\u7684\u6240\u9700\u5B57\u6BB5\u548C\u5F53\u5929\u6C47\u603B\uFF1B\u6570\u5B57\u5FC5\u987B\u662F\u975E\u8D1F\u6709\u9650\u6570\u503C\u3002
- \u5982\u679C\u7528\u6237\u6CA1\u6709\u63D0\u4F9B\u53EF\u8BB0\u5F55\u7684\u65B0\u4FE1\u606F\uFF08\u4F8B\u5982\u53EA\u662F\u63D0\u95EE\uFF09\uFF0C\u4E09\u4E2A\u66F4\u65B0\u6570\u7EC4\u90FD\u8FD4\u56DE []\uFF0C\u5728 reply \u4E2D\u7B80\u77ED\u56DE\u590D\u3002\u4E0D\u8981\u6539\u76EE\u6807/\u57FA\u7840\u4FE1\u606F/\u6700\u8FD1\u91CD\u70B9\uFF0C\u90A3\u4E9B\u5728\u201C\u76EE\u6807\u548C\u8BA1\u5212\u201D\u9875\u9762\u7F16\u8F91\u3002
- \u5982\u679C\u65E5\u671F\u6216\u5185\u5BB9\u65E0\u6CD5\u786E\u5B9A\uFF0C\u5148\u8FFD\u95EE\u5E76\u8FD4\u56DE\u7A7A\u66F4\u65B0\uFF0C\u4E0D\u8981\u731C\u3002
- reply \u7528\u7B80\u77ED\u7B80\u4F53\u4E2D\u6587\uFF0C60 \u5B57\u4EE5\u5185\uFF0C\u8BF4\u660E\u8BB0\u5F55\u4E86\u4EC0\u4E48\u65E5\u671F\u548C\u5185\u5BB9\uFF1B\u4E0D\u8981\u590D\u8FF0\u89C4\u5219\u3002

\u53EA\u8F93\u51FA\u5982\u4E0B\u5F62\u72B6\u7684 JSON\uFF1A
{
  "reply": "\u7B80\u77ED\u4E2D\u6587\u56DE\u590D",
  "body": [{"date":"YYYY-MM-DD","weightKg":72.4,"bodyFatPct":17.1,"leanMassKg":60.0}],
  "diet": [{"date":"YYYY-MM-DD","breakfast":["\u98DF\u7269"],"lunch":["\u98DF\u7269"],"dinner":["\u98DF\u7269"],"proteinG":0,"carbsG":0,"fatG":0,"kcal":0}],
  "workout": [{"date":"YYYY-MM-DD","exercises":["\u52A8\u4F5C 4 \u7EC4 \xD7 10 \u6B21"],"kcal":0}]
}
\u6CA1\u6709\u66F4\u65B0\u7684\u90E8\u5206\u7528 [] \u6216\u7701\u7565\u8BE5\u952E\u3002\u8EAB\u4F53\u5B57\u6BB5\u4E5F\u53EF\u4EE5\u53EA\u8FD4\u56DE\u5176\u4E2D\u51E0\u4E2A\u3002`;
function profileOf(data) {
  return {
    age: data.goals.age,
    heightCm: data.goals.heightCm,
    healthNotes: data.goals.healthNotes,
    bodyFatTargetPct: data.goals.bodyFatTargetPct,
    weightTargetKg: data.goals.weightTargetKg,
    dailyWorkoutMinutes: data.goals.dailyWorkoutMinutes
  };
}
function compactDiet(rows) {
  return [
    [...DIET_COLUMNS],
    ...rows.map((row) => [
      row.date,
      row.breakfast,
      row.lunch,
      row.dinner,
      row.proteinG,
      row.carbsG,
      row.fatG,
      row.kcal
    ])
  ];
}
function compactWorkout(rows) {
  return [
    [...WORKOUT_COLUMNS],
    ...rows.map((row) => [row.date, row.exercises, row.kcal])
  ];
}
function buildPlanPrompt(data, today) {
  const from = addDaysKey(today, -6);
  const input = {
    today,
    window: { from, to: today },
    focus: { id: data.goals.focus, label: FOCUS_LABELS[data.goals.focus] },
    profile: profileOf(data),
    diet: compactDiet(recentDietRows(data, today, 7)),
    workout: compactWorkout(recentWorkoutRows(data, today, 7))
  };
  return {
    system: `${PLAN_SYSTEM}

${PLAN_OUTPUT_RULES}`,
    user: `\u4ECA\u5929\u662F ${today}\uFF08Asia/Shanghai\uFF09\u3002\u6700\u8FD1 7 \u5929\u7A97\u53E3\u662F ${from} \u81F3 ${today}\uFF08\u542B\u9996\u5C3E\uFF09\u3002

\u8F93\u5165\u6570\u636E\uFF08JSON\uFF09\uFF1A
${JSON.stringify(input)}

\u8BF7\u6839\u636E\u8FD9\u4E9B\u8F93\u5165\u5236\u5B9A\u4ECA\u5929\u7684\u8BA1\u5212\uFF0C\u5E76\u53EA\u8FD4\u56DE\u89C4\u5B9A\u7684 JSON \u5BF9\u8C61\u3002`
  };
}
function buildChatPrompt(data, today, history, text) {
  const from = addDaysKey(today, -29);
  const inWindow = (date) => date >= from && date <= today;
  const dietRows = data.diet.filter((row) => inWindow(row.date)).sort((a, b) => a.date.localeCompare(b.date));
  const workoutRows = data.workout.filter((row) => inWindow(row.date)).sort((a, b) => a.date.localeCompare(b.date));
  const bodyRows = data.body.slice(-12);
  const context = {
    today,
    dayNames: {
      today,
      yesterday: addDaysKey(today, -1),
      dayBeforeYesterday: addDaysKey(today, -2)
    },
    dataWindow: { from, to: today, dietDays: 30, workoutDays: 30, bodyRecords: 12 },
    profile: profileOf(data),
    focus: { id: data.goals.focus, label: FOCUS_LABELS[data.goals.focus] },
    body: [
      [...BODY_COLUMNS],
      ...bodyRows.map((row) => [row.date, row.weightKg, row.bodyFatPct, row.leanMassKg])
    ],
    diet: compactDiet(dietRows),
    workout: compactWorkout(workoutRows)
  };
  const turns = history.filter((turn) => (turn.role === "user" || turn.role === "assistant") && typeof turn.text === "string" && turn.text.trim().length > 0).slice(-16).map((turn) => ({ role: turn.role, text: turn.text }));
  const historyText = turns.length === 0 ? "" : "\u3010\u6B64\u524D\u7684\u5BF9\u8BDD\uFF08\u4EC5\u4F5C\u4E0A\u4E0B\u6587\uFF09\u3011\n" + turns.map((turn) => `${turn.role === "user" ? "\u7528\u6237" : "Bruce"}\uFF1A${turn.text}`).join("\n") + "\n\n";
  return {
    system: `${CHAT_SYSTEM}

\u4ECA\u5929\u662F ${today}\uFF08Asia/Shanghai\uFF09\u3002

\u5F53\u524D\u6570\u636E\uFF08JSON\uFF1B\u8868\u5934\u884C\u4E4B\u540E\u624D\u662F\u6570\u636E\uFF1B\u4EC5\u5305\u542B\u6700\u8FD1 30 \u5929\u7684\u996E\u98DF/\u953B\u70BC\u548C\u6700\u8FD1\u7684\u8EAB\u4F53\u8BB0\u5F55\uFF09\uFF1A
${JSON.stringify(context)}`,
    user: `${historyText}\u3010\u7528\u6237\u6700\u65B0\u6D88\u606F\u3011
${text}

\u8BF7\u628A\u6700\u65B0\u6D88\u606F\u8F6C\u6362\u6210\u5BF9\u6570\u636E\u6587\u4EF6\u7684\u5C40\u90E8\u66F4\u65B0\uFF0C\u53EA\u8FD4\u56DE\u89C4\u5B9A\u7684 JSON \u5BF9\u8C61\u3002`
  };
}

// src/host/store.ts
import { promises as fs } from "node:fs";
import path from "node:path";
async function writeTextAtomic(filePath, text) {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  const temporary = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  try {
    await fs.writeFile(temporary, text, "utf8");
    await fs.rename(temporary, filePath);
  } catch (error) {
    await fs.rm(temporary, { force: true }).catch(() => {
    });
    throw error;
  }
}
async function readDataFile(filePath) {
  const text = await fs.readFile(filePath, "utf8");
  let raw;
  try {
    raw = JSON.parse(text);
  } catch (error) {
    throw new Error(`data.json is not valid JSON: ${error instanceof Error ? error.message : String(error)}`);
  }
  return parseStoredData(raw);
}
async function writeDataFile(filePath, data) {
  await writeTextAtomic(filePath, serializeStoredData(data));
}
async function readPlanFile(filePath) {
  try {
    const text = await fs.readFile(filePath, "utf8");
    let raw;
    try {
      raw = JSON.parse(text);
    } catch (error) {
      throw new Error(`plan.json is not valid JSON: ${error instanceof Error ? error.message : String(error)}`);
    }
    return parseStoredPlan(raw);
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
}
async function writePlanFile(filePath, plan) {
  await writeTextAtomic(filePath, JSON.stringify(plan, null, 2) + "\n");
}

// src/host/updates.ts
function numberValue2(value, label, minimum = 0, maximum = Number.POSITIVE_INFINITY) {
  const parsed = typeof value === "number" ? value : typeof value === "string" && value.trim() !== "" ? Number(value) : Number.NaN;
  if (!Number.isFinite(parsed) || parsed < minimum || parsed > maximum) {
    throw new DataFileError(`${label} must be a finite number between ${minimum} and ${maximum}`);
  }
  return parsed;
}
function stringValue2(value, label) {
  if (typeof value !== "string") throw new DataFileError(`${label} must be a string`);
  return value.trim();
}
function stringList2(value, label, allowEmpty = true) {
  if (!Array.isArray(value)) throw new DataFileError(`${label} must be an array of strings`);
  if (value.some((item) => typeof item !== "string")) {
    throw new DataFileError(`${label} must contain only strings`);
  }
  const list = value.map((item) => String(item).trim()).filter((item) => item.length > 0);
  if (!allowEmpty && list.length === 0) throw new DataFileError(`${label} cannot be empty`);
  return list;
}
function dateValue(value, today) {
  const date = stringValue2(value, "date");
  if (!isDateKey(date)) throw new DataFileError(`${date} is not a YYYY-MM-DD date`);
  if (today !== void 0 && date > today) throw new DataFileError(`date ${date} is in the future`);
  return date;
}
function hasAnyPatchField(value, fields) {
  return fields.some((field) => value[field] !== void 0);
}
function optionalNumber(input, key, label, minimum = 0, maximum = Number.POSITIVE_INFINITY) {
  if (!(key in input) || input[key] === void 0) return void 0;
  return numberValue2(input[key], label, minimum, maximum);
}
function normalizeBodyUpdate(value) {
  if (!isRecord(value)) throw new DataFileError("body update must be an object");
  const date = dateValue(value.date);
  const update = {
    date,
    ...value.weightKg === void 0 ? {} : { weightKg: numberValue2(value.weightKg, "body.weightKg", 0.01) },
    ...value.bodyFatPct === void 0 ? {} : { bodyFatPct: numberValue2(value.bodyFatPct, "body.bodyFatPct", 0, 100) },
    ...value.leanMassKg === void 0 ? {} : { leanMassKg: numberValue2(value.leanMassKg, "body.leanMassKg") }
  };
  if (!hasAnyPatchField(value, ["weightKg", "bodyFatPct", "leanMassKg"])) {
    throw new DataFileError("body update needs at least one measurement field");
  }
  return update;
}
function normalizeDietUpdate(value) {
  if (!isRecord(value)) throw new DataFileError("diet update must be an object");
  const date = dateValue(value.date);
  const update = { date };
  for (const meal of ["breakfast", "lunch", "dinner"]) {
    if (value[meal] !== void 0) {
      update[meal] = stringList2(value[meal], `diet.${meal}`);
    }
  }
  for (const [key, target] of [
    ["proteinG", "proteinG"],
    ["carbsG", "carbsG"],
    ["fatG", "fatG"],
    ["kcal", "kcal"]
  ]) {
    const parsed = optionalNumber(value, key, `diet.${key}`);
    if (parsed !== void 0) update[target] = parsed;
  }
  if (!hasAnyPatchField(value, ["breakfast", "lunch", "dinner", "proteinG", "carbsG", "fatG", "kcal"])) {
    throw new DataFileError("diet update needs at least one field besides date");
  }
  return update;
}
function normalizeWorkoutUpdate(value) {
  if (!isRecord(value)) throw new DataFileError("workout update must be an object");
  const date = dateValue(value.date);
  const update = { date };
  if (value.exercises !== void 0) update.exercises = stringList2(value.exercises, "workout.exercises");
  const kcal = optionalNumber(value, "kcal", "workout.kcal");
  if (kcal !== void 0) update.kcal = kcal;
  if (!hasAnyPatchField(value, ["exercises", "kcal"])) {
    throw new DataFileError("workout update needs at least one field besides date");
  }
  return update;
}
function normalizeChatPayload(input) {
  if (!isRecord(input)) throw new DataFileError("chat output must be a JSON object");
  const reply = stringValue2(input.reply, "reply");
  if (reply.length === 0) throw new DataFileError("reply cannot be empty");
  const arrayField = (key) => {
    const value = input[key];
    if (value === void 0) return [];
    if (!Array.isArray(value)) throw new DataFileError(`${key} must be an array`);
    return value;
  };
  return {
    reply,
    body: arrayField("body").map(normalizeBodyUpdate),
    diet: arrayField("diet").map(normalizeDietUpdate),
    workout: arrayField("workout").map(normalizeWorkoutUpdate)
  };
}
function round1(value) {
  return Math.round(value * 10) / 10;
}
function sortedBody(rows) {
  return [...rows].sort((a, b) => a.date.localeCompare(b.date));
}
function sortedHistory(rows) {
  return [...rows].sort((a, b) => b.date.localeCompare(a.date));
}
function applyChatPayload(data, payload, today) {
  for (const update of [...payload.body, ...payload.diet, ...payload.workout]) {
    if (update.date > today) throw new DataFileError(`date ${update.date} is in the future`);
  }
  const bodyMap = new Map(data.body.map((row) => [row.date, { ...row }]));
  for (const update of payload.body) {
    const existing = bodyMap.get(update.date);
    const previous = sortedBody([...bodyMap.values()]).filter((row) => row.date < update.date).at(-1);
    const base = existing ?? previous;
    const weightKg = update.weightKg ?? base?.weightKg;
    const bodyFatPct = update.bodyFatPct ?? base?.bodyFatPct;
    if (weightKg === void 0 || bodyFatPct === void 0) {
      throw new DataFileError(`body update for ${update.date} needs weightKg and bodyFatPct when no earlier body record exists`);
    }
    const leanMassKg = update.leanMassKg ?? round1(weightKg * (1 - bodyFatPct / 100));
    bodyMap.set(update.date, {
      date: update.date,
      weightKg: round1(weightKg),
      bodyFatPct: round1(bodyFatPct),
      leanMassKg: round1(leanMassKg)
    });
  }
  const dietMap = new Map(data.diet.map((row) => [row.date, { ...row }]));
  for (const update of payload.diet) {
    const existing = dietMap.get(update.date);
    const row = existing ?? {
      date: update.date,
      breakfast: [],
      lunch: [],
      dinner: [],
      proteinG: 0,
      carbsG: 0,
      fatG: 0,
      kcal: 0
    };
    if (update.breakfast !== void 0) row.breakfast = update.breakfast;
    if (update.lunch !== void 0) row.lunch = update.lunch;
    if (update.dinner !== void 0) row.dinner = update.dinner;
    if (update.proteinG !== void 0) row.proteinG = update.proteinG;
    if (update.carbsG !== void 0) row.carbsG = update.carbsG;
    if (update.fatG !== void 0) row.fatG = update.fatG;
    if (update.kcal !== void 0) row.kcal = update.kcal;
    dietMap.set(update.date, row);
  }
  const workoutMap = new Map(data.workout.map((row) => [row.date, { ...row }]));
  for (const update of payload.workout) {
    const existing = workoutMap.get(update.date);
    const row = existing ?? { date: update.date, exercises: [], kcal: 0 };
    if (update.exercises !== void 0) row.exercises = update.exercises;
    if (update.kcal !== void 0) row.kcal = update.kcal;
    workoutMap.set(update.date, row);
  }
  const next = {
    ...data,
    body: sortedBody([...bodyMap.values()]),
    diet: sortedHistory([...dietMap.values()]),
    workout: sortedHistory([...workoutMap.values()])
  };
  return {
    data: next,
    reply: payload.reply,
    changed: JSON.stringify(next) !== JSON.stringify(data)
  };
}
function normalizeGoalSettings(value) {
  if (!isRecord(value)) throw new DataFileError("goals must be an object");
  const healthNotes = value.healthNotes === void 0 ? "" : stringValue2(value.healthNotes, "goals.healthNotes");
  return {
    age: numberValue2(value.age, "goals.age"),
    heightCm: numberValue2(value.heightCm, "goals.heightCm", 0.01),
    healthNotes,
    bodyFatTargetPct: numberValue2(value.bodyFatTargetPct, "goals.bodyFatTargetPct"),
    weightTargetKg: numberValue2(value.weightTargetKg, "goals.weightTargetKg", 0.01),
    dailyWorkoutMinutes: numberValue2(value.dailyWorkoutMinutes, "goals.dailyWorkoutMinutes")
  };
}
function normalizeFocus(value) {
  if (typeof value !== "string" || !FOCUS_IDS.includes(value)) {
    throw new DataFileError("focus must be one of " + FOCUS_IDS.join(", "));
  }
  return value;
}
function normalizeDietRecordInput(value) {
  if (!isRecord(value)) throw new DataFileError("diet patch must be an object");
  return {
    breakfast: stringList2(value.breakfast, "diet.breakfast"),
    lunch: stringList2(value.lunch, "diet.lunch"),
    dinner: stringList2(value.dinner, "diet.dinner"),
    protein: numberValue2(value.protein, "diet.protein"),
    carbs: numberValue2(value.carbs, "diet.carbs"),
    fat: numberValue2(value.fat, "diet.fat"),
    energy: numberValue2(value.energy, "diet.energy")
  };
}
function normalizeWorkoutRecordInput(value) {
  if (!isRecord(value)) throw new DataFileError("workout patch must be an object");
  return {
    exercises: stringList2(value.exercises, "workout.exercises"),
    kcal: numberValue2(value.kcal, "workout.kcal")
  };
}

// src/host/service.ts
var BRUCE_ROUTE_PATHS = {
  state: "/api/bruce/state",
  plan: "/api/bruce/plan/update",
  chat: "/api/bruce/chat",
  settings: "/api/bruce/settings",
  record: "/api/bruce/record"
};
var NO_UPDATE_RATIONALE = "\u6CA1\u6709\u6570\u636E\u66F4\u65B0\uFF0C\u8FD9\u5C31\u662F\u4ECA\u5929\u7684\u8BA1\u5212\u3002";
var RequestError = class extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
    this.name = "RequestError";
  }
  status;
};
function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store"
    }
  });
}
function errorResponse(error) {
  let status = 500;
  if (error instanceof RequestError) status = error.status;
  else if (error instanceof DataFileError) status = 422;
  const message = error instanceof Error ? error.message : "Unknown error";
  if (status >= 500) console.error("[bruce] request failed", error);
  return jsonResponse(
    { error: { code: status === 500 ? "internal-error" : "request-error", message } },
    status
  );
}
async function readJsonBody(request) {
  const text = await request.text();
  if (text.length > 1e6) throw new RequestError(413, "\u8BF7\u6C42\u5185\u5BB9\u8FC7\u5927");
  if (text.trim().length === 0) throw new RequestError(400, "\u8BF7\u6C42\u5185\u5BB9\u4E3A\u7A7A");
  try {
    return JSON.parse(text);
  } catch {
    throw new RequestError(400, "\u8BF7\u6C42\u5185\u5BB9\u4E0D\u662F\u6709\u6548\u7684 JSON");
  }
}
function chatRequestFrom(value) {
  if (!isRecord(value)) throw new RequestError(400, "\u8BF7\u6C42\u5185\u5BB9\u5FC5\u987B\u662F\u5BF9\u8C61");
  if (typeof value.text !== "string" || value.text.trim().length === 0) {
    throw new RequestError(400, "\u6D88\u606F\u5185\u5BB9\u4E0D\u80FD\u4E3A\u7A7A");
  }
  const text = value.text.trim();
  if (text.length > 6e3) throw new RequestError(400, "\u6D88\u606F\u5185\u5BB9\u8FC7\u957F");
  const history = [];
  if (value.history !== void 0) {
    if (!Array.isArray(value.history)) throw new RequestError(400, "history \u5FC5\u987B\u662F\u6570\u7EC4");
    for (const item of value.history.slice(-30)) {
      if (!isRecord(item)) continue;
      if (item.role !== "user" && item.role !== "assistant" || typeof item.text !== "string") continue;
      if (item.text.trim().length === 0) continue;
      history.push({ role: item.role, text: item.text.slice(0, 4e3) });
    }
  }
  return { text, history };
}
function createExclusive() {
  let chain = Promise.resolve();
  return (work) => {
    const result = chain.then(work, work);
    chain = result.then(
      () => void 0,
      () => void 0
    );
    return result;
  };
}
function resolveDataDirectory(explicit) {
  if (explicit !== void 0 && explicit.trim().length > 0) return path2.resolve(explicit);
  const candidates = [];
  if (process.env.BRUCE_DATA_DIR) candidates.push(process.env.BRUCE_DATA_DIR);
  let cursor = path2.dirname(fileURLToPath(import.meta.url));
  for (let level = 0; level < 5; level++) {
    candidates.push(path2.join(cursor, "data"));
    cursor = path2.dirname(cursor);
  }
  candidates.push(path2.join(process.cwd(), "data"));
  for (const candidate of candidates) {
    if (existsSync(path2.join(candidate, "data.json"))) return candidate;
  }
  throw new Error("Bruce: cannot find data/data.json; set BRUCE_DATA_DIR or place the data directory beside the plugin");
}
function pathsFor(dataDir) {
  return {
    data: path2.join(dataDir, "data.json"),
    plan: path2.join(dataDir, "plan.json")
  };
}
async function loadPair(paths) {
  const today = todayKey();
  const [data, plan] = await Promise.all([readDataFile(paths.data), readPlanFile(paths.plan)]);
  return { data, plan, today };
}
async function stateResponse(paths) {
  try {
    const { data, plan, today } = await loadPair(paths);
    const body = { state: toWireSnapshot(data, plan, today) };
    return jsonResponse(body);
  } catch (error) {
    return errorResponse(error);
  }
}
function applyGoalPatch(data, value) {
  if (value.goals === void 0 && value.focus === void 0) {
    throw new RequestError(400, "\u9700\u8981\u63D0\u4F9B goals \u6216 focus");
  }
  let goals = data.goals;
  if (value.goals !== void 0) {
    const patch = normalizeGoalSettings(value.goals);
    goals = { ...goals, ...patch, focus: goals.focus };
  }
  if (value.focus !== void 0) {
    goals = { ...goals, focus: normalizeFocus(value.focus) };
  }
  return { ...data, goals };
}
function applyRecordPatch(data, value) {
  if (typeof value.date !== "string" || !isDateKey(value.date)) {
    throw new RequestError(400, "date \u5FC5\u987B\u662F YYYY-MM-DD");
  }
  if (value.kind !== "diet" && value.kind !== "workout") {
    throw new RequestError(400, "kind \u5FC5\u987B\u662F diet \u6216 workout");
  }
  const date = value.date;
  if (value.kind === "diet") {
    const patch2 = normalizeDietRecordInput(value.patch);
    const index2 = data.diet.findIndex((row) => row.date === date);
    if (index2 < 0) throw new RequestError(404, "\u627E\u4E0D\u5230\u8FD9\u4E00\u5929\u7684\u996E\u98DF\u8BB0\u5F55");
    const rows2 = [...data.diet];
    rows2[index2] = {
      date,
      breakfast: patch2.breakfast,
      lunch: patch2.lunch,
      dinner: patch2.dinner,
      proteinG: patch2.protein,
      carbsG: patch2.carbs,
      fatG: patch2.fat,
      kcal: patch2.energy
    };
    return { ...data, diet: rows2 };
  }
  const patch = normalizeWorkoutRecordInput(value.patch);
  const index = data.workout.findIndex((row) => row.date === date);
  if (index < 0) throw new RequestError(404, "\u627E\u4E0D\u5230\u8FD9\u4E00\u5929\u7684\u8FD0\u52A8\u8BB0\u5F55");
  const rows = [...data.workout];
  rows[index] = { date, exercises: patch.exercises, kcal: patch.kcal };
  return { ...data, workout: rows };
}
function makeRoutes(ctx, paths) {
  const exclusive = createExclusive();
  const getState = {
    path: BRUCE_ROUTE_PATHS.state,
    methods: ["GET"],
    requestBody: "buffered",
    fetch: () => stateResponse(paths)
  };
  const updatePlan = {
    path: BRUCE_ROUTE_PATHS.plan,
    methods: ["POST"],
    requestBody: "buffered",
    fetch: () => exclusive(async () => {
      try {
        const { data, plan, today } = await loadPair(paths);
        const hash = planFingerprint(data, today);
        if (plan !== null && plan.date === today && plan.hash === hash) {
          const nextPlan2 = { ...plan, rationale: NO_UPDATE_RATIONALE };
          await writePlanFile(paths.plan, nextPlan2);
          const body2 = {
            state: toWireSnapshot(data, nextPlan2, today),
            updated: false
          };
          return jsonResponse(body2);
        }
        const prompt = buildPlanPrompt(data, today);
        const generated = await requestJson(
          ctx,
          prompt.system,
          [{ role: "user", text: prompt.user }],
          normalizePlanPayload,
          { maxTokens: 6e3 }
        );
        const nextPlan = { v: 1, date: today, hash, ...generated };
        await writePlanFile(paths.plan, nextPlan);
        const body = {
          state: toWireSnapshot(data, nextPlan, today),
          updated: true
        };
        return jsonResponse(body);
      } catch (error) {
        return errorResponse(error);
      }
    })
  };
  const chat = {
    path: BRUCE_ROUTE_PATHS.chat,
    methods: ["POST"],
    requestBody: "buffered",
    fetch: async (request) => {
      try {
        const { text, history } = chatRequestFrom(await readJsonBody(request));
        return await exclusive(async () => {
          try {
            const { data, plan, today } = await loadPair(paths);
            const prompt = buildChatPrompt(data, today, history, text);
            const applied = await requestJson(
              ctx,
              prompt.system,
              [{ role: "user", text: prompt.user }],
              (value) => applyChatPayload(data, normalizeChatPayload(value), today),
              { maxTokens: 3e3 }
            );
            if (applied.changed) await writeDataFile(paths.data, applied.data);
            const body = {
              state: toWireSnapshot(applied.data, plan, today),
              reply: applied.reply,
              changed: applied.changed
            };
            return jsonResponse(body);
          } catch (error) {
            return errorResponse(error);
          }
        });
      } catch (error) {
        return errorResponse(error);
      }
    }
  };
  const settings = {
    path: BRUCE_ROUTE_PATHS.settings,
    methods: ["POST"],
    requestBody: "buffered",
    fetch: (request) => exclusive(async () => {
      try {
        const value = await readJsonBody(request);
        if (!isRecord(value)) throw new RequestError(400, "\u8BF7\u6C42\u5185\u5BB9\u5FC5\u987B\u662F\u5BF9\u8C61");
        const { data, plan, today } = await loadPair(paths);
        const changed = applyGoalPatch(data, value);
        await writeDataFile(paths.data, changed);
        const body = { state: toWireSnapshot(changed, plan, today) };
        return jsonResponse(body);
      } catch (error) {
        return errorResponse(error);
      }
    })
  };
  const record = {
    path: BRUCE_ROUTE_PATHS.record,
    methods: ["POST"],
    requestBody: "buffered",
    fetch: (request) => exclusive(async () => {
      try {
        const value = await readJsonBody(request);
        if (!isRecord(value)) throw new RequestError(400, "\u8BF7\u6C42\u5185\u5BB9\u5FC5\u987B\u662F\u5BF9\u8C61");
        const { data, plan, today } = await loadPair(paths);
        const changed = applyRecordPatch(data, value);
        await writeDataFile(paths.data, changed);
        const body = { state: toWireSnapshot(changed, plan, today) };
        return jsonResponse(body);
      } catch (error) {
        return errorResponse(error);
      }
    })
  };
  return [getState, updatePlan, chat, settings, record];
}
function registerBruceRoutes(ctx, dataDir) {
  const directory = resolveDataDirectory(dataDir);
  const paths = pathsFor(directory);
  const routes = makeRoutes(ctx, paths);
  for (const route of routes) {
    ctx.effect(() => ctx.connection.fetch.register(route), `bruce: ${route.path}`);
  }
}

// src/index.ts
var inject = ["connection", "llm", "agentDefaultModel"];
function apply(ctx, config) {
  registerBruceRoutes(ctx, config?.dataDir);
}
export {
  apply,
  inject
};
