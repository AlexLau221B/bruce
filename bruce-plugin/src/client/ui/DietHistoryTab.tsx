import { shortDate, dateKey } from '../domain/date';
import { fmtNum } from '../domain/format';
import { filterByDays, summarizeDiet } from '../domain/selectors';
import type { DietRecord, HistoryRangeId } from '../domain/types';
import type { Translate } from '../i18n';
import { DateCell } from './DateCell';
import { RangeSwitch } from './Controls';
import { Icon } from './Icon';
import { HISTORY_RANGES } from './options';

function DietRow({
  t,
  row,
  isToday,
  onEdit,
}: {
  t: Translate;
  row: DietRecord;
  isToday: boolean;
  onEdit: (row: DietRecord) => void;
}) {
  const dateLabel = shortDate(row.date);
  return (
    <tr className={isToday ? 'bruce-row-today' : undefined}>
      <DateCell t={t} date={row.date} isToday={isToday} />
      <td className="bruce-col-meal">{row.breakfast.join('、') || '—'}</td>
      <td className="bruce-col-meal">{row.lunch.join('、') || '—'}</td>
      <td className="bruce-col-meal">{row.dinner.join('、') || '—'}</td>
      <td className="bruce-td-num">{fmtNum(row.protein)}</td>
      <td className="bruce-td-num">{fmtNum(row.carbs)}</td>
      <td className="bruce-td-num">{fmtNum(row.fat)}</td>
      <td className="bruce-td-num">{fmtNum(row.energy)}</td>
      <td className="bruce-td-edit">
        <button
          type="button"
          className="bruce-icon-btn"
          aria-label={t('action.editDiet', { date: dateLabel })}
          title={t('action.editDiet', { date: dateLabel })}
          onClick={() => onEdit(row)}
        >
          <Icon name="pencil" size={15} />
        </button>
      </td>
    </tr>
  );
}

export interface DietHistoryTabProps {
  t: Translate;
  today: Date;
  rows: DietRecord[];
  range: HistoryRangeId;
  onRange: (range: HistoryRangeId) => void;
  onEdit: (row: DietRecord) => void;
}

export function DietHistoryTab({ t, today, rows, range, onRange, onEdit }: DietHistoryTabProps) {
  const rangeSpec = HISTORY_RANGES.find((candidate) => candidate.id === range) ?? HISTORY_RANGES[0];
  const filtered = filterByDays(rows, today, rangeSpec.days);
  const summary = summarizeDiet(filtered);
  const todayKey = dateKey(today);
  return (
    <>
      <div className="bruce-toolbar">
        <div>
          <h2 className="bruce-h2">{t('history.diet.title')}</h2>
          <p className="bruce-sub">{t('history.diet.subtitle')}</p>
        </div>
        <RangeSwitch t={t} options={HISTORY_RANGES} value={range} onChange={onRange} />
      </div>
      <div className="bruce-summary">
        <span className="bruce-chip">{t('history.count', { n: summary.count })}</span>
        <span className="bruce-summary-text">
          {t('history.diet.avg', {
            p: summary.avgProtein,
            c: summary.avgCarbs,
            f: summary.avgFat,
            e: summary.avgEnergy,
          })}
        </span>
        <span className="bruce-ai-note">
          <Icon name="sparkle" size={13} />
          {t('history.diet.aiNote')}
        </span>
      </div>
      <div className="bruce-table-card">
        <div className="bruce-table-scroll">
          <table className="bruce-table bruce-table-diet">
            <caption className="bruce-sr">{t('history.diet.caption')}</caption>
            <thead>
              <tr>
                <th scope="col">{t('col.date')}</th>
                <th scope="col" className="bruce-col-meal">{t('meal.breakfast')}</th>
                <th scope="col" className="bruce-col-meal">{t('meal.lunch')}</th>
                <th scope="col" className="bruce-col-meal">{t('meal.dinner')}</th>
                <th scope="col" className="bruce-th-num">
                  {t('col.protein')}
                  <span className="bruce-th-unit">{t('unit.g')}</span>
                </th>
                <th scope="col" className="bruce-th-num">
                  {t('col.carbs')}
                  <span className="bruce-th-unit">{t('unit.g')}</span>
                </th>
                <th scope="col" className="bruce-th-num">
                  {t('col.fat')}
                  <span className="bruce-th-unit">{t('unit.g')}</span>
                </th>
                <th scope="col" className="bruce-th-num">
                  {t('col.energy')}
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
                  <td colSpan={9} className="bruce-empty-cell">{t('history.diet.empty')}</td>
                </tr>
              ) : filtered.map((row) => (
                <DietRow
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
      <p className="bruce-footnote">{t('history.diet.editNote')}</p>
    </>
  );
}
