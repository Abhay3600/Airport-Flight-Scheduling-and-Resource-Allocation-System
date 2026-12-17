import { ArrowDown, ArrowUp, CheckCircle2, Minus, TriangleAlert } from 'lucide-react';
import type { CSSProperties, ReactNode } from 'react';
import { useCountUp } from './premium';

/* Standard vs passenger-weighted RBS, side by side.
   Standard is always the light series (--chart-standard), weighted the strong one (--chart-weighted),
   the same two colours the airline and distance charts use. */

type Tone = 'better' | 'worse' | 'same' | 'neutral';

function toneOf(standard: number, weighted: number, lowerIsBetter: boolean | null): Tone {
  const diff = weighted - standard;
  if (diff === 0) return 'same';
  if (lowerIsBetter === null) return 'neutral';
  return (diff < 0) === lowerIsBetter ? 'better' : 'worse';
}

/** The change from standard to weighted as a pill: a percentage, or the plain difference where a percentage means nothing. */
export function DeltaPill({
  standard,
  weighted,
  format,
  lowerIsBetter = true,
  size = 'sm',
}: {
  standard: number;
  weighted: number;
  format: (n: number) => string;
  lowerIsBetter?: boolean | null;
  size?: 'sm' | 'lg';
}) {
  const diff = weighted - standard;
  const tone = toneOf(standard, weighted, lowerIsBetter);
  const Icon = diff < 0 ? ArrowDown : diff > 0 ? ArrowUp : Minus;
  const usePct = standard !== 0 && lowerIsBetter !== null;
  const text = diff === 0 ? 'No change' : usePct ? `${Math.abs((diff / standard) * 100).toFixed(1)}%` : format(Math.abs(diff));
  const words = diff === 0 ? 'Same in both plans' : `Weighted is ${format(Math.abs(diff))} ${diff < 0 ? 'lower' : 'higher'} than standard`;
  return (
    <span className={`delta-pill ${tone} ${size}`} title={words}>
      <Icon size={size === 'lg' ? 16 : 13} aria-hidden />
      <span className="num">{text}</span>
      <span className="sr-only">{words}</span>
    </span>
  );
}

/** Colour key for the two methods. */
export function MethodLegend() {
  return (
    <div className="method-legend" aria-label="Colour key">
      <span className="method-chip std">
        <i aria-hidden /> Standard RBS <small>first scheduled, first served</small>
      </span>
      <span className="method-chip wgt">
        <i aria-hidden /> Passenger-weighted RBS <small>fuller flights land first</small>
      </span>
    </div>
  );
}

/** The run's objective, large: both totals, their bars and how much the weighted plan saves. */
export function HeadlineCompare({
  label,
  hint,
  unit,
  standard,
  weighted,
}: {
  label: string;
  hint: string;
  unit: string;
  standard: number;
  weighted: number;
}) {
  const s = useCountUp(standard);
  const w = useCountUp(weighted);
  const diff = weighted - standard;
  const tone = toneOf(standard, weighted, true);
  const fmt = (n: number) => `${n.toLocaleString('en-US')} ${unit}`;
  return (
    <section className="card mc-hero" data-enter aria-label={label}>
      <div className="mc-hero-head">
        <span className="mc-label">{label}</span>
        <span className="small muted">{hint}</span>
      </div>
      <div className="mc-hero-grid">
        <div className="mc-side std">
          <span className="mc-tag">
            <i aria-hidden /> Standard
          </span>
          <strong className="num">{s}</strong>
          <span className="mc-unit">{unit}</span>
        </div>
        <div className="mc-side wgt">
          <span className="mc-tag">
            <i aria-hidden /> Passenger-weighted
          </span>
          <strong className="num">{w}</strong>
          <span className="mc-unit">{unit}</span>
        </div>
      </div>
      <div className={`mc-verdict ${tone}`}>
        <DeltaPill standard={standard} weighted={weighted} format={fmt} size="lg" />
        <span>
          {diff === 0 ? (
            'Both plans give the same total.'
          ) : (
            <>
              Weighted plan {diff < 0 ? 'saves' : 'adds'} <b className="num">{fmt(Math.abs(diff))}</b> {diff < 0 ? 'compared with' : 'over'} standard
            </>
          )}
        </span>
      </div>
    </section>
  );
}

/** How far any airline's share of delay moved, against the tolerance the run allows. */
export function FairnessGauge({ shift, tolerance }: { shift: number; tolerance: number }) {
  const over = shift > tolerance;
  const scale = Math.max(tolerance * 1.5, shift * 1.15, 1);
  const shown = useCountUp(shift, 2);
  return (
    <section className={`card mc-fair${over ? ' over' : ''}`} data-enter aria-label="Airline share shift">
      <span className="mc-label">Airline share shift</span>
      <div className="mc-fair-value">
        <strong className="num">{shown}</strong>
        <span className="mc-unit">pp</span>
      </div>
      <div className="mc-gauge" aria-hidden>
        <i style={{ '--w': `${(shift / scale) * 100}%` } as CSSProperties} />
        <span className="mc-limit" style={{ left: `${(tolerance / scale) * 100}%` }}>
          <em className="num">{tolerance} pp limit</em>
        </span>
      </div>
      <span className={`badge ${over ? 'bad' : 'ok'}`}>
        {over ? <TriangleAlert size={13} aria-hidden /> : <CheckCircle2 size={13} aria-hidden />}
        {over ? `Above the ${tolerance} pp tolerance` : `Within the ${tolerance} pp tolerance`}
      </span>
      <p className="small muted">Largest change in any airline's share of the total delay, weighted against standard.</p>
    </section>
  );
}

export interface ScoreRow {
  label: string;
  hint?: ReactNode;
  standard: number;
  weighted: number;
  format: (n: number) => string;
  /** true: lower is better; false: higher is better; null: neither (e.g. runtime). */
  lowerIsBetter?: boolean | null;
}

/** Every other metric as one row: the standard value, the weighted value, then the change. */
export function Scorecard({ rows, title = 'All metrics' }: { rows: ScoreRow[]; title?: string }) {
  return (
    <section className="card mc-score" data-enter aria-labelledby="mc-score-title">
      <div className="card-head">
        <h3 id="mc-score-title">{title}</h3>
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Metric</th>
              <th className="mc-col std">
                <span className="mc-col-tag">
                  <i aria-hidden /> Standard RBS
                </span>
              </th>
              <th className="mc-col wgt">
                <span className="mc-col-tag">
                  <i aria-hidden /> Passenger-weighted
                </span>
              </th>
              <th className="r">Change</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.label}>
                <td>
                  <span className="mc-metric">{r.label}</span>
                  {r.hint && <span className="mc-metric-hint">{r.hint}</span>}
                </td>
                <td className="mc-cell std num">{r.format(r.standard)}</td>
                <td className="mc-cell wgt num">{r.format(r.weighted)}</td>
                <td className="r">
                  {/* undefined defaults to lower-is-better; null (runtime) stays neutral */}
                  <DeltaPill standard={r.standard} weighted={r.weighted} format={r.format} lowerIsBetter={r.lowerIsBetter === undefined ? true : r.lowerIsBetter} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
