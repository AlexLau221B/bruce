# Bruce data

## Files

- `template.json` — the placeholder-only **shape template**. It is never
  modified by the app.
- `data.json` — the live history file. It uses the same shape as the template
  (plus its own real values) and is what the Host reads and writes. After the
  integration sample was cleared it contains only header rows plus the blank
  `goals` defaults (zeros, empty health notes, `focus: "none"`). Each data row
  is written on its own line.
- `plan.json` — Host-managed current-plan state, created after the first
  successful plan update. It holds the plan date, an input fingerprint, the
  rationale, three meals, and the workout plan. It is not part of the shape
  template.

`template.json` is the **shape template** for Bruce's JSON history — not a data
file. Its single data row per table contains placeholder tokens such as
`<YYYY-MM-DD>` and `<number>`, not real measurements. It defines the structure
for the actual history file. It contains the
three dated tables the UI reads — body metrics, diet history, and workout
history — plus a dateless singleton `goals` object for the baseline and
targets shown in the **目标和计划** tab.

The JSON is deliberately table-shaped to keep the file cheap to send to an
LLM on every read:

- each dated section is an array of rows;
- the **first row is the column header**, and every following row is data in
  the same column order;
- field names and units are written once (in the header), not on every record;
- there is no prose, `description`, or other metadata in the JSON — the
  explanations live in this README.

`"v": 1` is the template version. When filling a data file from it, replace
the placeholder tokens: `<YYYY-MM-DD>` with a local date, `<number>` with a
number, `<text>` with free text, `<food>` with a food item, and `<exercise>`
with an exercise (see the format below). A day without a particular kind of
record simply has no row in that table (no null placeholders); append more data
rows as needed. Do not copy the placeholder row into the history file.

`goals` is **one plain object, not a list**: it has no date or time field and
describes the current target and baseline settings, not history. There is
always exactly one current setting; edit its fields in place and never append
another goals item.

## body

Columns: `date`, `weightKg`, `bodyFatPct`, `leanMassKg`

- `weightKg` — body weight in kg.
- `bodyFatPct` — body fat percentage (0–100).
- `leanMassKg` — lean body mass in kg.

## diet

Columns: `date`, `breakfast`, `lunch`, `dinner`, `proteinG`, `carbsG`, `fatG`,
`kcal`

- `breakfast`, `lunch`, `dinner` — arrays of food/meal item strings.
- `proteinG`, `carbsG`, `fatG` — estimated daily totals in grams.
- `kcal` — estimated total daily energy in kcal.

## workout

Columns: `date`, `exercises`, `kcal`

- `exercises` — array of strings. Each string is one exercise in the form
  `动作 组×次` (for example `深蹲 4×10`) or a distance form (for example
  `慢跑 5km`).
- `kcal` — estimated total energy burned in kcal.

## goals

Object fields: `age`, `heightCm`, `healthNotes`, `bodyFatTargetPct`,
`weightTargetKg`, `dailyWorkoutMinutes`, `focus`

- `age` — age in years.
- `heightCm` — height in cm.
- `healthNotes` — free-text health/medication notes.
- `bodyFatTargetPct` — target body fat percentage (0–100).
- `weightTargetKg` — target weight in kg.
- `dailyWorkoutMinutes` — daily workout duration target in minutes.
- `focus` — the Recent focus selection: one of `chest`, `back`, `shoulders`,
  `arms`, `core`, `glutes`, `legs`, `full`, `none`.

When sending this JSON to an LLM, use `JSON.stringify` on the parsed value so
the already-compact file stays compact.

## Plan update rules

The Host uses the local date in `Asia/Shanghai`. A plan update compares the
stored plan's `date` and `hash` with today's date and a fingerprint of the
input set: the last seven days (today inclusive) of diet/workout records,
current focus, and the current goals/baseline object. A new day or a changed
fingerprint calls the LLM; otherwise the existing plan is kept and the
rationale is replaced with “没有数据更新，这就是今天的计划。”. Body history
is not part of the plan fingerprint (it still updates the body charts).

Chat updates read the last 30 days of diet/workout and recent body records,
then return only changed rows. They are merged by date with `data.json`. After
a successful chat update the UI snapshot is returned and the three body charts
and both history tables re-read that snapshot.
