import { dateKey, shortDate } from '../domain/date';
import { fmtInt, fmtNum } from '../domain/format';
import { filterByDays, summarizeWorkout } from '../domain/selectors';
import type { HistoryRangeId, WorkoutRecord } from '../domain/types';
import type { Translate } from '../i18n';
import { DateCell } from './DateCell';
import { RangeSwitch } from './Controls';
import { Icon } from './Icon';
import { HISTORY_RANGES } from './options';

function WorkoutRow({
  t,
  row,
  isToday,
  onEdit,
}: {
  t: Translate;
  row: WorkoutRecord;
  isToday: boolean;
  onEdit: (row: WorkoutRecord) => void;
}) {
  const dateLabel = shortDate(row.date);
  return (
    <tr className={isToday ? 'bruce-row-today' : undefined}>
      <DateCell t={t} date={row.date} isToday={isToday} />
      <td className="bruce-col-diet">{row.exercises.join('；') || '—'}</td>
      <td className="bruce-td-num">{fmtNum(row.kcal)}</td>
      <td className="bruce-td-edit">
        <button
          type="button"
          className="bruce-icon-btn"
          aria-label={t('action.editWorkout', { date: dateLabel })}
          title={t('action.editWorkout', { date: dateLabel })}
          onClick={() => onEdit(row)}
        >
          <Icon name="pencil" size={15} />
        </button>
      </td>
    </tr>
  );
}

export interface WorkoutHistoryTabProps {
  t: Translate;
  today: Date;
  rows: WorkoutRecord[];
  range: HistoryRangeId;
  onRange: (range: HistoryRangeId) => void;
  onEdit: (row: WorkoutRecord) => void;
}

export function WorkoutHistoryTab({ t, today, rows, range, onRange, onEdit }: WorkoutHistoryTabProps) {
  const rangeSpec = HISTORY_RANGES.find((candidate) => candidate.id === range) ?? HISTORY_RANGES[0];
  const filtered = filterByDays(rows, today, rangeSpec.days);
  const summary = summarizeWorkout(filtered);
  const todayKey = dateKey(today);
  return (
    <>
      <div className="bruce-toolbar">
        <div>
          <h2 className="bruce-h2">{t('history.workout.title')}</h2>
          <p className="bruce-sub">{t('history.workout.subtitle')}</p>
        </div>
        <RangeSwitch t={t} options={HISTORY_RANGES} value={range} onChange={onRange} />
      </div>
      <div className="bruce-summary">
        <span className="bruce-chip">{t('history.count', { n: summary.count })}</span>
        <span className="bruce-summary-text">
          {t('history.workout.sum', {
            s: fmtInt(summary.totalKcal),
            a: fmtInt(summary.avgKcal),
          })}
        </span>
        <span className="bruce-ai-note">
          <Icon name="sparkle" size={13} />
          {t('history.workout.aiNote')}
        </span>
      </div>
      <div className="bruce-table-card">
        <div className="bruce-table-scroll">
          <table className="bruce-table">
            <caption className="bruce-sr">{t('history.workout.caption')}</caption>
            <thead>
              <tr>
                <th scope="col">{t('col.date')}</th>
                <th scope="col" className="bruce-col-diet">{t('col.workout')}</th>
                <th scope="col" className="bruce-th-num">
                  {t('col.burn')}
                  <span className="bruce-th-unit">{t('unit.kcal')}</span>
                </th>
                <th scope="col" className="bruce-th-edit">
                  <span className="bruce-sr">{t('col.actions')}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={4} className="bruce-empty-cell">{t('history.workout.empty')}</td>
                </tr>
              ) : filtered.map((row) => (
                <WorkoutRow
                  key={dateKey(row.date)}
                  t={t}
                  row={row}
                  isToday={dateKey(row.date) === todayKey}
                  onEdit={onEdit}
                />
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <p className="bruce-footnote">{t('history.workout.editNote')}</p>
    </>
  );
}
