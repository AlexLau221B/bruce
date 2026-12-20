# Bruce

Bruce is a daily health dashboard that lives in the Harness Web UI. Open it from the **Bruce** entry in the left sidebar.

## The five tabs

1. **今日计划** — a short "why this plan" card based on the last seven days, then today's meal plan (breakfast, lunch, dinner) and workout plan (focus area, exercises, sets × reps, notes).
2. **身体数据** — three weekly charts for weight, body fat percentage, and lean body mass, with a 12 / 26 / 52-week range.
3. **饮食记录** — a date-sorted table with separate breakfast, lunch, and dinner columns plus estimated protein, carbs, fat, and energy. Filter by 15 days, 1 month, 3 months, 6 months, or 1 year.
4. **运动记录** — a date-sorted table of daily workouts and estimated energy burned, using the same ranges. Rows can be edited by hand from the pencil button, for example to enter an Apple Watch reading.
5. **目标和计划** — baseline data (age, height, health/medication notes), targets (body fat, weight, daily workout minutes), and the **Recent focus** dropdown.

A message composer stays at the bottom of the page on every tab.

Hover a chart point (or focus the chart and use the arrow keys) to read its weekly value.
Long history ranges scroll inside their table card with the column header kept in view.
The **Recent focus** dropdown now lives in the **目标和计划** tab and is stored in the live JSON data with the rest of the goals.
The **更新今日计划** button calls the Host: it generates a new plan when the date, last-7-day diet/workout records, focus, or goals changed; otherwise it keeps the plan and puts “没有数据更新，这就是今天的计划。” in the rationale box.

## Backend and data

- The live history is [../data/data.json](../data/data.json), with the same shape as the placeholder-only [../data/template.json](../data/template.json). The Host owns reads/writes; manual edits, goal/focus changes, and composer updates all persist there.
- The generated current plan is kept in `../data/plan.json`: date, input fingerprint, rationale, three meals, and workout. The fingerprint lets repeated clicks skip the LLM when inputs are unchanged.
- **Send** calls the Host route with the message and the page's conversation history. The LLM interprets “today / yesterday / the day before” and partial follow-ups, returns only changed rows, and the Host validates and merges them by date. Each response carries a fresh snapshot, so all three body charts, diet history, and workout history re-read it immediately.
- Plan context is the last 7 days of diet/workout plus recent focus and goals/baseline; chat context adds the last 30 days of diet/workout, recent body records, and the conversation. These windows keep prompts bounded.
- There is no automatic background refresh: the plan updates when the button is pressed. The conversation is kept in the composer component only; records live in JSON.
- The integration seed data was cleared: `data.json` now has only header rows and blank goal defaults. Sample fixtures remain only for tests. When the Host cannot be reached, the page shows a load error with Retry instead of falling back to sample records.

## Architecture

The source is TypeScript and organised by responsibility:

```
src/
  client/
    index.tsx            DSH Client entry — locale + slot registration
    dsh.ts               the small DSH Client context contract Bruce uses
    domain/              types, dates, formatting, selectors, API client, snapshot hydration
    i18n/                zh / en dictionaries; MessageKey is derived from zh
    ui/                  React TSX components + scoped CSS string
  host/                  JSON parser/store, prompts, LLM calls, updates, Host routes
  index.ts               Host entry (inject + route registration)
scripts/build.mjs        esbuild → client.js (DSH module factory) + index.js
scripts/package-plugin.mjs  validate, build, and pack a DSH plugin tarball
test/                    domain, SSR UI, and built-bundle tests
```

- `domain/types.ts` is the UI view model (`BruceState`). The deterministic sample fixture lives in `test/sampleData.ts` and is used only by tests.
- The live data path is Host-owned: `BrucePage` holds `BruceState | null`, loads `/api/bruce/state`, calls Host routes for plan updates, chat, settings, and manual record edits, then replaces state from every returned snapshot.
- Tabs receive a typed slice of state and callbacks; they do not own records. View state (tab, range, dialog target) stays in `BrucePage`; the composer owns its transient conversation.
- Translation keys come from `MessageKey = keyof typeof zh`; the English dictionary is checked against it at compile time.
- The browser runtime is the generated `client.js` at the package root (edit `src/`, not the generated bundle). It is bundled to DSH's `window.__ModuleLoader__.load({ id, factory(require) })` shape with React supplied by DSH. The package exports point there.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the data-flow, Host routes, plan fingerprint, and LLM/update contracts.
The combined body / diet / workout / goals template lives in the workspace at
[../data/template.json](../data/template.json): a compact table-shaped shape template with header rows and placeholder tokens (not sample records).
`data/README.md` documents its columns and units.

## Development

```sh
pnpm install
pnpm build       # src → client.js + index.js (esbuild)
pnpm typecheck   # tsc --noEmit
pnpm test        # node:test via tsx: domain, Host logic/routes, SSR UI, built bundle
```

`client.js` and `index.js` are generated at the package root; DSH loads them via `exports["./client"]` and `exports["."]`. Edit only `src/`.

## Packaging as a DeepSeek Harness plugin

```sh
pnpm run pack:plugin
# → release/bruce-0.2.0.tgz
#   release/bruce-0.2.0.tgz.sha256
```

The packaging tool (`scripts/package-plugin.mjs`) validates the DSH bundle
manifest and exports, rebuilds the current client/host bundles, packs them with
`pnpm pack`, checks that all exported files (including locales and icon), the
bundle patch, and `package.json` are in the tarball, refuses to ship `data/`, and writes a SHA-256
checksum.

Install the tarball directly without unpacking:

```sh
dsh plugin --profile <profile> add /absolute/path/to/bruce-0.2.0.tgz
```

The same tarball is accepted by DeepSeek Harness's plugin manager. Use
`pnpm run pack:plugin --out <file.tgz>` for another output path or
`--no-build` to pack the existing client/host bundles.
`engines.dsh` is set to `^0.3.0-rc.4`, matching the DSH version this plugin was
built against.
