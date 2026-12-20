# Bruce architecture

Bruce is a DSH Client + Host plugin. The Host owns the JSON data, the LLM calls,
and the authenticated routes; the Client renders one typed snapshot and sends
actions back to the Host.

## The flow

```
composer send ──POST /api/bruce/chat──▶ Host LLM (records) ─▶ validate + merge
                                                            └─▶ data.json
Today button ──POST /api/bruce/plan/update──▶ fingerprint check
                                                ├─ unchanged: plan + plugin note
                                                └─ changed: plan LLM ─▶ plan.json
                                                               │
Host response: WireSnapshot (dates as YYYY-MM-DD) ◀────────────┘
        ↓ hydrateSnapshot
BruceState (Date objects) → Today / Body / Diet / Workout / Goals tabs
```

The snapshot is the UI source of truth. After every successful Host call the
Client replaces its state from the returned snapshot; components do not hold a
second copy of records.

## Data files (workspace `data/`)

- `template.json` — placeholder-only shape template. Never written by the app.
  The three dated tables are row arrays whose first row is the column header.
  `goals` is one singleton object without a date/time field.
- `data.json` — the live history, using the template's shape. The UI sample
  snapshot was cleared after integration: only header rows plus
  blank `goals` defaults remain. Sections: `v`, `body`, `diet`, `workout`,
  `goals` (including `focus`). Host writes one header/data row per line.
- `plan.json` — Host-managed state for the **current** generated plan. It is
  not part of the shape template: `v`, `date`, `hash`, `rationale`, `meals` (3
  `MealPlan` objects), `workout` (`WorkoutPlan`). Created after the first
  successful plan update.

`data/README.md` is the field/unit reference. The data directory is discovered
from `BRUCE_DATA_DIR`, then by walking up from the plugin file looking for
`data/data.json`.

## Host layers

### `host/data.ts` — parser, shape, fingerprint, normalization

- Parses `data.json` by its header rows into typed rows; validates dates,
  numbers, strings, and goal fields. Outputs body ascending; diet/workout
  descending (the UI's table order).
- Serializes back to the table layout with the header once and one row per
  line (nested arrays inside a row stay compact).
- `planFingerprint(data, today)` is a SHA-256 of the exact plan inputs:
  date + the last 7 days (today inclusive) of diet/workout + `goals` (including
  focus). Body history is deliberately not a plan input.
- `normalizePlanPayload` validates the plan LLM response and normalizes meal
  order; `toWireSnapshot` maps rows to the JSON-safe Client contract.

### `host/store.ts`

Reads and atomically writes (`temp` + rename) `data.json` and `plan.json`.
Missing `plan.json` is treated as “no plan yet”.

### `host/prompts.ts`

- Plan prompt: last 7 days of diet/workout (as compact table arrays), focus
  label, and baseline/goals. The output contract is
  `{ rationale, meals, workout }` and the rationale is requested in 1–2 Chinese
  sentences.
- Chat prompt: today plus resolved today/yesterday/day-before dates, goals and
  focus, last 30 days of diet/workout, the latest 12 body records, and the
  page's conversation history rendered into one user message. Older chat turns
  are never sent as bare assistant messages; the Host only sends request-only
  user content, which keeps the DSH LLM boundary valid.
- The response contract is `{ reply, body, diet, workout }` with only changed
  dates. Nested arrays (meals/exercises) are full replacements; omitted fields
  keep existing values. This supports supplements arriving in later messages.

### `host/llm.ts`

`ctx.llm.stream({ provider, model, reasoningEffort, system, messages, maxTokens,
temperature, signal })` is the single model-call path. Provider/model come from
`ctx.agentDefaultModel.currentSelection()`. Auxiliary calls pick the model's
low effort (or its `off`/default fallback) through `resolveModelInfo`, not the
interactive default `max`: reasoning tokens count against `maxTokens`, and a
max-effort plan call used up the whole budget before producing JSON. The helper collects text deltas,
handles the terminal finish, enforces a 75-second timeout, extracts one JSON
object, and retries once with specific validation feedback when the response is
not valid JSON/shape. It sends only user-role request messages.

### `host/updates.ts`

Pure validators and merge functions:

- chat payload → typed partial body/diet/workout rows; rejects future dates;
  merges by date without touching unrelated rows; computes missing lean mass
  from weight/body-fat when necessary.
- goals form validation, focus validation, manual diet/workout patch validation.

### `host/service.ts` and `src/index.ts`

`export const inject = ['connection', 'llm', 'agentDefaultModel']`, `apply`
registers five authenticated routes through `ctx.connection.fetch.register`:

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/bruce/state` | load the snapshot |
| POST | `/api/bruce/plan/update` | check fingerprint, maybe call the plan LLM |
| POST | `/api/bruce/chat` | interpret a message and merge data |
| POST | `/api/bruce/settings` | save goals and/or focus |
| POST | `/api/bruce/record` | manual diet/workout row edit |

Mutating routes share one promise queue, so file reads/modifies/writes do not
interleave. Every route returns `{ state }` (plus `updated` for plan or `reply`
and `changed` for chat); errors return JSON with a readable `message`.

Plan-update decision: if a stored plan exists for today's Asia/Shanghai date and
its fingerprint equals the current fingerprint, the LLM is not called; the
stored plan stays and the rationale becomes exactly
`没有数据更新，这就是今天的计划。`. Otherwise (new date, no plan, last-7-day
data changed, focus changed, or goals/baseline changed) the plan LLM runs and
writes a fresh `plan.json`. Body changes update only the body charts; they do
not invalidate the plan.

## Client layers

### `domain/`

- `types.ts` — `BruceState` and its row types. `DietRecord.breakfast/lunch/dinner`
  and `WorkoutRecord.exercises` are `string[]`, matching the template; `today`
  is nullable until the first plan.
- `date.ts`, `format.ts`, `selectors.ts`, `chart.ts`, `nutrition.ts` — local
  date math (now with `parseLocalDate`), display formatting, range filtering,
  chart scale, and 4/4/9 kcal math.
- `snapshot.ts` — converts the WireSnapshot's date strings into local `Date`s.
- `bruceApi.ts` — typed `fetch` wrappers for the five Host routes with readable
  errors.

### Client state

`BrucePage` holds `BruceState | null` with `useState`. Null means the initial
Host snapshot is still loading (or loading failed, shown with Retry). Every
successful Host response is passed through `hydrateSnapshot` and installed as
the new state; there is no second local mutation reducer. The optional
`initial` prop is a test seam only.

`test/sampleData.ts` is the deterministic sample-state fixture used by tests.

### `ui/`

- `BrucePage` loads `/api/bruce/state` on mount with a loading card and Retry
  error card. It owns tab/range/dialog state, calls the Host for every action,
  and replaces state from every response. Local transient notice covers manual
  edit/settings failures.
- `TodayTab` renders the dynamic rationale + derived 7-day stats, three meal
  cards, and workout plan. Its **更新今日计划** button awaits the Host; while
  pending it is disabled and shows “更新中…”. A null plan shows the no-plan
  explanation instead of fabricated meals.
- `BodyTab` renders three `SparkChart`s. Charts have pointer/keyboard
  inspection, an SR-only value list, and an `aria-live` current value.
- `DietHistoryTab` / `WorkoutHistoryTab` render date-filtered tables; meal lists
  and exercise lists are joined for display.
- `GoalsTab` owns the baseline/goal form (age, height, health/medication notes,
  body-fat target, weight target, daily workout target) and the moved
  **Recent focus** dropdown. Saving goals awaits the Host and reports success
  or failure.
- `RecordDialog` emits typed full diet/workout patches; `BrucePage` sends them
  to `/api/bruce/record`.
- `Composer` owns its transient chat log (cleared on reload). It sends text plus
  prior turns to `/api/bruce/chat`, shows a thinking bubble, appends the returned
  reply, and excludes error bubbles from later history.
- `styles.ts` — one scoped CSS string; colors use DSH theme tokens.
- `i18n/` — `zh.ts` is the key-set source (`MessageKey`); `en.ts` is checked
  against it at compile time.

### DSH seams

- `client/index.tsx` registers the main panel (`key: 'bruce'`), the sidebar icon,
  and the `bruce` locale namespace.
- The Host `src/index.ts` exports `inject` and registers routes with
  `ctx.effect(() => ctx.connection.fetch.register(route))`. Those routes sit
  under DSH's authenticated `/api` connection handler.

## Build boundary

`scripts/build.mjs` bundles `src/client/index.tsx` to CommonJS and wraps it in
`window.__ModuleLoader__.load({ id, factory(require) { ... } })`, with React
external. `index.js` is the bundled ESM Host entry (Node built-ins only). Both
are generated at the package root and are covered by `pnpm typecheck` and the
test suite (domain, Host data/LLM-contract/routes, SSR UI, built bundle).

`scripts/package-plugin.mjs` (`pnpm run pack:plugin`) is the distribution tool.
It validates `package.json` as a DSH bundle/client manifest, runs the build,
calls `pnpm pack --json`, verifies every export/patch/locale/icon is present in
the tarball and refuses `data/`, then writes the `.tgz` plus a `.sha256` file.
`engines.dsh` is pinned to the current installation range (`^0.3.0-rc.4`).
Packages are installed from the tarball directly with DSH's plugin manager;
unpacking is not required.

## Known limits in this phase

- Conversation text is component-memory only; `data.json` and `plan.json` are
  the persisted state.
- Chat context covers the most recent 30 days of diet/workout + latest 12 body
  records. Older dates are not sent; the prompt tells the model to ask rather
  than invent them.
- Plan refresh is user-driven (the Today button). There is no background
  scheduler; the fingerprint is the single source of the “new day / data
  changed / goals changed” decision.
