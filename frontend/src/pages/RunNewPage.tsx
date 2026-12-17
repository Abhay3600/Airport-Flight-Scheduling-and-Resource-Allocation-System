import { Ban, CalendarClock, Plane, Play, Search, Timer, TriangleAlert, Users } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api/client';
import { ApiError } from '../api/errors';
import { EmptyState, KpiTile, MiniBars, PageHero, RangeField, Segmented } from '../components/premium';
import { ErrorNotice, Loading, Notice } from '../components/ui';
import { eventCode, hhmm, num, scenarioCode } from '../lib/format';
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

  // Scenario list: those with a disruption first (the ones worth re-planning), newest first.
  const [listMode, setListMode] = useState<'disrupted' | 'all'>('disrupted');
  const pickedMode = useRef(false);
  const sorted = useMemo(
    () => [...(scenarios.data ?? [])].sort((a, b) => Number(b.event_count > 0) - Number(a.event_count > 0) || b.scenario_id - a.scenario_id),
    [scenarios.data],
  );
  const disruptedCount = sorted.filter((s) => s.event_count > 0).length;
  const [query, setQuery] = useState('');
  const byMode = useMemo(() => (listMode === 'all' ? sorted : sorted.filter((s) => s.event_count > 0)), [listMode, sorted]);
  const listed = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return byMode;
    return byMode.filter((s) => `${scenarioCode(s.scenario_id)} ${s.scenario_id} ${s.seed} ${s.hub ?? ''}`.toLowerCase().includes(q));
  }, [byMode, query]);

  const scenario = scenarios.data?.find((s) => String(s.scenario_id) === scenarioId);
  // Once, on load: show every scenario if the chosen one (e.g. from ?scenario=) has no disruption, or none has.
  useEffect(() => {
    if (pickedMode.current || !scenarios.data || !scenarioId) return;
    pickedMode.current = true;
    if (!disruptedCount || (scenario && scenario.event_count === 0)) setListMode('all');
  }, [scenarios.data, scenarioId, scenario, disruptedCount]);

  const daySpan = detail.data ? detail.data.day_end - detail.data.day_start : 1;
  const axisHours = useMemo(() => {
    if (!detail.data) return [];
    const hours: number[] = [];
    for (let h = Math.ceil(detail.data.day_start / 60); h * 60 <= detail.data.day_end; h += 2) hours.push(h);
    return hours;
  }, [detail.data]);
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

  const runButton = (
    <button type="submit" className="btn primary" disabled={running || !scenarioId}>
      {running ? <span className="spinner" aria-hidden /> : <Play size={18} aria-hidden />}
      {running ? 'Running…' : 'Run All'}
    </button>
  );

  return (
    <form className="stack" onSubmit={onSubmit} noValidate aria-busy={running}>
      <PageHero
        compact
        eyebrow="Workspace · Run All"
        title="Run All"
        sub="Pick a day and a disruption. The console builds the optimised baseline, re-plans it both ways and verifies every schedule."
        actions={runButton}
      >
        <KpiTile
          icon={Plane}
          label="Arrivals"
          value={scenario ? scenario.n_flights : null}
          hint={scenario ? `${scenarioCode(scenario.scenario_id)}${scenario.hub ? ` · ${scenario.hub}` : ''} · ${scenario.n_runways} runways` : 'choose a scenario'}
        />
        <KpiTile
          icon={Users}
          label="Passengers"
          value={scenario ? (scenario.total_passengers ?? 0) : null}
          hint={scenario?.n_flights ? `about ${num(Math.round((scenario.total_passengers ?? 0) / scenario.n_flights))} per arrival` : '—'}
        />
        <KpiTile
          icon={TriangleAlert}
          label="Disruption window"
          value={event ? event.end_time - event.start_time : null}
          suffix=" min"
          hint={
            event
              ? `${eventCode(event.event_id)} · ${runwayName.get(event.runway_id) ?? ''} ${event.reduced_rate === 0 ? 'closed' : `at ${event.reduced_rate}/h`}`
              : 'none · baseline only'
          }
        />
        <KpiTile icon={Timer} label="Maximum delay" value={maxDelay} suffix=" min" hint={`fairness ±${tolerance} pp · weight ${historicWeight}×`} />
      </PageHero>

      <ErrorNotice error={scenarios.error} />
      {runError && <Notice tone="error">{runError}</Notice>}

      {/* ---------------------------------------------------------- scenario picker */}
      <div className="toolbar">
        <div className="toolbar-left">
          <div className="search-input">
            <Search size={16} aria-hidden />
            <label className="sr-only" htmlFor="run-sc-search">
              Search scenarios
            </label>
            <input id="run-sc-search" placeholder="Search by code, seed or hub" value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
          <span className="small muted" aria-live="polite">
            {listed.length} of {byMode.length}
          </span>
        </div>
        <Segmented
          label="Which scenarios to list"
          value={listMode}
          onChange={setListMode}
          options={[
            { value: 'disrupted', label: 'With disruptions', count: disruptedCount },
            { value: 'all', label: 'All', count: scenarios.data?.length ?? 0 },
          ]}
        />
      </div>

      {listed.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={Search}
            title={query ? 'No matches' : 'No disrupted scenarios'}
            text={query ? 'No scenario matches that search. Try a scenario number, a seed or a hub code.' : 'No scenario has a disruption yet. Switch to All, or add an event on a scenario page.'}
          />
        </div>
      ) : (
        <div className="pick-grid run-picks" role="radiogroup" aria-label="Scenario">
          {listed.map((s) => (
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
                {s.hub && <span className="mono">{s.hub}</span>}
                <span>
                  seed <span className="num">{s.seed}</span>
                </span>
              </span>
              <MiniBars values={s.hourly_arrivals ?? []} firstHour={Math.floor(s.day_start / 60)} height={36} label={`Arrival profile of scenario ${s.scenario_id}`} />
              <span className="pick-foot">
                <span className="pick-sub">
                  <span className="num">{s.n_flights}</span> arrivals · <span className="num">{num(s.total_passengers ?? 0)}</span> pax
                </span>
                <span className={`badge ${s.event_count ? 'warn' : 'neutral'}`}>
                  <span className="num">{s.event_count}</span> event{s.event_count === 1 ? '' : 's'}
                </span>
              </span>
            </button>
          ))}
        </div>
      )}
      {fieldErrors.scenario_id && <p className="small" style={{ color: 'var(--color-destructive)' }}>{fieldErrors.scenario_id}</p>}

      <div className="run-layout">
        <div className="stack">
          {/* ---------------------------------------------------------- disruption */}
          <section className="card" aria-labelledby="run-disruption">
            <div className="card-head">
              <div>
                <h2 id="run-disruption">Disruption</h2>
                <p className="small muted">The capacity drop to re-plan around.</p>
              </div>
              {scenario && (
                <Link className="btn sm" to={`/scenarios/${scenario.scenario_id}`}>
                  <CalendarClock size={15} aria-hidden /> Manage events
                </Link>
              )}
            </div>
            <div className="card-body">
              {detail.loading && !detail.data ? (
                <Loading label="Loading events…" />
              ) : (
                detail.data && (
                  <div className="opt-list" role="radiogroup" aria-labelledby="run-disruption">
                    {/* hour axis shared by every event row */}
                    <div className="ev-row ev-axis" aria-hidden>
                      <span />
                      <span />
                      <span className="ev-track">
                        {axisHours.map((h) => (
                          <span key={h} className="ev-tick" style={{ left: `${((h * 60 - detail.data!.day_start) / daySpan) * 100}%` }}>
                            {String(h).padStart(2, '0')}
                          </span>
                        ))}
                      </span>
                      <span />
                    </div>
                    {detail.data.events.map((e) => (
                      <button
                        key={e.event_id}
                        type="button"
                        role="radio"
                        aria-checked={String(e.event_id) === eventId}
                        className="opt-row ev-row"
                        disabled={running}
                        onClick={() => setEventId(String(e.event_id))}
                      >
                        <span className="opt-dot" aria-hidden />
                        <span className="opt-main">
                          <b className="num">{eventCode(e.event_id)}</b>
                          <span className="opt-meta">
                            <span className="mono">{runwayName.get(e.runway_id)}</span>
                            {e.reason && <span className="ev-reason">{e.reason}</span>}
                          </span>
                        </span>
                        <span className="ev-track">
                          <span
                            className={`ev-win${e.reduced_rate === 0 ? ' closed' : ''}`}
                            style={{
                              left: `${((e.start_time - detail.data!.day_start) / daySpan) * 100}%`,
                              width: `${Math.max(((e.end_time - e.start_time) / daySpan) * 100, 1.5)}%`,
                            }}
                          />
                        </span>
                        <span className="ev-when">
                          <span className="num">
                            {hhmm(e.start_time)}–{hhmm(e.end_time)}
                          </span>
                          {e.reduced_rate === 0 ? <span className="badge bad">Closed</span> : <span className="badge warn"><span className="num">{e.reduced_rate}</span>/h</span>}
                        </span>
                      </button>
                    ))}
                    <button type="button" role="radio" aria-checked={eventId === ''} className="opt-row ev-row" disabled={running} onClick={() => setEventId('')}>
                      <span className="opt-dot" aria-hidden />
                      <span className="opt-main">
                        <b>No disruption</b>
                        <span className="opt-meta">Baseline only</span>
                      </span>
                      <span className="ev-none">
                        <Ban size={14} aria-hidden /> Re-planning needs a capacity drop
                      </span>
                    </button>
                  </div>
                )
              )}
            </div>
          </section>

          {/* ---------------------------------------------------------- parameters */}
          <section className="card" aria-labelledby="run-params">
            <div className="card-head">
              <div>
                <h2 id="run-params">Parameters</h2>
                <p className="small muted">Limits every plan must respect.</p>
              </div>
            </div>
            <div className="card-body">
              <div className="param-grid">
                <RangeField id="max_delay" label="Maximum delay" value={maxDelay} min={15} max={360} step={15} unit="min" hint="Same limit for all three plans" onChange={setMaxDelay} disabled={running} />
                <RangeField id="fairness_tolerance" label="Fairness tolerance" value={tolerance} min={0} max={20} step={0.5} unit="pp" hint="Max change in any airline's delay share" onChange={setTolerance} disabled={running} />
                <RangeField id="historic_weight" label="Historic-slot weight" value={historicWeight} min={1} max={10} step={0.5} unit="×" hint="Priority of historic slots in the baseline" onChange={setHistoricWeight} disabled={running} />
              </div>
              <div className="exempt-block">
                <div className="exempt-head">
                  <div>
                    <h3>Distance-based exemptions</h3>
                    <p className="small muted">
                      Flights already in the air when the disruption is announced, or coming from far away, can't be held on the ground. They land first, in arrival order, in
                      both re-plans.
                    </p>
                  </div>
                  <label className="checkbox">
                    <input type="checkbox" checked={exemptionsOn} onChange={(e) => setExemptions(e.target.checked)} disabled={running || !canExempt} />
                    {exemptionsOn ? 'On' : 'Off'}
                  </label>
                </div>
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
            </div>
          </section>
        </div>

        {/* ---------------------------------------------------------- sticky summary */}
        <aside className="card run-summary" aria-label="Run summary">
          <div className="card-head">
            <div>
              <p className="eyebrow">Run summary</p>
              <h2>{scenario ? scenarioCode(scenario.scenario_id) : 'Choose a scenario'}</h2>
            </div>
            {scenario?.hub && <span className="badge neutral mono">{scenario.hub}</span>}
          </div>
          <div className="run-summary-body">
            <div className="sum-row">
              <span>Disruption</span>
              <b>
                {event ? (
                  <>
                    <span className="num">{eventCode(event.event_id)}</span> · <span className="mono">{runwayName.get(event.runway_id)}</span>{' '}
                    {event.reduced_rate === 0 ? 'closed' : <>at <span className="num">{event.reduced_rate}</span>/h</>}
                    <br />
                    <span className="num">
                      {hhmm(event.start_time)}–{hhmm(event.end_time)}
                    </span>
                  </>
                ) : (
                  'None (baseline only)'
                )}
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
            <div className="sum-divider">
              <p className="eyebrow" style={{ marginBottom: 10 }}>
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
            {runButton}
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
