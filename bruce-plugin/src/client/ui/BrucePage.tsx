import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { ChatTurn, WireSnapshot } from '../../shared/wire';
import {
  dateKey,
  fullDate,
  parseLocalDate,
  startOfDay,
} from '../domain/date';
import * as bruceApi from '../domain/bruceApi';
import { hydrateSnapshot } from '../domain/snapshot';
import type {
  BodyRangeId,
  BruceState,
  FocusAreaId,
  GoalSettings,
  HistoryRangeId,
  TabId,
} from '../domain/types';
import type { Translate } from '../i18n';
import { BodyTab } from './BodyTab';
import { Composer } from './Composer';
import { TabBar } from './Controls';
import { DietHistoryTab } from './DietHistoryTab';
import { GoalsTab } from './GoalsTab';
import { BrandMark } from './Icon';
import { RecordDialog, type RecordEditTarget } from './RecordDialog';
import { TodayTab } from './TodayTab';
import { WorkoutHistoryTab } from './WorkoutHistoryTab';
import { styles } from './styles';

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function BrucePage({
  t,
  initial,
}: {
  t: Translate;
  /** Test seam; the live slot leaves it undefined and loads from the Host. */
  initial?: { state: BruceState; today: Date };
}) {
  const [today, setToday] = useState(() => startOfDay(initial?.today ?? new Date()));
  const [state, setState] = useState<BruceState | null>(initial?.state ?? null);
  const [tab, setTab] = useState<TabId>('today');
  const [bodyRange, setBodyRange] = useState<BodyRangeId>('12w');
  const [dietRange, setDietRange] = useState<HistoryRangeId>('15d');
  const [workoutRange, setWorkoutRange] = useState<HistoryRangeId>('15d');
  const [editing, setEditing] = useState<RecordEditTarget | null>(null);
  const [loadError, setLoadError] = useState('');
  const [notice, setNotice] = useState('');
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const acceptWire = (wire: WireSnapshot) => {
    setState(hydrateSnapshot(wire));
    setToday(parseLocalDate(wire.todayDate));
    setNotice('');
  };

  const loadState = async () => {
    setLoadError('');
    setState(null);
    try {
      const response = await bruceApi.fetchBruceState();
      acceptWire(response.state);
    } catch (error) {
      setLoadError(errorText(error));
    }
  };

  useEffect(() => {
    if (initial === undefined) void loadState();
  }, []);

  useEffect(() => {
    setEditing(null);
    setNotice('');
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [tab]);

  const showNotice = (error: unknown) => {
    setNotice(errorText(error));
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  };

  const updatePlan = async (): Promise<void> => {
    const response = await bruceApi.updateBrucePlan();
    acceptWire(response.state);
  };

  const changeFocus = (focus: FocusAreaId) => {
    setNotice('');
    void bruceApi
      .saveBruceSettings({ focus })
      .then((response) => acceptWire(response.state))
      .catch(showNotice);
  };

  const saveGoals = async (goals: GoalSettings): Promise<void> => {
    const response = await bruceApi.saveBruceSettings({ goals });
    acceptWire(response.state);
  };

  const saveDiet = (date: Date, patch: Parameters<typeof bruceApi.saveBruceDiet>[1]) => {
    setEditing(null);
    setNotice('');
    void bruceApi
      .saveBruceDiet(dateKey(date), patch)
      .then((response) => acceptWire(response.state))
      .catch(showNotice);
  };

  const saveWorkout = (date: Date, patch: Parameters<typeof bruceApi.saveBruceWorkout>[1]) => {
    setEditing(null);
    setNotice('');
    void bruceApi
      .saveBruceWorkout(dateKey(date), patch)
      .then((response) => acceptWire(response.state))
      .catch(showNotice);
  };

  const sendMessage = async (text: string, history: ChatTurn[]): Promise<string> => {
    setNotice('');
    const response = await bruceApi.sendBruceChat(text, history);
    acceptWire(response.state);
    return response.reply;
  };

  if (state === null) {
    return (
      <>
        <style>{styles}</style>
        <div className="bruce-page">
          <div className="bruce-scroll">
            <div className="bruce-inner">
              <div className="bruce-load-card" role={loadError ? 'alert' : 'status'}>
                {loadError ? (
                  <>
                    <h1 className="bruce-h2">{t('data.loadError')}</h1>
                    <p className="bruce-sub">{loadError}</p>
                    <button type="button" className="bruce-btn bruce-btn-primary" onClick={() => { void loadState(); }}>
                      {t('data.retry')}
                    </button>
                  </>
                ) : (
                  <p className="bruce-sub">{t('data.loading')}</p>
                )}
              </div>
            </div>
          </div>
        </div>
      </>
    );
  }

  let panel: ReactNode;
  if (tab === 'today') {
    panel = (
      <TodayTab
        t={t}
        plan={state.today}
        rationale={state.rationale}
        today={today}
        bodySeries={state.bodySeries}
        dietHistory={state.dietHistory}
        workoutHistory={state.workoutHistory}
        onUpdatePlan={updatePlan}
      />
    );
  } else if (tab === 'body') {
    panel = <BodyTab t={t} series={state.bodySeries} range={bodyRange} onRange={setBodyRange} />;
  } else if (tab === 'diet') {
    panel = (
      <DietHistoryTab
        t={t}
        today={today}
        rows={state.dietHistory}
        range={dietRange}
        onRange={setDietRange}
        onEdit={(record) => setEditing({ kind: 'diet', record })}
      />
    );
  } else if (tab === 'workout') {
    panel = (
      <WorkoutHistoryTab
        t={t}
        today={today}
        rows={state.workoutHistory}
        range={workoutRange}
        onRange={setWorkoutRange}
        onEdit={(record) => setEditing({ kind: 'workout', record })}
      />
    );
  } else {
    panel = (
      <GoalsTab
        t={t}
        goals={state.goals}
        focus={state.focus}
        onFocusChange={changeFocus}
        onSave={saveGoals}
      />
    );
  }

  const dialog =
    editing?.kind === 'diet' ? (
      <RecordDialog
        key={'diet-' + dateKey(editing.record.date)}
        t={t}
        kind="diet"
        record={editing.record}
        onCancel={() => setEditing(null)}
        onSave={(patch) => saveDiet(editing.record.date, patch)}
      />
    ) : editing ? (
      <RecordDialog
        key={'workout-' + dateKey(editing.record.date)}
        t={t}
        kind="workout"
        record={editing.record}
        onCancel={() => setEditing(null)}
        onSave={(patch) => saveWorkout(editing.record.date, patch)}
      />
    ) : null;

  return (
    <>
      <style>{styles}</style>
      <div className="bruce-page">
        <div className="bruce-scroll" ref={scrollRef}>
          <div className="bruce-inner">
            <header className="bruce-header">
              <div className="bruce-identity">
                <div className="bruce-brandmark">
                  <BrandMark size={34} />
                </div>
                <div>
                  <h1 className="bruce-title">Bruce</h1>
                  <div className="bruce-tagline">{t('header.tagline')}</div>
                </div>
              </div>
              <div className="bruce-header-meta">
                <span className="bruce-preview-pill">{t('header.localData')}</span>
                <span className="bruce-date">{fullDate(today)}</span>
              </div>
            </header>
            <TabBar t={t} tab={tab} onChange={setTab} />
            <div
              className="bruce-content"
              role="tabpanel"
              id="bruce-panel"
              aria-labelledby={'bruce-tab-' + tab}
            >
              {notice ? (
                <p className="bruce-notice" role="alert">
                  {notice}
                </p>
              ) : null}
              {panel}
            </div>
          </div>
        </div>
        <Composer t={t} onSend={sendMessage} />
        {dialog}
      </div>
    </>
  );
}
