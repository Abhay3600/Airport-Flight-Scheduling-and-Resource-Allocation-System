import { ArrowLeft, RotateCcw } from 'lucide-react';
import { useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api/client';
import { ApiError } from '../api/errors';
import type { Method, RunDetail, Schedule } from '../api/types';
import { useAuth } from '../auth';
import { AirlineDelayChart } from '../components/AirlineDelayChart';
import { DistanceBandChart } from '../components/DistanceBandChart';
import { KpiSingle } from '../components/Kpi';
import { FairnessGauge, HeadlineCompare, MethodLegend, Scorecard } from '../components/MethodCompare';
import { PageHero } from '../components/premium';
import { ScheduleTable } from '../components/ScheduleTable';
import { ErrorNotice, Loading, Notice, StatusBadge, ValidBadge } from '../components/ui';
import { dateTime, finalLegKm, hhmm, METHOD_LABEL, num, pct, routeText, RULE_LABEL, runCode, scenarioCode, slotWindow } from '../lib/format';
import { useEntrance } from '../lib/motion';
import { useAsync } from '../lib/useAsync';

const FLAG_TEXT: Record<string, string> = {
  SHARE_CONSTRAINED: 'Airline-share constraint was applied (branch-and-bound).',
  TIME_LIMIT: 'Solver stopped at its time limit; best result found is shown.',
  FALLBACK_STANDARD: 'No better result within the limit; the standard RBS result is used.',
  MOCK_DATA: 'Mock mode: greedy stand-in, not the real Hungarian / SCIP result.',
};

export default function RunDashboardPage() {
  const id = Number(useParams().id);
  const { data: run, error, loading } = useAsync(() => api.getRun(id), [id]);

  if (loading && !run) return <Loading label="Loading run…" />;
  if (error)
    return (
      <div className="stack">
        <BackLink />
        <ErrorNotice error={error.status === 404 ? new ApiError(404, 'Run not found. It or its scenario may have been deleted.') : error} />
      </div>
    );
  if (!run) return null;
  return <Dashboard run={run} />;
}

function BackLink() {
  return (
    <Link to="/runs" className="small" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
      <ArrowLeft size={14} aria-hidden /> Run history
    </Link>
  );
}

function Dashboard({ run }: { run: RunDetail }) {
  const { isCoordinator } = useAuth();
  const root = useRef<HTMLDivElement>(null);
  useEntrance(root, [run.run_id]);
  const navigate = useNavigate();
  const [rerunning, setRerunning] = useState(false);
  const [rerunError, setRerunError] = useState<string | null>(null);
  const get = (m: Method) => run.schedules.find((s) => s.method === m);
  const baseline = get('BASELINE');
  const standard = get('STANDARD_RBS');
  const weighted = get('WEIGHTED_RBS');
  const runwayName = new Map(run.scenario.runways.map((r) => [r.runway_id, r.runway_name]));

  async function rerun() {
    setRerunning(true);
    setRerunError(null);
    try {
      const again = await api.rerun(run.run_id);
      navigate(`/runs/${again.run_id}`);
    } catch (err) {
      setRerunError((err as Error).message);
    } finally {
      setRerunning(false);
    }
  }

  const ev = run.event;

  return (
    <div className="stack" ref={root}>
      <PageHero
        compact
        title={`Run-${run.run_id}`}
        badges={
          <>
            <StatusBadge status={run.status} />
            {run.rerun_of !== null &&
              (run.reproducible ? (
                <span className="badge ok">Reproduces {runCode(run.rerun_of)}</span>
              ) : (
                <span className="badge bad">Reproducibility failure vs {runCode(run.rerun_of)}</span>
              ))}
          </>
        }
        sub={
          <>
            Run by <b>{run.username}</b> on <span className="num">{dateTime(run.created_at)}</span>
          </>
        }
        actions={
          isCoordinator && (
            <button type="button" className="btn" onClick={rerun} disabled={rerunning}>
              {rerunning ? <span className="spinner" aria-hidden /> : <RotateCcw size={16} aria-hidden />}
              Run again
            </button>
          )
        }
        footer={
          <dl className="run-facts">
            <div>
              <dt>Scenario</dt>
              <dd>
                <Link to={`/scenarios/${run.scenario_id}`} className="num">
                  {scenarioCode(run.scenario_id)}
                </Link>
              </dd>
            </div>
            <div>
              <dt>Disruption</dt>
              <dd>
                {ev ? (
                  <>
                    <span className="mono">{runwayName.get(ev.runway_id)}</span>{' '}
                    {ev.reduced_rate === 0 ? 'closed' : <>at <span className="num">{ev.reduced_rate}</span>/h</>}{' '}
                    <span className="num">
                      {hhmm(ev.start_time)}–{hhmm(ev.end_time)}
                    </span>
                  </>
                ) : (
                  <span className="muted">None</span>
                )}
              </dd>
            </div>
            <div>
              <dt>Max delay</dt>
              <dd>
                <span className="num">{run.max_delay}</span> min
              </dd>
            </div>
            <div>
              <dt>Fairness tolerance</dt>
              <dd>
                <span className="num">{run.fairness_tolerance}</span> pp
              </dd>
            </div>
            <div>
              <dt>Historic weight</dt>
              <dd>
                <span className="num">{run.historic_weight}</span>×
              </dd>
            </div>
            <div>
              <dt>Exemptions</dt>
              <dd
                title={
                  run.exemptions_on
                    ? `Airborne ${run.announce_lead} min before start, or final leg over ${num(run.exemption_radius_km ?? 0)} km; max airborne delay ${run.max_airborne_delay} min`
                    : undefined
                }
              >
                {run.exemptions_on ? (
                  <>
                    <span className="num">{num(run.exemption_radius_km ?? 0)}</span> km · <span className="num">{run.max_airborne_delay}</span> min
                  </>
                ) : (
                  <span className="muted">Off</span>
                )}
              </dd>
            </div>
          </dl>
        }
      />

      {rerunError && <Notice tone="error">{rerunError}</Notice>}
      {run.rerun_of !== null && run.reproducible === false && (
        <Notice tone="error" title="Reproducibility failure.">
          This re-run gave different schedules or metrics from {runCode(run.rerun_of)} (runtime excluded), so the result is not reproducible.
        </Notice>
      )}
      {run.status === 'FAILED' && (
        <Notice tone="error" title="Run failed.">
          {run.failure_reason ?? 'No reason was recorded.'}
        </Notice>
      )}
      {run.status === 'BASELINE_ONLY' && <Notice tone="warn">{run.failure_reason ?? 'RBS needs a capacity-drop event.'}</Notice>}
      {run.status !== 'FAILED' && run.schedules.length === 0 && <p className="empty card">No results.</p>}

      {run.schedules.length > 0 && (
        <section className="card" aria-labelledby="schedule-table">
          <div className="card-head">
            <h2 id="schedule-table">Schedules by flight</h2>
          </div>
          <div style={{ paddingTop: 'var(--space-3)' }}>
            <ScheduleTable run={run} />
          </div>
        </section>
      )}

      {run.schedules.length > 0 && <Validity schedules={run.schedules} />}

      {standard?.metrics && weighted?.metrics && (
        <Comparison run={run} standard={standard} weighted={weighted} />
      )}

      {run.status === 'BASELINE_ONLY' && baseline?.metrics && <BaselineStats schedule={baseline} />}

      <Violations run={run} />
    </div>
  );
}

function Validity({ schedules }: { schedules: Schedule[] }) {
  return (
    <section className="card" aria-labelledby="validity">
      <div className="card-head">
        <h2 id="validity">Verification</h2>
        <span className="small muted">Every schedule is independently re-checked against the operating rules</span>
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Method</th>
              <th>Verifier</th>
              <th>Solver status</th>
              <th className="r">Runtime</th>
              <th>Notes</th>
            </tr>
          </thead>
          <tbody>
            {schedules.map((s) => (
              <tr key={s.schedule_id}>
                <td>{METHOD_LABEL[s.method]}</td>
                <td>
                  <ValidBadge valid={s.is_valid} count={s.violations.length} />
                </td>
                <td className="mono small">{s.solver_status}</td>
                <td className="r num">{s.metrics ? `${num(s.metrics.runtime_ms)} ms` : '—'}</td>
                <td className="small wrap-cell">
                  {s.flags.length ? s.flags.map((f) => FLAG_TEXT[f] ?? f).join(' ') : <span className="muted">—</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Comparison({ run, standard, weighted }: { run: RunDetail; standard: Schedule; weighted: Schedule }) {
  const S = standard.metrics!;
  const W = weighted.metrics!;
  const shift = W.airline_share_shift ?? 0;
  const anyUnassigned = S.unassigned_count > 0 || W.unassigned_count > 0;
  const min = (n: number) => `${num(n)} min`;
  const exempt = run.exempt_flight_ids ?? [];
  const diverted = run.diverted_flight_ids ?? [];
  const hasBands = (S.delay_per_band?.length ?? 0) > 0;

  return (
    <>
      <section aria-labelledby="comparison" className="stack">
        <div className="mc-head">
          <div>
            <h2 id="comparison">Standard vs passenger-weighted RBS</h2>
            <p className="small muted">
              Both re-plans of the same disruption · <span className="num">{run.affected_flight_ids.length}</span> flights affected by the capacity drop
            </p>
          </div>
          <MethodLegend />
        </div>
        {anyUnassigned && (
          <Notice tone="info" title="Some flights could not be placed within the maximum delay.">
            Unassigned flights are left out of the delay totals, so the passenger-delay comparison is for information only in this run.
          </Notice>
        )}
        {diverted.length > 0 && (
          <Notice tone="warn" title={`${diverted.length} exempt flight${diverted.length === 1 ? '' : 's'} diverted.`}>
            No runway slot was free within the {run.max_airborne_delay}-minute airborne limit. Diverted flights are left out of the delay totals,
            so read the totals together with this count.
          </Notice>
        )}
        <div className="mc-top">
          <HeadlineCompare
            label="Total passenger delay"
            hint="The objective · lower is better"
            unit="pax·min"
            standard={S.total_passenger_delay}
            weighted={W.total_passenger_delay}
          />
          <FairnessGauge shift={shift} tolerance={run.fairness_tolerance} />
        </div>
        <Scorecard
          rows={[
            { label: 'Total flight delay', hint: 'Sum of every flight’s delay', standard: S.total_flight_delay, weighted: W.total_flight_delay, format: min },
            { label: 'Max single-flight delay', hint: 'Worst delay any one flight gets', standard: S.max_flight_delay, weighted: W.max_flight_delay, format: min },
            ...(run.exemptions_on
              ? [{ label: 'Ground delay', hint: 'Held flights only', standard: S.ground_delay ?? 0, weighted: W.ground_delay ?? 0, format: min }]
              : []),
            { label: 'Unassigned flights', hint: 'No slot within the maximum delay', standard: S.unassigned_count, weighted: W.unassigned_count, format: (n: number) => num(n) },
            { label: 'Passengers without a slot', standard: S.unassigned_passengers, weighted: W.unassigned_passengers, format: (n: number) => num(n) },
            { label: 'Runway utilization', hint: 'Higher is better', standard: S.runway_utilization, weighted: W.runway_utilization, format: (n: number) => pct(n, 2), lowerIsBetter: false },
            { label: 'Runtime', hint: 'Solver time, for information', standard: S.runtime_ms, weighted: W.runtime_ms, format: (n: number) => `${num(n)} ms`, lowerIsBetter: null },
          ]}
        />
        {run.exemptions_on && (
          <div className="kpis">
            <KpiSingle label="Exempt flights" value={num(exempt.length)}>
              <span className="small muted">
                Of <span className="num">{run.affected_flight_ids.length}</span> affected · <span className="num">{num(diverted.length)}</span> diverted
              </span>
            </KpiSingle>
            <KpiSingle label="Airborne delay (exempt flights)" value={min(W.airborne_delay ?? 0)}>
              <span className="small muted">The same in both re-plans</span>
            </KpiSingle>
          </div>
        )}
      </section>

      <div className="grid-2">
        <section className="card" aria-labelledby="per-airline">
          <div className="card-head">
            <h2 id="per-airline">Delay per airline</h2>
          </div>
          <div className="card-body">
            <AirlineDelayChart airlines={run.scenario.airlines} standard={S} weighted={W} />
          </div>
        </section>
        <section className="card" aria-labelledby="unassigned">
          <div className="card-head">
            <h2 id="unassigned">Unassigned flights</h2>
          </div>
          <Unassigned run={run} schedules={[standard, weighted]} />
        </section>
      </div>

      {(hasBands || run.exemptions_on) && (
        <div className="grid-2">
          {hasBands && (
            <section className="card" aria-labelledby="per-distance">
              <div className="card-head">
                <h2 id="per-distance">Delay by distance flown</h2>
              </div>
              <div className="card-body">
                <DistanceBandChart standard={S} weighted={W} />
              </div>
            </section>
          )}
          {run.exemptions_on && (
            <section className="card" aria-labelledby="exempt-list">
              <div className="card-head">
                <h2 id="exempt-list">Exempt flights</h2>
                <span className="small muted">Landed first, in arrival order, in both re-plans</span>
              </div>
              <ExemptFlights run={run} schedule={weighted} />
            </section>
          )}
        </div>
      )}
    </>
  );
}

function Unassigned({ run, schedules }: { run: RunDetail; schedules: Schedule[] }) {
  const flight = new Map(run.scenario.flights.map((f) => [f.flight_id, f]));
  const diverted = new Set(run.diverted_flight_ids ?? []); // listed with the exempt flights instead
  const rows = schedules.flatMap((s) =>
    s.entries.filter((e) => e.runway_id === null && !diverted.has(e.flight_id)).map((e) => ({ method: s.method, f: flight.get(e.flight_id)! })),
  );
  if (rows.length === 0) return <p className="empty">Every affected flight got a slot within the maximum delay.</p>;
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Method</th>
            <th>Flight</th>
            <th>Scheduled</th>
            <th className="r">Passengers</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ method, f }) => (
            <tr key={`${method}-${f.flight_id}`}>
              <td>{METHOD_LABEL[method]}</td>
              <td className="mono">{f.flight_number}</td>
              <td className="num">{hhmm(f.scheduled_arrival)}</td>
              <td className="r num">{f.passengers}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ExemptFlights({ run, schedule }: { run: RunDetail; schedule: Schedule }) {
  const flight = new Map(run.scenario.flights.map((f) => [f.flight_id, f]));
  const runway = new Map(run.scenario.runways.map((r) => [r.runway_id, r.runway_name]));
  const entry = new Map(schedule.entries.map((e) => [e.flight_id, e]));
  const announce = run.event ? run.event.start_time - (run.announce_lead ?? 0) : null;
  const rows = (run.exempt_flight_ids ?? []).map((id) => flight.get(id)!).sort((a, b) => a.scheduled_arrival - b.scheduled_arrival);
  if (rows.length === 0) return <p className="empty">No affected flight was airborne or beyond the exemption distance.</p>;
  return (
    <div className="table-wrap tall">
      <table>
        <thead>
          <tr>
            <th>Flight</th>
            <th>Route</th>
            <th>Why exempt</th>
            <th>Slot</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((f) => {
            const e = entry.get(f.flight_id);
            const lastDep = f.legs?.length ? f.legs[f.legs.length - 1].dep_time : null;
            const airborne = announce !== null && lastDep !== null && lastDep <= announce;
            const km = finalLegKm(f);
            return (
              <tr key={f.flight_id}>
                <td className="mono">{f.flight_number}</td>
                <td className="mono small">{routeText(f) ?? '—'}</td>
                <td className="small">
                  {airborne ? `Airborne since ${hhmm(lastDep)}` : `${num(km ?? 0)} km final leg`}
                </td>
                <td>
                  {e?.runway_id == null ? (
                    <span className="badge bad">Diverted</span>
                  ) : (
                    <>
                      <span className="num">
                        {runway.get(e.runway_id)} {slotWindow(e.slot_start, run.scenario.bin_minutes)}
                      </span>{' '}
                      <span className={`num small ${e.delay ? '' : 'muted'}`}>+{e.delay}</span>
                    </>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function BaselineStats({ schedule }: { schedule: Schedule }) {
  const m = schedule.metrics!;
  return (
    <section aria-labelledby="baseline-metrics" className="stack">
      <h2 id="baseline-metrics">Baseline schedule</h2>
      <div className="kpis">
        <KpiSingle label="Total flight delay" value={`${num(m.total_flight_delay)} min`} />
        <KpiSingle label="Total passenger delay" value={`${num(m.total_passenger_delay)} pax·min`} />
        <KpiSingle label="Max single-flight delay" value={`${num(m.max_flight_delay)} min`} />
        <KpiSingle label="Runway utilization" value={pct(m.runway_utilization, 2)} />
        <KpiSingle label="Runtime" value={`${num(m.runtime_ms)} ms`} />
      </div>
    </section>
  );
}

function Violations({ run }: { run: RunDetail }) {
  const flight = new Map(run.scenario.flights.map((f) => [f.flight_id, f.flight_number]));
  const runway = new Map(run.scenario.runways.map((r) => [r.runway_id, r.runway_name]));
  const rows = run.schedules.flatMap((s) => s.violations.map((v, i) => ({ s, v, i })));
  if (rows.length === 0) return null;
  return (
    <section className="card kpi bad" aria-labelledby="violations" style={{ padding: 0 }}>
      <div className="card-head">
        <h2 id="violations" style={{ color: 'var(--color-destructive)' }}>
          Hard-rule violations ({rows.length})
        </h2>
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Method</th>
              <th>Rule</th>
              <th>Flight</th>
              <th>Runway</th>
              <th>Detail</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ s, v, i }) => (
              <tr key={`${s.schedule_id}-${i}`}>
                <td>{METHOD_LABEL[s.method]}</td>
                <td>
                  <span className="badge bad">{v.rule_code}</span> <span className="small">{RULE_LABEL[v.rule_code]}</span>
                </td>
                <td className="mono">{v.flight_id !== null ? flight.get(v.flight_id) ?? v.flight_id : '—'}</td>
                <td className="mono">{v.runway_id !== null ? runway.get(v.runway_id) ?? v.runway_id : '—'}</td>
                <td style={{ whiteSpace: 'normal' }}>{v.detail}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
