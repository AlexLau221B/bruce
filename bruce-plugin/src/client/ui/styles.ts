/** Scoped UI styles. Every color is a host theme token or a chart-palette variable. */
export const styles = `
.bruce-page {
  --br-blue: #3464c4;
  --br-amber: #9a6500;
  --br-green: #257a57;
  --br-violet: #6b4fbb;
  --br-surface: color-mix(in srgb, var(--dsw-alias-label-primary) 3%, var(--dsw-alias-bg-base));
  --br-surface-strong: color-mix(in srgb, var(--dsw-alias-label-primary) 6%, var(--dsw-alias-bg-base));
  position: relative;
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  min-height: 0;
  overflow: hidden;
  color: var(--dsw-alias-label-primary);
  background: var(--dsw-alias-bg-base);
  font-size: 14px;
  line-height: 1.55;
}
body[data-ds-dark-theme] .bruce-page {
  --br-blue: #7ea6ff;
  --br-amber: #e6b054;
  --br-green: #73c9a0;
  --br-violet: #b0a4ff;
}
.bruce-page *,
.bruce-page *::before,
.bruce-page *::after { box-sizing: border-box; }
.bruce-scroll { flex: 1 1 auto; min-height: 0; overflow-y: auto; scrollbar-gutter: stable; }
.bruce-inner { width: 100%; max-width: 1120px; margin: 0 auto; padding: 0 clamp(20px, 4vw, 44px) 28px; }
.bruce-header { display: flex; align-items: flex-start; justify-content: space-between; gap: 20px; padding-top: calc(28px + var(--dsh-frame-top-clearance, 0px)); padding-bottom: 16px; }
.bruce-identity { display: flex; align-items: center; gap: 12px; min-width: 0; }
.bruce-brandmark { flex: none; width: 42px; height: 42px; border-radius: 13px; display: flex; align-items: center; justify-content: center; background: color-mix(in srgb, var(--br-green) 14%, var(--dsw-alias-bg-base)); }
.bruce-title { margin: 0; font-size: 22px; line-height: 28px; font-weight: 600; letter-spacing: -0.02em; }
.bruce-tagline { margin: 2px 0 0; font-size: 12.5px; line-height: 18px; color: var(--dsw-alias-label-secondary); }
.bruce-header-meta { display: flex; align-items: center; justify-content: flex-end; flex-wrap: wrap; gap: 10px; padding-top: 2px; }
.bruce-focus { display: inline-flex; align-items: center; gap: 8px; min-width: 0; }
.bruce-focus-label { font-size: 11.5px; color: var(--dsw-alias-label-secondary); white-space: nowrap; }
.bruce-focus-control { position: relative; display: inline-flex; align-items: center; }
.bruce-focus-select { appearance: none; -webkit-appearance: none; height: 30px; max-width: 160px; padding: 0 28px 0 10px; border: 1px solid var(--dsw-alias-border-l2); border-radius: 9px; background: var(--br-surface); color: var(--dsw-alias-label-primary); font: inherit; font-size: 12.5px; font-weight: 500; cursor: pointer; text-overflow: ellipsis; }
.bruce-focus-select:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 2px; }
.bruce-focus-control > svg { position: absolute; right: 8px; pointer-events: none; color: var(--dsw-alias-label-secondary); }
@media (hover: hover) {
  .bruce-focus-select:hover { background: var(--br-surface-strong); }
}
.bruce-preview-pill { display: inline-flex; align-items: center; height: 22px; padding: 0 9px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 999px; background: var(--br-surface); color: var(--dsw-alias-label-secondary); font-size: 11.5px; white-space: nowrap; }
.bruce-date { font-size: 13px; color: var(--dsw-alias-label-secondary); white-space: nowrap; font-variant-numeric: tabular-nums; }

.bruce-tabbar { position: sticky; top: calc(var(--dsh-frame-top-clearance, 0px) + 4px); z-index: 30; padding: 3px 0 12px; background: var(--dsw-alias-bg-base); }
.bruce-tabs { display: flex; flex-wrap: wrap; gap: 4px; width: fit-content; max-width: 100%; padding: 4px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 14px; background: var(--br-surface); }
.bruce-tab { display: inline-flex; align-items: center; gap: 7px; height: 34px; padding: 0 13px; border: 0; border-radius: 10px; background: transparent; color: var(--dsw-alias-label-secondary); font: inherit; font-size: 13px; font-weight: 500; line-height: 1; white-space: nowrap; cursor: pointer; }
.bruce-tab:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 2px; }
.bruce-tab[aria-selected="true"] { background: var(--dsw-alias-brand-primary); color: var(--dsw-alias-bg-base); }
@media (hover: hover) {
  .bruce-tab:hover:not([aria-selected="true"]) { background: color-mix(in srgb, var(--dsw-alias-label-primary) 6%, transparent); color: var(--dsw-alias-label-primary); }
}
.bruce-content { padding-top: 4px; padding-bottom: 16px; }
.bruce-section-head { display: flex; align-items: baseline; justify-content: space-between; gap: 16px; margin: 22px 0 12px; }
.bruce-section-head:first-child { margin-top: 2px; }
.bruce-h2 { margin: 0; font-size: 16px; line-height: 24px; font-weight: 600; letter-spacing: -0.01em; }
.bruce-sub { margin: 4px 0 0; font-size: 12.5px; line-height: 19px; color: var(--dsw-alias-label-secondary); }
.bruce-meta { font-size: 12.5px; color: var(--dsw-alias-label-secondary); white-space: nowrap; }
.bruce-eyebrow { font-size: 11.5px; line-height: 16px; color: var(--dsw-alias-label-secondary); }
.bruce-footnote { margin: 12px 0 0; font-size: 11.5px; line-height: 18px; color: var(--dsw-alias-label-secondary); }
.bruce-empty-state { margin: 0; padding: 30px 20px; border: 1px dashed var(--dsw-alias-border-l2); border-radius: 16px; text-align: center; font-size: 13px; line-height: 1.65; color: var(--dsw-alias-label-secondary); }
.bruce-empty-cell { padding: 24px 16px !important; text-align: center; font-size: 12.5px; color: var(--dsw-alias-label-secondary); }
.bruce-chip { display: inline-flex; align-items: center; gap: 5px; height: 24px; padding: 0 9px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 999px; background: var(--br-surface-strong); color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 1; white-space: nowrap; }
.bruce-sr { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }

.bruce-meals { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
.bruce-meal-card { --meal-color: var(--br-green); position: relative; display: flex; flex-direction: column; gap: 10px; min-width: 0; padding: 16px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 16px; overflow: hidden; background: radial-gradient(140% 95% at 100% 0%, color-mix(in srgb, var(--meal-color) 13%, transparent), transparent 56%), var(--br-surface); }
.bruce-meal-head { display: flex; align-items: flex-start; gap: 10px; }
.bruce-meal-icon { flex: none; display: grid; place-items: center; width: 34px; height: 34px; border-radius: 11px; color: var(--meal-color); background: color-mix(in srgb, var(--meal-color) 13%, transparent); }
.bruce-meal-name { font-size: 15px; line-height: 20px; font-weight: 600; }
.bruce-meal-time { margin-top: 1px; font-size: 11.5px; line-height: 16px; color: var(--dsw-alias-label-secondary); font-variant-numeric: tabular-nums; }
.bruce-meal-kcal { margin-left: auto; text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
.bruce-kcal-num { font-size: 15px; line-height: 20px; font-weight: 600; }
.bruce-kcal-unit { font-size: 11px; color: var(--dsw-alias-label-secondary); }
.bruce-meal-items { display: flex; flex-direction: column; gap: 6px; margin: 0; padding: 0; list-style: none; }
.bruce-meal-item { position: relative; padding-left: 12px; font-size: 13px; line-height: 1.55; color: var(--dsw-alias-label-primary); }
.bruce-meal-item::before { content: ''; position: absolute; top: 8px; left: 0; width: 4px; height: 4px; border-radius: 50%; background: var(--meal-color); }
.bruce-meal-macros { display: flex; flex-wrap: wrap; gap: 4px 12px; margin-top: auto; padding-top: 10px; border-top: 1px solid var(--dsw-alias-border-l1); font-size: 12px; color: var(--dsw-alias-label-secondary); }
.bruce-meal-macros strong { font-weight: 500; color: var(--dsw-alias-label-primary); }

.bruce-rationale { position: relative; margin-top: 2px; padding: 16px 18px; border: 1px solid color-mix(in srgb, var(--br-blue) 24%, var(--dsw-alias-border-l1)); border-radius: 18px; background: radial-gradient(120% 110% at 0% 0%, color-mix(in srgb, var(--br-blue) 11%, transparent), transparent 58%), var(--br-surface); }
.bruce-rationale-head { display: flex; align-items: flex-start; justify-content: space-between; flex-wrap: wrap; gap: 10px 14px; }
.bruce-rationale-heading { display: flex; align-items: center; gap: 10px; min-width: 0; }
.bruce-rationale-icon { flex: none; display: grid; place-items: center; width: 32px; height: 32px; border-radius: 10px; color: var(--br-blue); background: color-mix(in srgb, var(--br-blue) 14%, transparent); }
.bruce-rationale-lead { max-width: 88ch; margin: 12px 0 0; font-size: 13.5px; line-height: 1.65; }
.bruce-rationale-stats { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; margin: 14px 0 0; padding: 0; list-style: none; }
.bruce-rationale-stat { display: flex; flex-direction: column; gap: 2px; min-width: 0; padding: 10px 12px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 12px; background: var(--dsw-alias-bg-base); }
.bruce-rationale-stat-label { font-size: 11px; line-height: 16px; color: var(--dsw-alias-label-secondary); }
.bruce-rationale-stat-value { font-size: 15px; line-height: 21px; font-weight: 600; white-space: nowrap; font-variant-numeric: tabular-nums; }
.bruce-rationale-stat-note { font-size: 11.5px; line-height: 16px; color: var(--dsw-alias-label-secondary); font-variant-numeric: tabular-nums; }
.bruce-rationale-foot { display: flex; align-items: center; gap: 6px; margin: 12px 0 0; font-size: 11.5px; line-height: 18px; color: var(--dsw-alias-label-secondary); }

.bruce-goals-form { display: flex; flex-direction: column; gap: 12px; }
.bruce-goal-card { display: flex; flex-direction: column; gap: 12px; min-width: 0; padding: 16px 18px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 18px; background: var(--br-surface); }
.bruce-goal-title { margin: 0; font-size: 14px; line-height: 22px; font-weight: 600; letter-spacing: -0.01em; }
.bruce-goal-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.bruce-goal-grid-targets { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.bruce-goal-focus { display: flex; align-items: center; flex-wrap: wrap; gap: 8px 16px; }
.bruce-goal-focus .bruce-sub { margin: 0; }
.bruce-goal-focus .bruce-focus-select { max-width: 240px; }
.bruce-goal-actions { display: flex; align-items: center; justify-content: flex-end; flex-wrap: wrap; gap: 10px; }
.bruce-goal-actions .bruce-dialog-error { margin-right: auto; }
.bruce-goal-saved { margin: 0 auto 0 0; font-size: 12px; line-height: 18px; color: var(--dsw-alias-state-success-primary); }

.bruce-workout-card { display: flex; flex-direction: column; gap: 16px; min-width: 0; padding: 18px 18px 16px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 18px; background: var(--br-surface); }
.bruce-workout-head { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 12px; }
.bruce-workout-focus { margin-top: 1px; font-size: 22px; line-height: 30px; font-weight: 600; letter-spacing: -0.01em; }
.bruce-workout-facts { display: flex; flex-wrap: wrap; gap: 6px; }
.bruce-workout-body { display: grid; grid-template-columns: minmax(0, 1.55fr) minmax(220px, 0.9fr); gap: 18px; align-items: start; }
.bruce-ex-list { min-width: 0; }
.bruce-ex-head { display: grid; grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr) auto; gap: 10px; padding: 0 0 8px; border-bottom: 1px solid var(--dsw-alias-border-l1); font-size: 11.5px; color: var(--dsw-alias-label-secondary); }
.bruce-ex-row { display: grid; grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr) auto; gap: 10px; align-items: center; padding: 10px 0; }
.bruce-ex-row + .bruce-ex-row { border-top: 1px solid var(--dsw-alias-border-l1); }
.bruce-ex-name { display: flex; align-items: center; gap: 8px; min-width: 0; font-size: 14px; font-weight: 500; }
.bruce-ex-index { flex: none; display: grid; place-items: center; width: 22px; height: 22px; border-radius: 50%; background: color-mix(in srgb, var(--br-green) 13%, transparent); color: var(--br-green); font-size: 11px; font-weight: 600; }
.bruce-ex-target { font-size: 12px; color: var(--dsw-alias-label-secondary); }
.bruce-ex-dose { font-size: 12.5px; white-space: nowrap; font-variant-numeric: tabular-nums; }
.bruce-notes { padding: 14px; border: 1px solid color-mix(in srgb, var(--br-amber) 22%, transparent); border-radius: 14px; background: color-mix(in srgb, var(--br-amber) 8%, var(--dsw-alias-bg-base)); }
.bruce-notes-title { display: flex; align-items: center; gap: 6px; font-size: 12.5px; font-weight: 600; }
.bruce-notes ul { display: flex; flex-direction: column; gap: 6px; margin: 8px 0 0; padding: 0; list-style: none; }
.bruce-notes li { position: relative; padding-left: 12px; font-size: 12.5px; line-height: 1.55; color: var(--dsw-alias-label-secondary); }
.bruce-notes li::before { content: ''; position: absolute; top: 8px; left: 0; width: 4px; height: 4px; border-radius: 50%; background: var(--br-amber); }

.bruce-toolbar { display: flex; align-items: flex-end; justify-content: space-between; flex-wrap: wrap; gap: 12px 16px; margin: 2px 0 16px; }
.bruce-toolbar-right { display: flex; align-items: center; flex-wrap: wrap; gap: 10px 14px; }
.bruce-toolbar-note { font-size: 11.5px; color: var(--dsw-alias-label-secondary); white-space: nowrap; font-variant-numeric: tabular-nums; }
.bruce-plan-update { display: inline-flex; align-items: center; gap: 6px; height: 34px; padding: 0 13px; border: 0; border-radius: 10px; background: var(--dsw-alias-brand-primary); color: var(--dsw-alias-bg-base); font: inherit; font-size: 13px; font-weight: 500; white-space: nowrap; cursor: pointer; }
.bruce-plan-update:disabled { opacity: 0.55; cursor: default; }
.bruce-plan-update:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 2px; }
.bruce-plan-update[aria-busy="true"] svg { animation: bruce-spin 0.9s linear infinite; transform-origin: center; }
.bruce-update-note { margin: -6px 0 14px; font-size: 12px; line-height: 18px; color: var(--dsw-alias-label-secondary); }
@media (hover: hover) {
  .bruce-plan-update:hover:not(:disabled) { background: color-mix(in srgb, var(--dsw-alias-brand-primary) 88%, var(--dsw-alias-bg-base)); }
}
@keyframes bruce-spin { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) {
  .bruce-plan-update[aria-busy="true"] svg { animation: none; }
}
.bruce-segment { display: inline-flex; align-items: center; gap: 2px; padding: 3px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 10px; background: var(--br-surface); }
.bruce-seg { height: 28px; padding: 0 10px; border: 0; border-radius: 7px; background: transparent; color: var(--dsw-alias-label-secondary); font: inherit; font-size: 12px; line-height: 1; white-space: nowrap; cursor: pointer; }
.bruce-seg:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 1px; }
.bruce-seg[aria-pressed="true"] { color: var(--dsw-alias-label-primary); background: var(--dsw-alias-bg-layer-2); box-shadow: inset 0 0 0 1px var(--dsw-alias-border-l2); }
@media (hover: hover) {
  .bruce-seg:hover:not([aria-pressed="true"]) { color: var(--dsw-alias-label-primary); background: color-mix(in srgb, var(--dsw-alias-label-primary) 5%, transparent); }
}

.bruce-metric-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
.bruce-metric-card { display: flex; flex-direction: column; min-width: 0; padding: 16px 16px 10px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 18px; background: var(--br-surface); }
.bruce-metric-label { display: flex; align-items: center; gap: 7px; font-size: 12.5px; line-height: 18px; color: var(--dsw-alias-label-secondary); }
.bruce-metric-dot { flex: none; width: 8px; height: 8px; border-radius: 50%; }
.bruce-metric-hint { font-size: 11px; opacity: 0.85; }
.bruce-metric-value-row { display: flex; align-items: flex-end; justify-content: space-between; flex-wrap: wrap; gap: 2px 8px; margin-top: 2px; }
.bruce-metric-value { font-size: 31px; line-height: 38px; font-weight: 600; letter-spacing: -0.02em; font-variant-numeric: tabular-nums; }
.bruce-metric-unit { margin-left: 4px; font-size: 13px; font-weight: 400; letter-spacing: 0; color: var(--dsw-alias-label-secondary); }
.bruce-metric-delta { display: flex; flex-direction: column; align-items: flex-end; gap: 1px; padding-bottom: 4px; font-size: 11.5px; line-height: 1.4; color: var(--dsw-alias-label-secondary); white-space: nowrap; }
.bruce-metric-delta strong { font-weight: 500; color: var(--dsw-alias-label-primary); font-variant-numeric: tabular-nums; }
.bruce-chart { position: relative; margin-top: 6px; }
.bruce-chart svg { display: block; width: 100%; height: auto; overflow: visible; }
.bruce-chart svg:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 2px; border-radius: 6px; }
.bruce-chart text { font-family: inherit; font-size: 10px; fill: var(--dsw-alias-label-secondary); }
.bruce-chart-tip { position: absolute; top: 0; z-index: 3; transform: translate(-50%, -4px); padding: 6px 8px; border: 1px solid var(--dsw-alias-border-l2); border-radius: 8px; background: var(--dsw-alias-bg-overlay); color: var(--dsw-alias-label-primary); font-size: 11px; line-height: 1.45; white-space: nowrap; pointer-events: none; box-shadow: 0 4px 14px rgba(0, 0, 0, 0.14); }
.bruce-chart-tip-date { color: var(--dsw-alias-label-secondary); font-size: 10.5px; }
.bruce-chart-tip-value { font-weight: 600; font-variant-numeric: tabular-nums; }

.bruce-summary { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; margin: 0 0 10px; }
.bruce-summary-text { font-size: 12px; line-height: 18px; color: var(--dsw-alias-label-secondary); }
.bruce-ai-note { display: inline-flex; align-items: center; gap: 4px; margin-left: auto; font-size: 11.5px; color: var(--dsw-alias-label-secondary); white-space: nowrap; }
.bruce-table-card { overflow: hidden; border: 1px solid var(--dsw-alias-border-l1); border-radius: 16px; background: var(--br-surface); }
.bruce-table-scroll { max-height: min(62vh, 760px); overflow: auto; }
.bruce-table { width: 100%; min-width: 780px; border-collapse: separate; border-spacing: 0; }
.bruce-table-diet { min-width: 1020px; }
.bruce-table th { padding: 11px 14px; border-bottom: 1px solid var(--dsw-alias-border-l1); background: var(--br-surface); color: var(--dsw-alias-label-secondary); font-size: 11.5px; line-height: 16px; font-weight: 500; letter-spacing: 0.01em; text-align: left; white-space: nowrap; }
.bruce-table thead th { position: sticky; top: 0; z-index: 4; }
.bruce-table td { padding: 12px 14px; vertical-align: top; font-size: 13px; line-height: 1.55; }
.bruce-table tbody tr + tr td { border-top: 1px solid var(--dsw-alias-border-l1); }
@media (hover: hover) {
  .bruce-table tbody tr:hover td { background: color-mix(in srgb, var(--dsw-alias-label-primary) 3%, transparent); }
}
.bruce-table .bruce-col-diet { min-width: 300px; }
.bruce-table .bruce-col-meal { min-width: 150px; }
.bruce-th-num, .bruce-td-num { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
.bruce-th-unit { margin-left: 3px; font-size: 10px; font-weight: 400; opacity: 0.8; }
.bruce-td-num { font-size: 13.5px; }
.bruce-td-edit, .bruce-th-edit { width: 52px; padding-right: 10px; text-align: right; white-space: nowrap; }
.bruce-date-main { font-size: 13px; line-height: 19px; font-weight: 500; white-space: nowrap; font-variant-numeric: tabular-nums; }
.bruce-date-sub { margin-top: 2px; font-size: 11px; line-height: 16px; color: var(--dsw-alias-label-secondary); white-space: nowrap; }
.bruce-table tbody tr.bruce-row-today td { background: color-mix(in srgb, var(--br-green) 5%, transparent); }
.bruce-icon-btn { display: inline-grid; place-items: center; width: 30px; height: 30px; padding: 0; border: 0; border-radius: 8px; background: transparent; color: var(--dsw-alias-label-secondary); cursor: pointer; }
.bruce-icon-btn:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 1px; }
@media (hover: hover) {
  .bruce-icon-btn:hover { background: color-mix(in srgb, var(--dsw-alias-label-primary) 7%, transparent); color: var(--dsw-alias-label-primary); }
}

.bruce-dialog { width: min(540px, calc(100vw - 32px)); max-height: calc(100vh - 48px); padding: 0; overflow: auto; border: 1px solid var(--dsw-alias-border-l2); border-radius: 18px; background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary); box-shadow: 0 20px 60px rgba(0, 0, 0, 0.28); }
.bruce-dialog::backdrop { background: rgba(0, 0, 0, 0.42); }
.bruce-dialog-form { display: flex; flex-direction: column; gap: 14px; padding: 20px 22px 18px; }
.bruce-dialog-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 14px; }
.bruce-dialog-title { margin: 0; font-size: 17px; line-height: 24px; font-weight: 600; }
.bruce-dialog-date { margin-top: 2px; font-size: 12px; color: var(--dsw-alias-label-secondary); }
.bruce-dialog-close { flex: none; display: grid; place-items: center; width: 28px; height: 28px; padding: 0; border: 0; border-radius: 8px; background: transparent; color: var(--dsw-alias-label-secondary); cursor: pointer; }
.bruce-field { display: flex; flex-direction: column; gap: 6px; }
.bruce-field-label { font-size: 12.5px; color: var(--dsw-alias-label-secondary); }
.bruce-input, .bruce-textarea { width: 100%; padding: 8px 10px; border: 1px solid var(--dsw-alias-border-l2); border-radius: 10px; outline: none; background: var(--br-surface); color: var(--dsw-alias-label-primary); font: inherit; font-size: 13px; line-height: 1.5; }
.bruce-textarea { min-height: 92px; resize: vertical; }
.bruce-textarea-meal { min-height: 56px; }
.bruce-textarea.bruce-textarea-goal { min-height: 60px; }
.bruce-input:focus, .bruce-textarea:focus { border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 55%, var(--dsw-alias-border-l2)); box-shadow: 0 0 0 3px color-mix(in srgb, var(--dsw-alias-brand-primary) 9%, transparent); }
.bruce-field-row { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; }
.bruce-dialog-hint { margin: 0; font-size: 11.5px; line-height: 1.5; color: var(--dsw-alias-label-secondary); }
.bruce-dialog-error { margin: 0; font-size: 12px; color: var(--dsw-alias-state-error-primary); }
.bruce-dialog-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 2px; }
.bruce-btn { height: 34px; padding: 0 14px; border: 1px solid var(--dsw-alias-border-l2); border-radius: 10px; background: transparent; color: var(--dsw-alias-label-primary); font: inherit; font-size: 13px; cursor: pointer; }
.bruce-btn:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 2px; }
.bruce-btn-primary { border-color: transparent; background: var(--dsw-alias-brand-primary); color: var(--dsw-alias-bg-base); }
@media (hover: hover) {
  .bruce-btn:hover { background: color-mix(in srgb, var(--dsw-alias-label-primary) 6%, transparent); }
  .bruce-btn-primary:hover { background: color-mix(in srgb, var(--dsw-alias-brand-primary) 88%, var(--dsw-alias-bg-base)); }
  .bruce-dialog-close:hover, .bruce-chat-clear:hover { background: color-mix(in srgb, var(--dsw-alias-label-primary) 7%, transparent); color: var(--dsw-alias-label-primary); }
}

.bruce-footer { flex: none; padding: 12px clamp(20px, 4vw, 44px) max(14px, env(safe-area-inset-bottom)); border-top: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-base); }
.bruce-footer-inner { width: 100%; max-width: 1120px; margin: 0 auto; }
.bruce-chat { margin-bottom: 10px; }
.bruce-chat-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 6px; color: var(--dsw-alias-label-secondary); font-size: 11.5px; }
.bruce-chat-clear { padding: 2px 5px; border: 0; border-radius: 5px; background: transparent; color: inherit; font: inherit; font-size: 11.5px; cursor: pointer; }
.bruce-chat-log { display: flex; flex-direction: column; gap: 8px; max-height: 168px; overflow-y: auto; padding: 2px; }
.bruce-msg { display: flex; align-items: flex-end; gap: 8px; min-width: 0; }
.bruce-msg-user { justify-content: flex-end; }
.bruce-msg-assistant { align-items: flex-start; }
.bruce-msg-avatar { flex: none; display: grid; place-items: center; width: 26px; height: 26px; border-radius: 8px; background: color-mix(in srgb, var(--br-green) 14%, var(--dsw-alias-bg-base)); }
.bruce-msg-column { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
.bruce-msg-meta { display: flex; align-items: center; gap: 6px; font-size: 11px; color: var(--dsw-alias-label-secondary); }
.bruce-bubble { max-width: min(78%, 720px); padding: 8px 12px; border-radius: 14px; font-size: 13px; line-height: 1.55; white-space: pre-wrap; overflow-wrap: anywhere; }
.bruce-bubble-user { border-bottom-right-radius: 5px; background: var(--dsw-alias-brand-primary); color: var(--dsw-alias-bg-base); }
.bruce-bubble-assistant { border: 1px solid var(--dsw-alias-border-l1); border-bottom-left-radius: 5px; background: var(--br-surface-strong); }
.bruce-composer { display: flex; align-items: flex-end; gap: 8px; padding: 6px 8px 6px 14px; border: 1px solid var(--dsw-alias-border-l2); border-radius: 16px; background: var(--dsw-alias-bg-layer-1); }
.bruce-composer:focus-within { border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 55%, var(--dsw-alias-border-l2)); box-shadow: 0 0 0 3px color-mix(in srgb, var(--dsw-alias-brand-primary) 9%, transparent); }
.bruce-composer textarea { flex: 1 1 auto; min-width: 0; min-height: 36px; max-height: 120px; padding: 7px 0; border: 0; outline: 0; resize: none; background: transparent; color: inherit; font: inherit; font-size: 14px; line-height: 22px; }
.bruce-composer textarea::placeholder { color: var(--dsw-alias-label-secondary); opacity: 0.85; }
.bruce-send { flex: none; display: inline-flex; align-items: center; gap: 6px; height: 36px; padding: 0 13px; border: 0; border-radius: 10px; background: var(--dsw-alias-brand-primary); color: var(--dsw-alias-bg-base); font: inherit; font-size: 13px; font-weight: 500; cursor: pointer; }
.bruce-send:disabled { opacity: 0.32; cursor: default; }
.bruce-send:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 2px; }
.bruce-composer-hint { display: flex; justify-content: space-between; flex-wrap: wrap; gap: 4px 10px; margin-top: 7px; font-size: 11px; color: var(--dsw-alias-label-secondary); }

@media (max-width: 980px) {
  .bruce-metric-grid { grid-template-columns: minmax(0, 1fr); }
  .bruce-meals { grid-template-columns: minmax(0, 1fr); }
  .bruce-workout-body { grid-template-columns: minmax(0, 1fr); }
  .bruce-rationale-stats { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 720px) {
  .bruce-header { flex-direction: column; gap: 10px; }
  .bruce-header-meta { justify-content: flex-start; }
  .bruce-field-row { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .bruce-goal-grid, .bruce-goal-grid-targets { grid-template-columns: minmax(0, 1fr); }
  .bruce-ex-head { display: none; }
  .bruce-ex-row { grid-template-columns: minmax(0, 1fr) auto; row-gap: 3px; }
  .bruce-ex-name { grid-column: 1; grid-row: 1; }
  .bruce-ex-dose { grid-column: 2; grid-row: 1; align-self: center; }
  .bruce-ex-target { grid-column: 1 / -1; grid-row: 2; }
  .bruce-tab { padding: 0 10px; }
  .bruce-ai-note { margin-left: 0; }
}
@media (pointer: coarse) {
  .bruce-tab { height: 44px; }
  .bruce-seg { height: 44px; padding: 0 12px; }
  .bruce-focus-select { height: 44px; }
  .bruce-plan-update { height: 44px; }
  .bruce-icon-btn { width: 44px; height: 44px; }
  .bruce-dialog-close { width: 44px; height: 44px; }
  .bruce-send { height: 44px; }
  .bruce-btn { height: 44px; }
  .bruce-chat-clear { padding: 8px; }
}
`;
