import { Ban, Play } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api/client';
import { ApiError } from '../api/errors';
import { DayTimeline, EmptyState, MiniBars, RangeField } from '../components/premium';
import { ErrorNotice, Loading, Notice } from '../components/ui';
import { hhmm, num, scenarioCode } from '../lib/format';
import { useAsync } from '../lib/useAsync';

const STAGES = ['Optimised baseline', 'First-scheduled re-plan', 'Passenger-weighted re-plan', 'Independent verification'];

export default function RunNewPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const scenarios = useAsync(() => api.listScenarios(), []);
  const [scenarioId, setScenarioId] = useState(params.get('scenario') ?? '');
  const detail = useAsync(() => (scenarioId ? api.getScenario(Number(scenarioId)) : Promise.resolve(null)), [scenarioId]);
  const [eventId, setEventId] = useState('');
  // Defaults from PRD §9: max delay 120 min, tolerance 5 pp, historic weight 3.
  const [maxDelay, setMaxDelay] = useState(120);
  const [tolerance, setTolerance] = useState(5);
  const [historicWeight, setHistoricWeight] = useState(3);
  // Distance-based exemptions: flights already airborne, or from far away, can't be held on the ground.
  const [exemptions, setExemptions] = useState(true);
  const [announceLead, setAnnounceLead] = useState(60);
  const [radiusKm, setRadiusKm] = useState(1000);
  const [maxAirborne, setMaxAirborne] = useState(60);
  const [runError, setRunError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [running, setRunning] = useState(false);

  // Default to the newest scenario that has a disruption to re-plan (else the newest one).
  useEffect(() => {
    if (scenarioId || !scenarios.data?.length) return;
    const withEvent = scenarios.data.find((s) => s.event_count > 0);
    setScenarioId(String((withEvent ?? scenarios.data[0]).scenario_id));
  }, [scenarios.data, scenarioId]);
  useEffect(() => {
    setEventId(detail.data?.events[0] ? String(detail.data.events[0].event_id) : '');
  }, [detail.data]);

  const scenario = scenarios.data?.find((s) => String(s.scenario_id) === scenarioId);
  const runwayName = useMemo(() => new Map(detail.data?.runways.map((r) => [r.runway_id, r.runway_name])), [detail.data]);
  const event = detail.data?.events.find((e) => String(e.event_id) === eventId) ?? null;
  const hasRoutes = !!detail.data?.flights.some((f) => f.legs?.length);
  const airborneLimit = Math.min(maxAirborne, maxDelay); // can't exceed the maximum delay
  const canExempt = !!event && hasRoutes; // without routes no flight can qualify
  const exemptionsOn = exemptions && canExempt;

  async function onSubmit(ev: FormEvent) {
    ev.preventDefault();
    if (!scenarioId) return;
    setRunError(null);
    setFieldErrors({});
    setRunning(true);
    try {
      const run = await api.createRun({
        scenario_id: Number(scenarioId),
        event_id: eventId ? Number(eventId) : null,
        max_delay: maxDelay,
        fairness_tolerance: tolerance,
        historic_weight: historicWeight,
        exemptions: exemptionsOn,
        announce_lead: announceLead,
        exemption_radius_km: radiusKm,
        max_airborne_delay: airborneLimit,
      });
      navigate(`/runs/${run.run_id}`); // UC-04 step 8: dashboard opens
    } catch (err) {
      if (err instanceof ApiError) setFieldErrors(err.fieldErrors);
      setRunError((err as Error).message);
      setRunning(false);
    }
  }

  if (scenarios.loading && !scenarios.data) return <Loading />;

  if (scenarios.data?.length === 0)
    return (
      <div className="card">
        <EmptyState
          icon={Play}
          title="Nothing to run yet"
          text="Run All needs a scenario. Create a simulated airport day first, then come back to re-plan it."
          action={
            <Link className="btn primary" to="/scenarios">
              Go to scenarios
            </Link>
          }
        />
      </div>
    );

  return (
    <form className="stack" onSubmit={onSubmit} noValidate aria-busy={running}>
      <div className="page-head" style={{ marginBottom: 0 }}>
        <div>
          <p className="eyebrow">Workspace · Run All</p>
          <h1>Run All</h1>
          <p className="sub">Choose a day and a disruption. The console builds the optimised baseline, re-plans it both ways and verifies every schedule.</p>
        </div>
      </div>
      <ErrorNotice error={scenarios.error} />
      {runError && <Notice tone="error">{runError}</Notice>}

      <div className="run-layout">
        <div className="stack">
          {/* ---------------------------------------------------------- 1. scenario */}
          <section className="card step" aria-labelledby="step-1">
            <div className="step-head">
              <span className="step-num">1</span>
              <div>
                <h2 id="step-1">Scenario</h2>
                <p>The simulated airport day to plan.</p>
              </div>
            </div>
            <div className="pick-grid pick-scroll" role="radiogroup" aria-labelledby="step-1">
              {[...(scenarios.data ?? [])]
                .sort((a, b) => Number(b.event_count > 0) - Number(a.event_count > 0) || b.scenario_id - a.scenario_id)
                .map((s) => (
                <button
                  key={s.scenario_id}
                  type="button"
                  role="radio"
                  aria-checked={String(s.scenario_id) === scenarioId}
                  className="pick"
                  disabled={running}
                  onClick={() => setScenarioId(String(s.scenario_id))}
                >
                  <span className="pick-title">
                    <b>{scenarioCode(s.scenario_id)}</b>
                    <span>seed {s.seed}</span>
                  </span>
                  <MiniBars values={s.hourly_arrivals ?? []} firstHour={Math.floor(s.day_start / 60)} height={34} label={`Arrival profile of scenario ${s.scenario_id}`} />
                  <span className="pick-sub">
                    {s.n_flights} arrivals · {s.n_runways} runways · {s.event_count} events
                  </span>
                </button>
              ))}
            </div>
            {fieldErrors.scenario_id && <p className="small" style={{ color: 'var(--color-destructive)' }}>{fieldErrors.scenario_id}</p>}
          </section>

          {/* ---------------------------------------------------------- 2. disruption */}
          <section className="card step" aria-labelledby="step-2">
            <div className="step-head">
              <span className="step-num">2</span>
              <div>
                <h2 id="step-2">Disruption</h2>
                <p>The capacity drop to re-plan around.</p>
              </div>
            </div>
            {detail.loading && !detail.data ? (
              <Loading label="Loading events…" />
            ) : (
              <div className="pick-grid" role="radiogroup" aria-labelledby="step-2">
                {detail.data?.events.map((e) => (
                  <button
                    key={e.event_id}
                    type="button"
                    role="radio"
                    aria-checked={String(e.event_id) === eventId}
                    className="pick"
                    disabled={running}
                    onClick={() => setEventId(String(e.event_id))}
                  >
                    <span className="pick-title">
                      <b>{runwayName.get(e.runway_id)}</b>
                      <span>{e.reduced_rate === 0 ? 'Closed' : `Cut to ${e.reduced_rate}/h`}</span>
                    </span>
                    <DayTimeline dayStart={detail.data!.day_start} dayEnd={detail.data!.day_end} start={e.start_time} end={e.end_time} closed={e.reduced_rate === 0} />
                    <span className="pick-sub">
                      {hhmm(e.start_time)}–{hhmm(e.end_time)} · {e.end_time - e.start_time} min{e.reason ? ` · ${e.reason}` : ''}
                    </span>
                  </button>
                ))}
                <button type="button" role="radio" aria-checked={eventId === ''} className="pick" disabled={running} onClick={() => setEventId('')}>
                  <span className="pick-title">
                    <b>No disruption</b>
                  </span>
                  <span className="pick-sub" style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <Ban size={15} aria-hidden /> Baseline only. Re-planning needs a capacity drop.
                  </span>
                </button>
              </div>
            )}
            {scenario && (
              <p className="small" style={{ marginTop: 12 }}>
                <Link to={`/scenarios/${scenario.scenario_id}`}>Add or review disruption events for {scenarioCode(scenario.scenario_id)}</Link>
              </p>
            )}
          </section>

          {/* ---------------------------------------------------------- 3. parameters */}
          <section className="card step" aria-labelledby="step-3">
            <div className="step-head">
              <span className="step-num">3</span>
              <div>
                <h2 id="step-3">Parameters</h2>
                <p>Limits every plan must respect.</p>
              </div>
            </div>
            <div className="param-grid">
              <RangeField id="max_delay" label="Maximum delay" value={maxDelay} min={15} max={360} step={15} unit="min" hint="Same limit for all three plans" onChange={setMaxDelay} disabled={running} />
              <RangeField id="fairness_tolerance" label="Fairness tolerance" value={tolerance} min={0} max={20} step={0.5} unit="pp" hint="Max change in any airline's delay share" onChange={setTolerance} disabled={running} />
              <RangeField id="historic_weight" label="Historic-slot weight" value={historicWeight} min={1} max={10} step={0.5} unit="×" hint="Priority of historic slots in the baseline" onChange={setHistoricWeight} disabled={running} />
            </div>
            <div className="exempt-block">
              <label className="checkbox">
                <input type="checkbox" checked={exemptionsOn} onChange={(e) => setExemptions(e.target.checked)} disabled={running || !canExempt} />
                Distance-based exemptions
              </label>
              <p className="small muted">
                Flights already in the air when the disruption is announced, or coming from far away, can't be held on the ground. They land first,
                in arrival order, in both re-plans.
              </p>
              {event && !hasRoutes && detail.data && (
                <Notice tone="info">This scenario has no route data, so no flight can be exempt. Create a new scenario to use exemptions.</Notice>
              )}
              {exemptionsOn && (
                <div className="param-grid">
                  <RangeField id="announce_lead" label="Announced before start" value={announceLead} min={0} max={180} step={15} unit="min" hint="Flights airborne by then are exempt" onChange={setAnnounceLead} disabled={running} />
                  <RangeField id="exemption_radius_km" label="Exemption distance" value={radiusKm} min={0} max={3000} step={100} unit="km" hint="Final leg longer than this is exempt" onChange={setRadiusKm} disabled={running} />
                  <RangeField id="max_airborne_delay" label="Max airborne delay" value={airborneLimit} min={15} max={maxDelay} step={15} unit="min" hint="Longer than this, an exempt flight diverts" onChange={setMaxAirborne} disabled={running} />
                </div>
              )}
            </div>
            {Object.keys(fieldErrors).length > 0 && (
              <Notice tone="error">{Object.entries(fieldErrors).map(([k, v]) => `${k}: ${v}`).join(' · ')}</Notice>
            )}
          </section>
        </div>

        {/* ---------------------------------------------------------- sticky summary */}
        <aside className="card run-summary" aria-label="Run summary">
          <div className="run-summary-head">
            <p className="eyebrow">Run summary</p>
            <h2>{scenario ? scenarioCode(scenario.scenario_id) : 'Choose a scenario'}</h2>
            {scenario && (
              <p className="small" style={{ color: 'rgb(255 255 255 / 0.7)', marginTop: 4 }}>
                {scenario.n_flights} arrivals · {num(scenario.total_passengers ?? 0)} passengers
              </p>
            )}
          </div>
          <div className="run-summary-body">
            <div className="sum-row">
              <span>Disruption</span>
              <b>
                {event
                  ? `${runwayName.get(event.runway_id)} ${event.reduced_rate === 0 ? 'closed' : `at ${event.reduced_rate}/h`} ${hhmm(event.start_time)}–${hhmm(event.end_time)}`
                  : 'None (baseline only)'}
              </b>
            </div>
            <div className="sum-row">
              <span>Maximum delay</span>
              <b className="num">{maxDelay} min</b>
            </div>
            <div className="sum-row">
              <span>Fairness tolerance</span>
              <b className="num">{tolerance} pp</b>
            </div>
            <div className="sum-row">
              <span>Historic-slot weight</span>
              <b className="num">{historicWeight}×</b>
            </div>
            <div className="sum-row">
              <span>Exemptions</span>
              <b className="num">{exemptionsOn ? `${num(radiusKm)} km · ${airborneLimit} min` : 'Off'}</b>
            </div>
            <div>
              <p className="eyebrow" style={{ marginBottom: 8 }}>
                What runs
              </p>
              <ol className={`pipeline${running ? ' running' : ''}`}>
                {STAGES.map((s, i) => (
                  <li key={s} style={!event && (i === 1 || i === 2) ? { opacity: 0.4 } : undefined}>
                    <span className="pipe-dot">{i + 1}</span>
                    {s}
                  </li>
                ))}
              </ol>
            </div>
            {!event && detail.data && <Notice tone="warn">Without a disruption only the baseline runs.</Notice>}
            <button type="submit" className="btn primary" disabled={running || !scenarioId}>
              {running ? <span className="spinner" aria-hidden /> : <Play size={18} aria-hidden />}
              {running ? 'Running…' : 'Run All'}
            </button>
            {running && (
              <p className="small muted" role="status" aria-live="polite">
                Building, re-planning and verifying. This usually takes a few seconds.
              </p>
            )}
          </div>
        </aside>
      </div>
    </form>
  );
}
