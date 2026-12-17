import { ArrowLeft, Building2, Plane, PlaneLanding, Play, Plus, Users, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api/client';
import { ApiError } from '../api/errors';
import type { ScenarioDetail } from '../api/types';
import { useAuth } from '../auth';
import { KpiTile, PageHero } from '../components/premium';
import { ErrorNotice, Field, Loading, Notice, describe } from '../components/ui';
import { eventCode, finalLegKm, fromMinutes, hhmm, num, pct, routeText, toMinutes } from '../lib/format';
import { useAsync } from '../lib/useAsync';

export default function ScenarioDetailPage() {
  const id = Number(useParams().id);
  const { isCoordinator } = useAuth();
  const { data: s, error, loading, setData } = useAsync(() => api.getScenario(id), [id]);
  const [showEvent, setShowEvent] = useState(false);
  const [savedEvent, setSavedEvent] = useState(false);

  const airlineCode = useMemo(() => new Map(s?.airlines.map((a) => [a.airline_id, a.airline_code])), [s]);
  const runwayName = useMemo(() => new Map(s?.runways.map((r) => [r.runway_id, r.runway_name])), [s]);

  if (loading && !s) return <Loading />;
  if (error) {
    return (
      <div className="stack">
        <BackLink />
        <ErrorNotice error={error.status === 404 ? new ApiError(404, 'Scenario not found. It may have been deleted.') : error} />
      </div>
    );
  }
  if (!s) return null;

  const totalPax = s.flights.reduce((sum, f) => sum + f.passengers, 0);
  const historic = s.flights.filter((f) => f.historic).length;
  const hasRoutes = s.flights.some((f) => f.legs?.length);
  const withStops = s.flights.filter((f) => (f.legs?.length ?? 0) > 1).length;

  return (
    <div className="stack">
      <PageHero
        compact
        title={`Scenario-${s.scenario_id}`}
        actions={
          isCoordinator && (
            <Link className="btn primary" to={`/runs/new?scenario=${s.scenario_id}`}>
              <Play size={18} aria-hidden /> Run All on this scenario
            </Link>
          )
        }
      >
        <KpiTile
          icon={Plane}
          label="Flights"
          value={s.flights.length}
          hint={
            <>
              <span className="num">{historic}</span> historic (<span className="num">{pct((historic / Math.max(1, s.flights.length)) * 100, 0)}</span>)
            </>
          }
        />
        <KpiTile
          icon={Users}
          label="Passengers"
          value={totalPax}
          hint={
            <>
              <span className="num">{pct(s.load_factor * 100, 0)}</span> load factor
            </>
          }
        />
        <KpiTile icon={Building2} label="Airlines" value={s.airlines.length} hint={s.airlines.map((a) => a.airline_code).join(' · ')} />
        <KpiTile
          icon={PlaneLanding}
          label="Runways"
          value={s.runways.length}
          hint={
            <>
              <span className="num">{num(s.runways.reduce((sum, r) => sum + r.declared_rate, 0))}</span> arrivals/h declared
            </>
          }
        />
      </PageHero>

      <div className="grid-2 even">
        <section className="card" aria-labelledby="runways">
          <div className="card-head">
            <h2 id="runways">Runways</h2>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Runway</th>
                  <th className="r">Declared rate</th>
                  <th className="r">Flights per {s.bin_minutes}-min bin</th>
                </tr>
              </thead>
              <tbody>
                {s.runways.map((r) => (
                  <tr key={r.runway_id}>
                    <td className="mono">{r.runway_name}</td>
                    <td className="r num">{r.declared_rate}/h</td>
                    <td className="r num">{Math.floor((r.declared_rate * s.bin_minutes) / 60)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="card" aria-labelledby="events">
          <div className="card-head">
            <h2 id="events">Capacity-drop events</h2>
            {isCoordinator && (
              <button
                type="button"
                className="btn sm"
                onClick={() => {
                  setSavedEvent(false);
                  setShowEvent(true);
                }}
              >
                <Plus size={15} aria-hidden /> Add event
              </button>
            )}
          </div>
          {savedEvent && (
            <div className="card-body" style={{ paddingBottom: 0 }}>
              <Notice tone="success">Event saved.</Notice>
            </div>
          )}
          <EventDialog
            open={showEvent}
            scenario={s}
            onClose={() => setShowEvent(false)}
            onSaved={(updated) => {
              setData(updated);
              setShowEvent(false);
              setSavedEvent(true);
            }}
          />
          {s.events.length === 0 ? (
            <p className="empty">No events. Standard and weighted RBS need one; without it, only the baseline runs.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Event</th>
                    <th>Runway</th>
                    <th>Window</th>
                    <th className="r">Reduced rate</th>
                    <th>Reason</th>
                  </tr>
                </thead>
                <tbody>
                  {s.events.map((e) => (
                    <tr key={e.event_id}>
                      <td className="num">{eventCode(e.event_id)}</td>
                      <td className="mono">{runwayName.get(e.runway_id)}</td>
                      <td className="num">
                        {hhmm(e.start_time)}–{hhmm(e.end_time)} <span className="muted">({e.end_time - e.start_time} min)</span>
                      </td>
                      <td className="r">
                        {e.reduced_rate === 0 ? <span className="badge bad">Closed</span> : <span className="num">{e.reduced_rate}/h</span>}
                      </td>
                      <td>{e.reason || <span className="muted">—</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      <section className="card" aria-labelledby="flights">
        <div className="card-head">
          <h2 id="flights">Flights</h2>
          <span className="small muted">
            Sorted by scheduled arrival
            {hasRoutes && (
              <>
                {' · '}
                <span className="num">{withStops}</span> with intermediate stops
              </>
            )}
          </span>
        </div>
        <div className="table-wrap tall">
          <table>
            <thead>
              <tr>
                <th>Flight</th>
                <th>Airline</th>
                <th>Scheduled</th>
                <th className="r">Seats</th>
                <th className="r">Passengers</th>
                <th>Historic</th>
                {hasRoutes && <th>Route</th>}
                {hasRoutes && <th className="r">Final leg</th>}
                {hasRoutes && <th>Departs last stop</th>}
              </tr>
            </thead>
            <tbody>
              {s.flights.map((f) => (
                <tr key={f.flight_id}>
                  <td className="mono">{f.flight_number}</td>
                  <td className="mono">{airlineCode.get(f.airline_id)}</td>
                  <td className="num">{hhmm(f.scheduled_arrival)}</td>
                  <td className="r num">{f.seats}</td>
                  <td className="r num">{f.passengers}</td>
                  <td>{f.historic ? <span className="badge info">Historic</span> : <span className="muted">—</span>}</td>
                  {hasRoutes && <td className="mono small">{routeText(f) ?? '—'}</td>}
                  {hasRoutes && <td className="r num">{finalLegKm(f) !== null ? `${num(finalLegKm(f)!)} km` : '—'}</td>}
                  {hasRoutes && <td className="num">{f.legs?.length ? hhmm(f.legs[f.legs.length - 1].dep_time) : '—'}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function BackLink() {
  return (
    <Link to="/scenarios" className="small" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
      <ArrowLeft size={14} aria-hidden /> All scenarios
    </Link>
  );
}

function EventDialog({
  open,
  scenario,
  onClose,
  onSaved,
}: {
  open: boolean;
  scenario: ScenarioDetail;
  onClose: () => void;
  onSaved: (s: ScenarioDetail) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  const close = () => {
    if (!busy) onClose();
  };
  return (
    <dialog
      ref={ref}
      className="form-dialog event-dialog"
      aria-labelledby="new-event"
      onCancel={(e) => (e.preventDefault(), close())}
      onClick={(e) => e.target === e.currentTarget && close()}
    >
      {/* Mounted only while open, so every opening starts from the defaults. */}
      {open && <EventForm scenario={scenario} onCancel={close} onSaved={onSaved} onBusy={setBusy} />}
    </dialog>
  );
}

function EventForm({
  scenario,
  onCancel,
  onSaved,
  onBusy,
}: {
  scenario: ScenarioDetail;
  onCancel: () => void;
  onSaved: (s: ScenarioDetail) => void;
  onBusy: (busy: boolean) => void;
}) {
  const first = scenario.runways[0];
  const [runwayId, setRunwayId] = useState(String(first?.runway_id ?? ''));
  const [start, setStart] = useState(fromMinutes(scenario.day_start + 120));
  const [end, setEnd] = useState(fromMinutes(scenario.day_start + 180));
  const [rate, setRate] = useState('0');
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusyState] = useState(false);
  const setBusy = (b: boolean) => {
    setBusyState(b);
    onBusy(b);
  };
  const runway = scenario.runways.find((r) => String(r.runway_id) === runwayId);

  // UC-03 exception flows, checked before sending; the server checks them again.
  function validate() {
    const e: Record<string, string> = {};
    const s = start ? toMinutes(start) : NaN;
    const en = end ? toMinutes(end) : NaN;
    if (!runway) e.runway_id = 'Choose a runway.';
    if (Number.isNaN(s)) e.start_time = 'Enter a start time.';
    else if (s < scenario.day_start || s >= scenario.day_end) e.start_time = `Must be inside ${hhmm(scenario.day_start)}–${hhmm(scenario.day_end)}.`;
    if (Number.isNaN(en)) e.end_time = 'Enter an end time.';
    else if (!Number.isNaN(s) && en <= s) e.end_time = 'Must be after the start time.';
    else if (en > scenario.day_end) e.end_time = `Must be inside ${hhmm(scenario.day_start)}–${hhmm(scenario.day_end)}.`;
    if (!/^\d+$/.test(rate.trim())) e.reduced_rate = 'Enter a whole number, 0 or above.';
    else if (runway && Number(rate) > runway.declared_rate) e.reduced_rate = `Cannot be above the declared rate (${runway.declared_rate}/h).`;
    return e;
  }

  async function onSubmit(ev: FormEvent) {
    ev.preventDefault();
    const found = validate();
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length) {
      document.getElementById(Object.keys(found)[0])?.focus();
      return;
    }
    setBusy(true);
    try {
      const updated = await api.addEvent(scenario.scenario_id, {
        runway_id: Number(runwayId),
        start_time: toMinutes(start),
        end_time: toMinutes(end),
        reduced_rate: Number(rate),
        reason: reason.trim(),
      });
      setBusy(false);
      onSaved(updated);
    } catch (err) {
      if (err instanceof ApiError) setErrors(err.fieldErrors);
      setFormError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <form className="form-dialog-inner" onSubmit={onSubmit} noValidate>
      <div className="form-dialog-head">
        <div>
          <h2 id="new-event">New capacity-drop event</h2>
          <p className="small muted">
            Lower a runway's rate for part of the day, between <span className="num">{hhmm(scenario.day_start)}</span> and{' '}
            <span className="num">{hhmm(scenario.day_end)}</span>.
          </p>
        </div>
        <button type="button" className="btn sm ghost" onClick={onCancel} disabled={busy} aria-label="Close">
          <X size={18} aria-hidden />
        </button>
      </div>
      <div className="form-dialog-body stack">
      {formError && <Notice tone="error">{formError}</Notice>}
      <div className="form-grid">
        <Field id="runway_id" label="Runway" error={errors.runway_id}>
          <select {...describe('runway_id', errors.runway_id)} value={runwayId} onChange={(e) => setRunwayId(e.target.value)}>
            {scenario.runways.map((r) => (
              <option key={r.runway_id} value={r.runway_id}>
                {r.runway_name} ({r.declared_rate}/h)
              </option>
            ))}
          </select>
        </Field>
        <Field id="start_time" label="Start" error={errors.start_time}>
          <input type="time" {...describe('start_time', errors.start_time)} value={start} onChange={(e) => setStart(e.target.value)} />
        </Field>
        <Field id="end_time" label="End" error={errors.end_time}>
          <input type="time" {...describe('end_time', errors.end_time)} value={end} onChange={(e) => setEnd(e.target.value)} />
        </Field>
        <Field id="reduced_rate" label="Reduced rate (per hour)" hint="0 closes the runway" error={errors.reduced_rate}>
          <input {...describe('reduced_rate', errors.reduced_rate, true)} inputMode="numeric" value={rate} onChange={(e) => setRate(e.target.value)} />
        </Field>
        <Field id="reason" label="Reason (optional)">
          <input id="reason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={120} />
        </Field>
      </div>
      </div>
      <div className="form-dialog-actions">
        <button type="button" className="btn" onClick={onCancel} disabled={busy}>
          Cancel
        </button>
        <button type="submit" className="btn primary" disabled={busy}>
          {busy ? <span className="spinner" aria-hidden /> : <Plus size={17} aria-hidden />}
          Save event
        </button>
      </div>
    </form>
  );
}
