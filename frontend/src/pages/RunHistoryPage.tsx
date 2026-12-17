import { Activity, BadgeCheck, CheckCircle2, ChevronRight, History, Play, RotateCcw, Search, TrendingDown } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api } from '../api/client';
import type { RunListItem, RunStatus } from '../api/types';
import { useAuth } from '../auth';
import { DeltaPill } from '../components/MethodCompare';
import { EmptyState, KpiTile, PageHero, Segmented } from '../components/premium';
import { ErrorNotice, Loading, Notice, StatusBadge } from '../components/ui';
import { eventCode, num, runCode, scenarioCode } from '../lib/format';
import { useAsync } from '../lib/useAsync';

type Filter = 'ALL' | RunStatus;

const saving = (r: RunListItem) =>
  r.std_passenger_delay && r.wgt_passenger_delay !== null ? ((r.std_passenger_delay - r.wgt_passenger_delay) / r.std_passenger_delay) * 100 : null;

const dayKey = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });

export default function RunHistoryPage() {
  const { isCoordinator } = useAuth();
  const navigate = useNavigate();
  const { data, error, loading } = useAsync(() => api.listRuns(), []);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [rerunError, setRerunError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>('ALL');
  const [query, setQuery] = useState('');

  async function rerun(id: number) {
    setBusyId(id);
    setRerunError(null);
    try {
      const run = await api.rerun(id);
      navigate(`/runs/${run.run_id}`);
    } catch (err) {
      setRerunError((err as Error).message);
      setBusyId(null);
    }
  }

  const runs = data ?? [];
  const stats = useMemo(() => {
    const completed = runs.filter((r) => r.status === 'COMPLETED');
    const savings = completed.map(saving).filter((v): v is number => v !== null);
    const reruns = runs.filter((r) => r.rerun_of !== null);
    return {
      total: runs.length,
      completedPct: runs.length ? (completed.length / runs.length) * 100 : 0,
      avgSaving: savings.length ? savings.reduce((a, b) => a + b, 0) / savings.length : null,
      reruns: reruns.length,
      reproduced: reruns.filter((r) => r.reproducible).length,
      counts: {
        ALL: runs.length,
        COMPLETED: completed.length,
        BASELINE_ONLY: runs.filter((r) => r.status === 'BASELINE_ONLY').length,
        FAILED: runs.filter((r) => r.status === 'FAILED').length,
      } as Record<Filter, number>,
    };
  }, [runs]);

  const trend = useMemo(
    () =>
      [...runs]
        .filter((r) => r.status === 'COMPLETED' && saving(r) !== null)
        .sort((a, b) => a.run_id - b.run_id)
        .map((r) => ({ run: runCode(r.run_id), saving: Math.round(saving(r)! * 10) / 10, shift: r.share_shift ?? 0 })),
    [runs],
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return runs.filter(
      (r) =>
        (filter === 'ALL' || r.status === filter) &&
        (!q ||
          String(r.run_id) === q ||
          String(r.scenario_id) === q ||
          runCode(r.run_id).toLowerCase().includes(q) ||
          scenarioCode(r.scenario_id).toLowerCase().includes(q) ||
          r.username.toLowerCase().includes(q)),
    );
  }, [runs, filter, query]);

  const groups = useMemo(() => {
    const m = new Map<string, RunListItem[]>();
    visible.forEach((r) => {
      const k = dayKey(r.created_at);
      m.set(k, [...(m.get(k) ?? []), r]);
    });
    return [...m];
  }, [visible]);

  return (
    <div className="stack">
      <PageHero
        compact
        title="Run history"
        sub={`Every stored plan, its trade-offs and its verification${isCoordinator ? '. Re-run any of them to prove it reproduces.' : '.'}`}
        actions={
          isCoordinator && (
            <Link className="btn primary" to="/runs/new">
              <Play size={17} aria-hidden /> New run
            </Link>
          )
        }
      >
        <KpiTile icon={History} label="Runs stored" value={data ? stats.total : null} />
        <KpiTile icon={CheckCircle2} label="Completed" value={data ? stats.completedPct : null} decimals={0} suffix="%" tone="good" hint={`${stats.counts.FAILED} failed · ${stats.counts.BASELINE_ONLY} baseline only`} />
        <KpiTile
          icon={TrendingDown}
          label="Avg passenger delay saved"
          value={data ? stats.avgSaving : null}
          decimals={1}
          suffix="%"
          tone="good"
          hint="Weighted vs first scheduled"
        />
        <KpiTile icon={BadgeCheck} label="Reproduced re-runs" value={data ? stats.reproduced : null} hint={`of ${stats.reruns} re-runs`} />
      </PageHero>

      <ErrorNotice error={error} />
      {rerunError && <Notice tone="error">{rerunError}</Notice>}

      {loading && !data ? (
        <Loading />
      ) : runs.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={Activity}
            title="No runs yet"
            text="Runs appear here once a coordinator re-plans a scenario. Each one keeps its inputs, schedules and metrics."
            action={
              isCoordinator && (
                <Link className="btn primary" to="/runs/new">
                  <Play size={17} aria-hidden /> Start a run
                </Link>
              )
            }
          />
        </div>
      ) : (
        <>
          {trend.length > 1 && (
            <section className="card trend-card" aria-labelledby="trend-title">
              <div className="trend-head">
                <div>
                  <h2 id="trend-title">Passenger delay saved per run</h2>
                  <p className="small muted">Passenger-weighted vs first-scheduled re-planning, completed runs in order.</p>
                </div>
                <span className="trend-best">
                  Best <b className="num">{Math.max(...trend.map((t) => t.saving))}%</b>
                </span>
              </div>
              <div className="trend-box" role="img" aria-label={`Passenger delay saved per run: ${trend.map((t) => `${t.run} ${t.saving}%`).join(', ')}`}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={trend} margin={{ top: 8, right: 12, left: -8, bottom: 0 }}>
                    <CartesianGrid vertical={false} stroke="#e8edf3" />
                    <XAxis dataKey="run" tick={{ fill: 'rgb(13 33 44 / 0.5)', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill: 'rgb(13 33 44 / 0.5)', fontSize: 11 }} axisLine={false} tickLine={false} unit="%" width={44} />
                    <ReferenceLine y={0} stroke="rgb(13 33 44 / 0.3)" strokeDasharray="4 4" />
                    <Tooltip
                      contentStyle={{ borderRadius: 10, border: '1px solid #d7e2ea', fontSize: 13 }}
                      formatter={(v: number) => [`${v}%`, 'Passenger delay saved']}
                    />
                    <Line type="linear" dataKey="saving" stroke="#0d212c" strokeWidth={1.75} dot={{ r: 3, fill: '#ffffff', stroke: '#0d212c', strokeWidth: 1.5 }} activeDot={{ r: 4 }} isAnimationActive={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </section>
          )}

          <div className="toolbar">
            <Segmented<Filter>
              label="Filter by status"
              value={filter}
              onChange={setFilter}
              options={[
                { value: 'ALL', label: 'All', count: stats.counts.ALL },
                { value: 'COMPLETED', label: 'Completed', count: stats.counts.COMPLETED },
                { value: 'BASELINE_ONLY', label: 'Baseline only', count: stats.counts.BASELINE_ONLY },
                { value: 'FAILED', label: 'Failed', count: stats.counts.FAILED },
              ]}
            />
            <div className="search-input">
              <Search size={16} aria-hidden />
              <label className="sr-only" htmlFor="run-search">
                Search runs
              </label>
              <input id="run-search" placeholder="Run code, scenario code or user" value={query} onChange={(e) => setQuery(e.target.value)} />
            </div>
          </div>

          {visible.length === 0 ? (
            <div className="card">
              <EmptyState icon={Search} title="No runs match" text="Try another status or clear the search." />
            </div>
          ) : (
            <section className="card rh-card" aria-label="Runs">
              <div className="table-wrap">
                <table className="rh-table">
                  <thead>
                    <tr>
                      <th>Run</th>
                      <th>Status</th>
                      <th className="r">
                        Passenger delay <span className="rh-th-sub">standard → weighted, pax·min</span>
                      </th>
                      <th className="r">Change</th>
                      <th className="r">Share shift</th>
                      <th className="r">Time</th>
                      <th className="r">
                        <span className="sr-only">Actions</span>
                      </th>
                    </tr>
                  </thead>
                  {groups.map(([day, items]) => (
                    <tbody key={day}>
                      <tr className="rh-day">
                        <th colSpan={7} scope="colgroup">
                          {day}
                          <span>
                            <span className="num">{items.length}</span> run{items.length === 1 ? '' : 's'}
                          </span>
                        </th>
                      </tr>
                      {items.map((r) => (
                        <RunRow key={r.run_id} r={r} canRerun={isCoordinator} busy={busyId === r.run_id} disabled={busyId !== null} onRerun={() => rerun(r.run_id)} />
                      ))}
                    </tbody>
                  ))}
                </table>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}

const timeOf = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

function RunRow({ r, canRerun, busy, disabled, onRerun }: { r: RunListItem; canRerun: boolean; busy: boolean; disabled: boolean; onRerun: () => void }) {
  const hasCompare = r.std_passenger_delay !== null && r.wgt_passenger_delay !== null;
  const overTol = r.share_shift !== null && r.share_shift > r.fairness_tolerance;
  const note = r.status === 'BASELINE_ONLY' ? 'No disruption event, baseline only' : (r.failure_reason ?? 'No re-plan in this run');
  return (
    <tr>
      <td>
        <Link to={`/runs/${r.run_id}`} className="rh-run num">
          {runCode(r.run_id)}
        </Link>
        <span className="rh-sub num">
          {scenarioCode(r.scenario_id)}
          {r.event_id !== null && <> · {eventCode(r.event_id)}</>}
          {r.rerun_of !== null && (
            <span className={r.reproducible ? 'rh-ok' : 'rh-bad'}>
              {' '}
              · {r.reproducible ? 'reproduces' : 'differs from'} {runCode(r.rerun_of)}
            </span>
          )}
        </span>
      </td>
      <td>
        <StatusBadge status={r.status} />
      </td>
      {hasCompare ? (
        <>
          <td className="r num rh-pair">
            <span className="rh-std">{num(r.std_passenger_delay!)}</span>
            <span className="rh-arrow" aria-label="to">→</span>
            <b>{num(r.wgt_passenger_delay!)}</b>
          </td>
          <td className="r">
            <DeltaPill standard={r.std_passenger_delay!} weighted={r.wgt_passenger_delay!} format={(n) => `${num(n)} pax·min`} />
          </td>
          <td className={`r num${overTol ? ' rh-over' : ''}`} title={`Tolerance ${r.fairness_tolerance} pp`}>
            {r.share_shift?.toFixed(2)} pp
          </td>
        </>
      ) : (
        <td colSpan={3} className="r rh-note">
          {note}
        </td>
      )}
      <td className="r">
        <span className="num">{timeOf(r.created_at)}</span>
        <span className="rh-sub" title={r.runtime_ms !== null ? `Solver time ${num(r.runtime_ms)} ms` : undefined}>
          {r.username}
        </span>
      </td>
      <td className="r">
        <div className="rh-actions">
          {canRerun && (
            <button type="button" className="icon-btn" onClick={onRerun} disabled={disabled} aria-label={`Re-run ${runCode(r.run_id)}`} title="Re-run">
              {busy ? <span className="spinner" aria-hidden /> : <RotateCcw size={15} aria-hidden />}
            </button>
          )}
          <Link className="icon-btn" to={`/runs/${r.run_id}`} aria-label={`Open ${runCode(r.run_id)}`} title="Open">
            <ChevronRight size={17} aria-hidden />
          </Link>
        </div>
      </td>
    </tr>
  );
}
