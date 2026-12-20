import assert from 'node:assert/strict';
import test from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import * as TestRenderer from 'react-test-renderer';
import type { GoalSettings } from '../src/client/domain/types';
import { createSampleState } from './sampleData';
import { GoalsTab } from '../src/client/ui/GoalsTab';
import { makeT } from './helpers';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

const TODAY = new Date(2026, 11, 20);
const zh = makeT('zh');
const state = createSampleState(TODAY);

test('Goals tab contains baseline data, targets, the focus dropdown, and save', () => {
  const html = renderToStaticMarkup(
    <GoalsTab
      t={zh}
      goals={state.goals}
      focus={state.focus}
      onFocusChange={() => {}}
      onSave={() => {}}
    />,
  );
  for (const needle of [
    '目标和计划', '基础数据', '年龄', '身高（cm）', '健康状况（用药）',
    '体脂率目标（%）', '体重目标（kg）', '每日锻炼时长目标（分钟）',
    '训练重点', '最近重点', '保存目标',
  ]) {
    assert.ok(html.includes(needle), `missing: ${needle}`);
  }
  assert.equal((html.match(/<input /g) || []).length, 5);
  assert.equal((html.match(/<option /g) || []).length, 9);
});

test('saving the goals form returns every edited field through onSave', async () => {
  const saved: { value: GoalSettings | null } = { value: null };
  let tree: TestRenderer.ReactTestRenderer | undefined;
  await TestRenderer.act(async () => {
    tree = TestRenderer.create(
      <GoalsTab
        t={zh}
        goals={state.goals}
        focus={state.focus}
        onFocusChange={() => {}}
        onSave={(goals) => { saved.value = goals; }}
      />,
    );
  });
  const root = tree!.root;
  const inputs = root.findAllByType('input');
  await TestRenderer.act(async () => {
    inputs[0].props.onChange({ target: { value: '31' } });
  });
  const textarea = root.findByType('textarea');
  await TestRenderer.act(async () => {
    textarea.props.onChange({ target: { value: '每日维生素 D' } });
  });
  await TestRenderer.act(async () => {
    root.findByType('form').props.onSubmit({ preventDefault() {} });
  });
  const result = saved.value as GoalSettings;
  assert.equal(result.age, 31);
  assert.equal(result.healthNotes, '每日维生素 D');
  assert.equal(result.heightCm, state.goals.heightCm);
  assert.equal(result.dailyWorkoutMinutes, state.goals.dailyWorkoutMinutes);
  assert.equal(root.findAllByProps({ className: 'bruce-goal-saved' }).length, 1);
  await TestRenderer.act(async () => {
    tree!.unmount();
  });
});

test('an empty numeric field blocks saving and shows an error', async () => {
  const saved: { value: GoalSettings | null } = { value: null };
  let tree: TestRenderer.ReactTestRenderer | undefined;
  await TestRenderer.act(async () => {
    tree = TestRenderer.create(
      <GoalsTab
        t={zh}
        goals={state.goals}
        focus={state.focus}
        onFocusChange={() => {}}
        onSave={(goals) => { saved.value = goals; }}
      />,
    );
  });
  const root = tree!.root;
  await TestRenderer.act(async () => {
    root.findAllByType('input')[0].props.onChange({ target: { value: '' } });
  });
  await TestRenderer.act(async () => {
    root.findByType('form').props.onSubmit({ preventDefault() {} });
  });
  assert.equal(saved.value, null);
  assert.equal(root.findAllByProps({ className: 'bruce-dialog-error' }).length, 1);
  await TestRenderer.act(async () => {
    tree!.unmount();
  });
});
