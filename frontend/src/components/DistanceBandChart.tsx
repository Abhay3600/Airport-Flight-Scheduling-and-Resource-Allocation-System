import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { DistanceBand, Metrics } from '../api/types';
import { BAND_LABEL, num } from '../lib/format';

const BANDS: DistanceBand[] = ['<500', '500-1000', '>1000'];

/** Flight delay by final-leg distance, standard vs passenger-weighted. Same pattern as AirlineDelayChart:
 *  grouped bars in one hue family, direct labels, and a data table as the accessible fallback. */
export function DistanceBandChart({ standard, weighted }: { standard: Metrics; weighted: Metrics }) {
  const std = new Map((standard.delay_per_band ?? []).map((d) => [d.band, d.flight_delay]));
  const wgt = new Map((weighted.delay_per_band ?? []).map((d) => [d.band, d.flight_delay]));
  const rows = BANDS.map((b) => ({ band: BAND_LABEL[b], standard: std.get(b) ?? 0, weighted: wgt.get(b) ?? 0 }));

  return (
    <div className="stack">
      <div className="legend" aria-hidden>
        <span>
          <span className="swatch" style={{ background: 'var(--chart-standard)' }} />
          Standard RBS
        </span>
        <span>
          <span className="swatch" style={{ background: 'var(--chart-weighted)' }} />
          Passenger-weighted RBS
        </span>
      </div>
      <div
        className="chart-box"
        role="img"
        aria-label={`Delay minutes by distance flown into the hub. ${rows.map((r) => `${r.band}: standard ${r.standard}, weighted ${r.weighted}`).join('; ')}.`}
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} margin={{ top: 22, right: 8, left: 0, bottom: 0 }} barGap={2}>
            <CartesianGrid vertical={false} stroke="var(--color-border)" />
            <XAxis dataKey="band" tick={{ fill: 'var(--color-muted-foreground)', fontSize: 12 }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fill: 'var(--color-muted-foreground)', fontSize: 12 }} axisLine={false} tickLine={false} width={48} tickFormatter={(v: number) => num(v)} />
            <Tooltip
              cursor={{ fill: 'var(--color-row-highlight)' }}
              contentStyle={{ background: 'var(--color-card)', border: '1px solid var(--color-border)', borderRadius: 6, fontSize: 13 }}
              formatter={(v: number, key: string) => [`${num(v)} min`, key === 'standard' ? 'Standard RBS' : 'Weighted RBS']}
            />
            <Bar dataKey="standard" fill="var(--chart-standard)" radius={[3, 3, 0, 0]} isAnimationActive={false}>
              <LabelList dataKey="standard" position="top" fontSize={11} fill="var(--color-muted-foreground)" />
            </Bar>
            <Bar dataKey="weighted" fill="var(--chart-weighted)" radius={[3, 3, 0, 0]} isAnimationActive={false}>
              <LabelList dataKey="weighted" position="top" fontSize={11} fill="var(--color-foreground)" />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div className="table-wrap">
        <table>
          <caption className="sr-only">Delay by final-leg distance, standard versus passenger-weighted RBS</caption>
          <thead>
            <tr>
              <th>Final leg</th>
              <th className="r">Standard (min)</th>
              <th className="r">Weighted (min)</th>
              <th className="r">Change</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.band}>
                <td>{r.band}</td>
                <td className="r num">{num(r.standard)}</td>
                <td className="r num">{num(r.weighted)}</td>
                <td className="r num">
                  {r.weighted - r.standard > 0 ? '+' : ''}
                  {num(r.weighted - r.standard)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
