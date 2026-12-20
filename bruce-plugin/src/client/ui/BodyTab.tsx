import { useRef, useState } from 'react';
import type {
  KeyboardEvent as ReactKeyboardEvent,
  PointerEvent as ReactPointerEvent,
} from 'react';
import { niceScale } from '../domain/chart';
import { addDays, compactDate, shortDate, shortDateYear } from '../domain/date';
import { fmt1, round1 } from '../domain/format';
import { sliceBodyWindow } from '../domain/selectors';
import type { BodyPoint, BodyRangeId } from '../domain/types';
import type { MessageKey, Translate } from '../i18n';
import { RangeSwitch } from './Controls';
import { BODY_RANGES, METRIC_SPECS, type MetricSpec } from './options';

export interface ChartPoint {
  date: Date;
  value: number;
}

interface SparkChartProps {
  id: string;
  points: ChartPoint[];
  color: string;
  unit: string;
  nameKey: MessageKey;
  t: Translate;
}

function SparkChart({ id, points, color, unit, nameKey, t }: SparkChartProps) {
  const [hover, setHover] = useState(-1);
  const [pinned, setPinned] = useState(false);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const W = 320;
  const H = 148;
  const P = { l: 38, r: 12, t: 12, b: 24 };
  const values = points.map((point) => point.value);
  const scale = niceScale(Math.min(...values), Math.max(...values));
  const plotW = W - P.l - P.r;
  const plotH = H - P.t - P.b;
  const xAt = (index: number) => (points.length <= 1 ? P.l + plotW / 2 : P.l + (plotW * index) / (points.length - 1));
  const yAt = (value: number) => P.t + plotH * (1 - (value - scale.lo) / (scale.hi - scale.lo));
  const line = points.map((point, i) => (i === 0 ? 'M' : 'L') + xAt(i).toFixed(1) + ' ' + yAt(point.value).toFixed(1)).join(' ');
  const area = line
    + ' L ' + xAt(points.length - 1).toFixed(1) + ' ' + (P.t + plotH).toFixed(1)
    + ' L ' + xAt(0).toFixed(1) + ' ' + (P.t + plotH).toFixed(1) + ' Z';
  const gradientId = 'bruce-chart-grad-' + id;
  const first = points[0];
  const last = points[points.length - 1];
  const labelIndices = Array.from(new Set([
    0,
    Math.round((points.length - 1) / 3),
    Math.round(((points.length - 1) * 2) / 3),
    points.length - 1,
  ]));

  const pick = (event: ReactPointerEvent<SVGSVGElement>) => {
    const element = svgRef.current;
    if (!element) return;
    const rect = element.getBoundingClientRect();
    if (!rect.width) return;
    const rel = (event.clientX - rect.left) / rect.width;
    const plotRel = (rel * W - P.l) / plotW;
    const index = Math.round(plotRel * (points.length - 1));
    setHover(Math.max(0, Math.min(points.length - 1, index)));
  };
  const handlePointerMove = (event: ReactPointerEvent<SVGSVGElement>) => {
    if (!pinned) pick(event);
  };
  const handlePointerDown = (event: ReactPointerEvent<SVGSVGElement>) => {
    pick(event);
    setPinned(true);
  };
  const handlePointerLeave = () => {
    if (!pinned) setHover(-1);
  };
  const handleFocus = () => {
    setHover((current) => (current < 0 ? points.length - 1 : current));
  };
  const handleBlur = () => {
    setPinned(false);
    setHover(-1);
  };
  const handleKeyDown = (event: ReactKeyboardEvent<SVGSVGElement>) => {
    if (event.key === 'Escape') {
      setPinned(false);
      setHover(-1);
      return;
    }
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight' && event.key !== 'Home' && event.key !== 'End') return;
    event.preventDefault();
    setPinned(true);
    setHover((current) => {
      if (event.key === 'Home') return 0;
      if (event.key === 'End') return points.length - 1;
      const base = current < 0 ? points.length - 1 : current;
      return Math.max(0, Math.min(points.length - 1, base + (event.key === 'ArrowRight' ? 1 : -1)));
    });
  };

  return (
    <div className="bruce-chart">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        tabIndex={0}
        aria-label={t('chart.aria', {
          name: t(nameKey),
          from: shortDateYear(first.date),
          to: shortDateYear(last.date),
          n: points.length,
        })}
        aria-describedby={'bruce-chart-help-' + id}
        onPointerMove={handlePointerMove}
        onPointerDown={handlePointerDown}
        onPointerLeave={handlePointerLeave}
        onFocus={handleFocus}
        onBlur={handleBlur}
        onKeyDown={handleKeyDown}
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity={0.28} />
            <stop offset="100%" stopColor={color} stopOpacity={0} />
          </linearGradient>
        </defs>
        {scale.ticks.map((tick, index) => (
          <line
            key={'grid-' + index}
            x1={P.l}
            x2={W - P.r}
            y1={yAt(tick)}
            y2={yAt(tick)}
            stroke="var(--dsw-alias-border-l1)"
            strokeWidth={1}
            vectorEffect="non-scaling-stroke"
          />
        ))}
        {scale.ticks.map((tick, index) => (
          <text key={'tick-' + index} x={P.l - 6} y={yAt(tick) + 3.5} textAnchor="end">
            {fmt1(tick)}
          </text>
        ))}
        <path d={area} fill={'url(#' + gradientId + ')'} />
        <path
          d={line}
          fill="none"
          stroke={color}
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
        {labelIndices.map((index) => {
          const labelDate = points[index].date;
          const label = index === 0 && labelDate.getFullYear() !== last.date.getFullYear()
            ? String(labelDate.getFullYear()).slice(2) + '/' + compactDate(labelDate)
            : compactDate(labelDate);
          return (
            <text
              key={'xl-' + index}
              x={xAt(index)}
              y={H - 6}
              textAnchor={index === 0 ? 'start' : index === points.length - 1 ? 'end' : 'middle'}
            >
              {label}
            </text>
          );
        })}
        <circle cx={xAt(points.length - 1)} cy={yAt(last.value)} r={3.2} fill={color} stroke="var(--dsw-alias-bg-base)" strokeWidth={1.5} />
        {hover >= 0 ? (
          <>
            <line
              x1={xAt(hover)}
              x2={xAt(hover)}
              y1={P.t}
              y2={P.t + plotH}
              stroke="var(--dsw-alias-border-l2)"
              strokeWidth={1}
              strokeDasharray="3 3"
              vectorEffect="non-scaling-stroke"
            />
            <circle
              cx={xAt(hover)}
              cy={yAt(points[hover].value)}
              r={3.4}
              fill="var(--dsw-alias-bg-base)"
              stroke={color}
              strokeWidth={2}
            />
          </>
        ) : null}
      </svg>
      <span id={'bruce-chart-help-' + id} className="bruce-sr">
        {t('chart.help')}
      </span>
      <ul className="bruce-sr" aria-label={t('chart.dataList')}>
        {points.map((point, index) => (
          <li key={index}>
            {shortDateYear(point.date) + ': ' + fmt1(point.value) + ' ' + unit}
          </li>
        ))}
      </ul>
      <span className="bruce-sr" aria-live="polite">
        {hover >= 0 ? shortDate(points[hover].date) + ' ' + fmt1(points[hover].value) + ' ' + unit : ''}
      </span>
      {hover >= 0 ? (
        <div
          className="bruce-chart-tip"
          aria-hidden="true"
          style={{ left: Math.max(18, Math.min(82, (xAt(hover) / W) * 100)) + '%' }}
        >
          <div className="bruce-chart-tip-date">
            {shortDate(points[hover].date) + ' – ' + shortDate(addDays(points[hover].date, 6))}
          </div>
          <div className="bruce-chart-tip-value">
            {fmt1(points[hover].value) + ' ' + unit}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function MetricCard({ spec, points, t }: { spec: MetricSpec; points: ChartPoint[]; t: Translate }) {
  const last = points[points.length - 1];
  const prev = points[points.length - 2] || last;
  const diff = round1(last.value - prev.value);
  const arrow = diff > 0 ? '↑' : diff < 0 ? '↓' : '→';
  const unitSuffix = spec.unit === '%' ? '%' : ' ' + spec.unit;
  return (
    <article className="bruce-metric-card">
      <div className="bruce-metric-label">
        <span className="bruce-metric-dot" style={{ background: spec.color }} />
        <span>{t(spec.labelKey)}</span>
        {spec.hintKey ? <span className="bruce-metric-hint">{t(spec.hintKey)}</span> : null}
      </div>
      <div className="bruce-metric-value-row">
        <div className="bruce-metric-value">
          {fmt1(last.value)}
          <span className="bruce-metric-unit">{spec.unit}</span>
        </div>
        <div className="bruce-metric-delta">
          <span>{t('body.vsLastWeek')}</span>
          <strong>{arrow + ' ' + fmt1(Math.abs(diff)) + unitSuffix}</strong>
        </div>
      </div>
      <SparkChart id={spec.id} points={points} color={spec.color} unit={spec.unit} t={t} nameKey={spec.labelKey} />
    </article>
  );
}

export interface BodyTabProps {
  t: Translate;
  series: BodyPoint[];
  range: BodyRangeId;
  onRange: (range: BodyRangeId) => void;
}

export function BodyTab({ t, series, range, onRange }: BodyTabProps) {
  const rangeSpec = BODY_RANGES.find((candidate) => candidate.id === range) ?? BODY_RANGES[0];
  const subset = sliceBodyWindow(series, rangeSpec.weeks);
  const last = subset[subset.length - 1];
  const weekLabel = last === undefined
    ? ''
    : shortDate(last.date) + ' – ' + shortDate(addDays(last.date, 6));
  return (
    <>
      <div className="bruce-toolbar">
        <div>
          <h2 className="bruce-h2">{t('body.title')}</h2>
          <p className="bruce-sub">{t('body.subtitle')}</p>
        </div>
        <div className="bruce-toolbar-right">
          {last === undefined ? null : (
            <span className="bruce-toolbar-note">{t('body.latestWeek', { range: weekLabel })}</span>
          )}
          <RangeSwitch t={t} options={BODY_RANGES} value={range} onChange={onRange} />
        </div>
      </div>
      {subset.length === 0 ? (
        <p className="bruce-empty-state" role="status">{t('body.empty')}</p>
      ) : (
        <div className="bruce-metric-grid">
          {METRIC_SPECS.map((spec) => (
            <MetricCard
              key={spec.id}
              spec={spec}
              t={t}
              points={subset.map((row) => ({ date: row.date, value: row[spec.field] }))}
            />
          ))}
        </div>
      )}
      <p className="bruce-footnote">{t('body.footnote')}</p>
    </>
  );
}
