import { shortDate, WEEKDAYS } from '../domain/date';
import type { Translate } from '../i18n';

export interface DateCellProps {
  t: Translate;
  date: Date;
  isToday: boolean;
}

export function DateCell({ t, date, isToday }: DateCellProps) {
  return (
    <td>
      <div className="bruce-date-main">{shortDate(date)}</div>
      <div className="bruce-date-sub">
        {WEEKDAYS[date.getDay()] + (isToday ? ' · ' + t('history.today') : '')}
      </div>
    </td>
  );
}
