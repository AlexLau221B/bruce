import assert from 'node:assert/strict';
import test from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import * as TestRenderer from 'react-test-renderer';
import { createSampleState } from './sampleData';
import { BodyTab } from '../src/client/ui/BodyTab';
import { BrucePage } from '../src/client/ui/BrucePage';
import { DietHistoryTab } from '../src/client/ui/DietHistoryTab';
import { RecordDialog } from '../src/client/ui/RecordDialog';
import { TodayTab } from '../src/client/ui/TodayTab';
import { WorkoutHistoryTab } from '../src/client/ui/WorkoutHistoryTab';
import { makeT } from './helpers';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

const TODAY = new Date(2026, 11, 20);
const zh = makeT('zh');
const state = createSampleState(TODAY);
const todayTabProps = {
  t: zh,
  plan: state.today,
  rationale: state.rationale,
  today: TODAY,
  bodySeries: state.bodySeries,
  dietHistory: state.dietHistory,
  workoutHistory: state.workoutHistory,
  onUpdatePlan: async () => {},
};

function textOf(instance: TestRenderer.ReactTestInstance): string {
  return instance.children
    .map((child) => (typeof child === 'string' ? child : textOf(child)))
    .join('');
}

test('Today tab renders the rationale, three meals, and the workout plan', () => {
  const html = renderToStaticMarkup(<TodayTab {...todayTabProps} />);
  for (const needle of ['为什么今天这样安排', 'AI 计划依据', '最近 7 天', '1,678 kcal', '72.9 → 72.4 kg', '更新今日计划', '早餐', '午餐', '晚餐', '注意事项', '下肢 + 核心']) {
    assert.ok(html.includes(needle), `missing: ${needle}`);
  }
  assert.equal((html.match(/class="bruce-meal-card"/g) || []).length, 3);
  assert.equal((html.match(/class="bruce-ex-row"/g) || []).length, 5);
});

test('Today tab shows its empty state before the first plan update', () => {
  const html = renderToStaticMarkup(<TodayTab {...todayTabProps} plan={null} rationale="" />);
  assert.ok(html.includes('今天还没有计划'));
  assert.ok(html.includes('更新今日计划'));
  assert.equal((html.match(/class="bruce-meal-card"/g) || []).length, 0);
});

test('Update-plan button reports loading while the Host generates the plan', async () => {
  let resolveUpdate: () => void = () => {};
  const pending = new Promise<void>((resolve) => { resolveUpdate = resolve; });
  let renderer: TestRenderer.ReactTestRenderer | undefined;
  await TestRenderer.act(async () => {
    renderer = TestRenderer.create(<TodayTab {...todayTabProps} onUpdatePlan={() => pending} />);
  });
  const tree = renderer!;
  let button = tree.root.findByProps({ className: 'bruce-plan-update' });
  assert.ok(textOf(button).includes('更新今日计划'));
  assert.equal(button.props.disabled, false);

  await TestRenderer.act(async () => {
    button.props.onClick();
  });
  button = tree.root.findByProps({ className: 'bruce-plan-update' });
  assert.equal(button.props.disabled, true);
  assert.ok(textOf(button).includes('更新中'));
  assert.equal(tree.root.findAllByProps({ className: 'bruce-update-note' }).length, 0);

  await TestRenderer.act(async () => {
    resolveUpdate();
    await pending;
    await Promise.resolve();
  });
  button = tree.root.findByProps({ className: 'bruce-plan-update' });
  assert.equal(button.props.disabled, false);
  assert.equal(tree.root.findAllByProps({ className: 'bruce-update-note' }).length, 0);

  await TestRenderer.act(async () => {
    tree.unmount();
  });
});

test('Body tab renders three charts for both weekly windows', () => {
  const html12 = renderToStaticMarkup(<BodyTab t={zh} series={state.bodySeries} range="12w" onRange={() => {}} />);
  assert.match(html12, /共 12 周/);
  assert.equal((html12.match(/class="bruce-metric-card"/g) || []).length, 3);
  assert.ok(html12.includes('72.4') && html12.includes('17.1') && html12.includes('Lean body mass'));
  const html52 = renderToStaticMarkup(<BodyTab t={zh} series={state.bodySeries} range="52w" onRange={() => {}} />);
  assert.match(html52, /共 52 周/);
});

test('Body tab shows an empty state when all records were cleared', () => {
  const html = renderToStaticMarkup(<BodyTab t={zh} series={[]} range="12w" onRange={() => {}} />);
  assert.ok(html.includes('还没有身体数据'));
  assert.equal((html.match(/class="bruce-metric-card"/g) || []).length, 0);
  assert.ok(!html.includes('最新一周'));
});

test('Diet history is split into breakfast, lunch, and dinner columns', () => {
  const html = renderToStaticMarkup(
    <DietHistoryTab t={zh} today={TODAY} rows={state.dietHistory} range="15d" onRange={() => {}} onEdit={() => {}} />,
  );
  assert.ok(html.includes('共 15 天'));
  assert.equal((html.match(/<tr/g) || []).length, 16);
  for (const label of ['早餐', '午餐', '晚餐']) assert.ok(html.includes(`class="bruce-col-meal">${label}</th>`));
  assert.ok(html.includes('蛋白质') && html.includes('碳水') && html.includes('脂肪') && html.includes('能量'));

  const year = renderToStaticMarkup(
    <DietHistoryTab t={zh} today={TODAY} rows={state.dietHistory} range="1y" onRange={() => {}} onEdit={() => {}} />,
  );
  assert.equal((year.match(/<tr/g) || []).length, 366);
});

test('Workout history keeps range filtering and the manual-edit affordance', () => {
  const html = renderToStaticMarkup(
    <WorkoutHistoryTab t={zh} today={TODAY} rows={state.workoutHistory} range="15d" onRange={() => {}} onEdit={() => {}} />,
  );
  assert.ok(html.includes('共 15 天'));
  assert.equal((html.match(/<tr/g) || []).length, 16);
  assert.ok(html.includes('锻炼项目') && html.includes('运动消耗'));

  const updated = {
    ...state,
    workoutHistory: state.workoutHistory.map((row, index) => index === 0
      ? { ...row, exercises: ['手动编辑的锻炼'], kcal: 321.5 }
      : row),
  };
  const htmlUpdated = renderToStaticMarkup(
    <WorkoutHistoryTab t={zh} today={TODAY} rows={updated.workoutHistory} range="15d" onRange={() => {}} onEdit={() => {}} />,
  );
  assert.ok(htmlUpdated.includes('手动编辑的锻炼') && htmlUpdated.includes('321.5'));
});

test('empty history tables explain how to add records', () => {
  const diet = renderToStaticMarkup(
    <DietHistoryTab t={zh} today={TODAY} rows={[]} range="15d" onRange={() => {}} onEdit={() => {}} />,
  );
  assert.ok(diet.includes('还没有饮食记录'));
  const workout = renderToStaticMarkup(
    <WorkoutHistoryTab t={zh} today={TODAY} rows={[]} range="15d" onRange={() => {}} onEdit={() => {}} />,
  );
  assert.ok(workout.includes('还没有运动记录'));
});

test('record dialogs expose the split meal fields and the workout field', () => {
  const dietHtml = renderToStaticMarkup(
    <RecordDialog t={zh} kind="diet" record={state.dietHistory[0]} onCancel={() => {}} onSave={() => {}} />,
  );
  assert.ok(dietHtml.includes('编辑饮食记录'));
  assert.equal((dietHtml.match(/<textarea/g) || []).length, 3);
  assert.equal((dietHtml.match(/<input/g) || []).length, 4);
  assert.ok(dietHtml.includes('脂肪（g）'));
  assert.ok(dietHtml.includes(state.dietHistory[0].breakfast[0]));

  const workoutHtml = renderToStaticMarkup(
    <RecordDialog t={zh} kind="workout" record={state.workoutHistory[0]} onCancel={() => {}} onSave={() => {}} />,
  );
  assert.ok(workoutHtml.includes('编辑运动记录'));
  assert.equal((workoutHtml.match(/<textarea/g) || []).length, 1);
  assert.equal((workoutHtml.match(/<input/g) || []).length, 1);
});

test('Bruce page has five tabs; the focus dropdown moved out of the header', () => {
  const html = renderToStaticMarkup(<BrucePage t={zh} initial={{ state, today: TODAY }} />);
  assert.equal((html.match(/role="tab"/g) || []).length, 5);
  assert.equal((html.match(/<select/g) || []).length, 0);
  assert.equal((html.match(/<option /g) || []).length, 0);
  assert.match(html, /class="bruce-composer"/);
  assert.ok(html.includes('和 Bruce 说'));
  assert.ok(html.includes('本地数据'));
});

test('Bruce page shows a loading state before the Host snapshot arrives', () => {
  const html = renderToStaticMarkup(<BrucePage t={zh} />);
  assert.ok(html.includes('正在读取本地数据'));
  assert.equal((html.match(/role="tab"/g) || []).length, 0);
});

test('English dictionaries render without leaking keys', () => {
  const en = makeT('en');
  const html = renderToStaticMarkup(<BrucePage t={en} initial={{ state, today: TODAY }} />);
  assert.ok(html.includes('Goals &amp; plan') && html.includes('Today'));
  assert.ok(!/rationale\.[a-zA-Z]/.test(html), 'untranslated key leaked');
});
