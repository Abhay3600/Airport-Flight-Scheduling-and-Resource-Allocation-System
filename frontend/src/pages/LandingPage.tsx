import { ArrowRight, ArrowUpRight, Check, Lock, ShieldCheck, UserRound } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth';
import { gsap, useGSAP } from '../lib/motion';
import '../landing.css';

/*
 * Landing page for the Flight Scheduling and Resource Allocation System.
 * Signature: a departures-board headline that decodes like a split-flap display over cinematic
 * flight-path footage. Supporting: floating glass nav, staggered entrance, a live product mockup whose
 * runway board re-plans itself on reveal, sticky stacking capability cards, count-up figures.
 * All motion is one-shot and falls back to the final state under prefers-reduced-motion.
 */

// Light theme: an open daytime sky, served locally as optimised WebP (56 KB desktop / 21 KB mobile).
const SKY_SRCSET = '/media/sky-1280.webp 1280w, /media/sky-2560.webp 2560w';

const reduced = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ------------------------------------------------------------------ split-flap decode */

const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789:-/';

function Decode({ text, delay = 0, className }: { text: string; delay?: number; className?: string }) {
  const [out, setOut] = useState(text);
  useEffect(() => {
    if (reduced()) return;
    setOut('');
    let id = 0;
    const t = window.setTimeout(() => {
      let pos = 0;
      id = window.setInterval(() => {
        pos += 0.5;
        const shown = Math.floor(pos);
        let s = '';
        for (let i = 0; i < text.length; i++) {
          if (i >= shown + 3) break;
          const c = text[i];
          s += c === ' ' || c === '.' ? c : i < shown ? c : GLYPHS[(Math.random() * GLYPHS.length) | 0];
        }
        setOut(s);
        if (shown >= text.length) {
          window.clearInterval(id);
          setOut(text);
        }
      }, 25);
    }, delay);
    return () => {
      window.clearTimeout(t);
      window.clearInterval(id);
    };
  }, [text, delay]);
  return (
    <span className={className} style={{ minWidth: `${text.length}ch` }} aria-hidden>
      {out || ' '}
    </span>
  );
}

/* ------------------------------------------------------------------ page */

export default function LandingPage() {
  const { user } = useAuth();
  const root = useRef<HTMLDivElement>(null);
  const sky = useRef<HTMLImageElement>(null);
  const [scrolled, setScrolled] = useState(false);
  const consoleHref = user ? '/console' : '/login';

  // Sky settles in (scale 1.06 -> 1) once decoded; cached images resolve immediately.
  useEffect(() => {
    const img = sky.current;
    if (!img) return;
    const ready = () => img.classList.add('is-ready');
    if (img.complete) ready();
    else img.addEventListener('load', ready, { once: true });
  }, []);

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 80);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        const ease = 'expo.out';
        gsap.from('.fs-nav-inner', { y: -24, opacity: 0, duration: 0.9, ease });
        gsap.from('[data-rise]', { y: 26, opacity: 0, filter: 'blur(8px)', duration: 0.9, ease, stagger: 0.12, delay: 0.25, clearProps: 'filter' });

        // One-shot reveals below the fold.
        gsap.utils.toArray<HTMLElement>('[data-reveal]').forEach((section) => {
          const items = gsap.utils.toArray<HTMLElement>('[data-item]', section);
          gsap.from(items.length ? items : section, {
            y: 28,
            opacity: 0,
            duration: 0.8,
            ease: 'power3.out',
            stagger: 0.09,
            scrollTrigger: { trigger: section, start: 'top 82%', once: true },
          });
        });

        // Count-ups.
        gsap.utils.toArray<HTMLElement>('[data-count]').forEach((el) => {
          const end = Number(el.dataset.count);
          const o = { v: 0 };
          gsap.to(o, {
            v: end,
            duration: 1.7,
            ease: 'power2.out',
            scrollTrigger: { trigger: el, start: 'top 88%', once: true },
            onUpdate: () => {
              el.textContent = String(Math.round(o.v));
            },
          });
        });
      });

      // Sticky stacking cards: earlier cards scale down as later ones slide over them (desktop only).
      mm.add('(prefers-reduced-motion: no-preference) and (min-width: 900px)', () => {
        const cards = gsap.utils.toArray<HTMLElement>('.stack-card');
        const n = cards.length;
        cards.forEach((card, i) => {
          if (i === n - 1) return;
          gsap.to(card, {
            scale: 1 - (n - 1 - i) * 0.03,
            ease: 'none',
            scrollTrigger: { trigger: '.stack', start: `${(i / n) * 100}% top`, end: 'bottom bottom', scrub: 0.4 },
          });
        });
      });
      return () => mm.revert();
    },
    { scope: root },
  );

  return (
    <div className="fs" ref={root}>
      <a href="#main" className="skip-link">
        Skip to content
      </a>

      {/* ---------------------------------------------------------- nav */}
      <header className={`fs-nav${scrolled ? ' is-scrolled' : ''}`}>
        <div className="fs-nav-inner">
          <Link to="/" className="fs-brand" aria-label="Flight Scheduling and Resource Allocation System, home">
            <BrandMark />
            <span>
              FSRA<sup>System</sup>
            </span>
          </Link>
          <nav aria-label="Primary" className="fs-links">
            <a href="#platform">Platform</a>
            <a href="#capabilities">Capabilities</a>
            <a href="#performance">Performance</a>
            <a href="#access">Access</a>
          </nav>
          <Link to={consoleHref} className="fs-pill fs-pill-sm">
            {user ? 'Open console' : 'Sign in'}
          </Link>
        </div>
      </header>

      <main id="main">
        {/* ---------------------------------------------------------- hero */}
        <section className="fs-hero" aria-labelledby="hero-title">
          <img
            ref={sky}
            className="fs-hero-media"
            srcSet={SKY_SRCSET}
            sizes="100vw"
            src="/media/sky-2560.webp"
            alt=""
            {...{ fetchpriority: 'high' }}
            decoding="async"
          />
          <div className="fs-hero-scrim" aria-hidden />

          <div className="fs-wrap fs-hero-content">
            <p className="fs-eyebrow" data-rise>
              <span className="fs-live" aria-hidden /> Flight Scheduling &amp; Resource Allocation System
            </p>
            <h1 id="hero-title" className="fs-h1">
              <span className="sr-only">Scheduled to the minute. Re-planned in seconds.</span>
              <Decode text="SCHEDULED TO THE MINUTE." delay={350} className="fs-h1-line" />
              <Decode text="RE-PLANNED IN SECONDS." delay={800} className="fs-h1-line fs-h1-dim" />
            </h1>
            <p className="fs-sub" data-rise>
              Build the arrival plan across every runway and time slot, then re-plan the moment capacity drops, with every
              schedule verified against your operating rules.
            </p>
            <div className="fs-ctas" data-rise>
              <Link to={consoleHref} className="fs-pill fs-pill-lg">
                {user ? 'Open console' : 'Get started'}
                <span className="fs-pill-chip" aria-hidden>
                  <ArrowRight size={16} />
                </span>
              </Link>
              <a href="#platform" className="fs-ghost">
                See the platform <ArrowUpRight size={16} aria-hidden />
              </a>
            </div>
          </div>

          <div className="fs-wrap fs-strip" data-rise>
            <span>Runways</span>
            <i aria-hidden>/</i>
            <span>Time slots</span>
            <i aria-hidden>/</i>
            <span>Capacity events</span>
            <i aria-hidden>/</i>
            <span>Fair re-planning</span>
            <i aria-hidden>/</i>
            <span>Verification</span>
          </div>
        </section>

        {/* ---------------------------------------------------------- platform: product mockup */}
        <section id="platform" className="fs-section" data-reveal>
          <div className="fs-wrap">
            <header className="fs-head">
              <p className="fs-kicker" data-item>
                01 — Platform
              </p>
              <h2 data-item>
                One board for the whole <span className="fs-dim">arrival day.</span>
              </h2>
              <p className="fs-lede" data-item>
                Scenarios, runways, capacity events and every re-plan live in a single operations console, built for the people
                who run the day.
              </p>
            </header>
            <ConsoleMockup />
          </div>
        </section>

        {/* ---------------------------------------------------------- capabilities: stacking cards */}
        <section id="capabilities" className="fs-section fs-section-tight">
          <div className="fs-wrap" data-reveal>
            <header className="fs-head">
              <p className="fs-kicker" data-item>
                02 — Capabilities
              </p>
              <h2 data-item>
                Schedule, allocate, re-plan, <span className="fs-dim">verify.</span>
              </h2>
            </header>
          </div>
          <div className="stack">
            <StackCard i={0} index="01" label="Scheduling" title="Optimal arrival plans." visual={<VisSchedule />}>
              An integer-programming optimiser places every arrival on a runway and time slot, within declared capacity and
              your maximum delay, protecting historic slots first.
            </StackCard>
            <StackCard i={1} index="02" label="Resource allocation" title="Runway capacity, slot by slot." visual={<VisCapacity />}>
              Declared runway rates become slot capacity for every time bin. Close a runway or cut its rate for any window and
              the free capacity is recomputed instantly.
            </StackCard>
            <StackCard i={2} index="03" label="Disruption re-planning" title="Re-plan in seconds." visual={<VisReplan />}>
              Compare first-scheduled rationing with passenger-weighted re-planning side by side, with a fairness limit on
              every airline&rsquo;s share of the delay.
            </StackCard>
            <StackCard i={3} index="04" label="Verification & analytics" title="Every schedule, checked." visual={<VisVerify />}>
              An independent verifier re-tests each schedule against the operating rules, then reports seven metrics per
              method. Every run is stored and reproducible.
            </StackCard>
          </div>
        </section>

        {/* ---------------------------------------------------------- performance */}
        <section id="performance" className="fs-section" data-reveal>
          <div className="fs-wrap">
            <header className="fs-head fs-head-row">
              <div>
                <p className="fs-kicker" data-item>
                  03 — Performance
                </p>
                <h2 data-item>
                  Fast enough for the day. <span className="fs-dim">Strict enough for the audit.</span>
                </h2>
              </div>
              <p className="fs-note" data-item>
                Measured on a 200-arrival, two-runway day with a one-hour runway closure, on a standard laptop.
              </p>
            </header>
            <dl className="fs-stats">
              <Stat prefix="<" value={2} suffix="s" label="to build, re-plan and verify the full day" />
              <Stat value={0} label="rule violations across every verified test day" />
              <Stat value={7} label="metrics per method, side by side" />
              <Stat value={100} suffix="%" label="of stored runs reproduce exactly on re-run" />
            </dl>
          </div>
        </section>

        {/* ---------------------------------------------------------- access */}
        <section id="access" className="fs-section" data-reveal>
          <div className="fs-wrap">
            <header className="fs-head">
              <p className="fs-kicker" data-item>
                04 — Access
              </p>
              <h2 data-item>
                The right view <span className="fs-dim">for every team.</span>
              </h2>
            </header>
            <div className="fs-roles">
              <article className="fs-role" data-item>
                <span className="fs-role-icon">
                  <ShieldCheck size={20} aria-hidden />
                </span>
                <h3>Slot coordinators</h3>
                <p>Full control of the day.</p>
                <ul>
                  <li>
                    <Check size={15} aria-hidden /> Generate and manage scenarios
                  </li>
                  <li>
                    <Check size={15} aria-hidden /> Define runway closures and rate cuts
                  </li>
                  <li>
                    <Check size={15} aria-hidden /> Run, compare and re-run plans
                  </li>
                </ul>
              </article>
              <article className="fs-role" data-item>
                <span className="fs-role-icon">
                  <UserRound size={20} aria-hidden />
                </span>
                <h3>Airline schedulers</h3>
                <p>A clear, read-only view.</p>
                <ul>
                  <li>
                    <Check size={15} aria-hidden /> Stored runs and full schedules
                  </li>
                  <li>
                    <Check size={15} aria-hidden /> Delay per airline and share shift
                  </li>
                  <li>
                    <Check size={15} aria-hidden /> Verification results for every plan
                  </li>
                </ul>
              </article>
              <article className="fs-role fs-role-quiet" data-item>
                <span className="fs-role-icon">
                  <Lock size={20} aria-hidden />
                </span>
                <h3>Secure by default</h3>
                <p>Signed, expiring sessions. Passwords stored only as hashes. Every write action checked against the user&rsquo;s role.</p>
              </article>
            </div>
          </div>
        </section>

        {/* ---------------------------------------------------------- closing CTA */}
        <section className="fs-final" data-reveal>
          <div className="fs-final-frame">
            <img className="fs-final-media" srcSet={SKY_SRCSET} sizes="100vw" src="/media/sky-2560.webp" alt="" loading="lazy" decoding="async" />
            <div className="fs-final-scrim" aria-hidden />
            <div className="fs-final-content">
              <h2 data-item>Your arrival day, under control.</h2>
              <p data-item>Sign in to the console and run your first plan.</p>
              <div className="fs-ctas fs-ctas-center" data-item>
                <Link to={consoleHref} className="fs-pill fs-pill-lg">
                  {user ? 'Open console' : 'Get started'}
                  <span className="fs-pill-chip" aria-hidden>
                    <ArrowRight size={16} />
                  </span>
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="fs-footer">
        <div className="fs-wrap fs-footer-row">
          <Link to="/" className="fs-brand" aria-label="Home">
            <BrandMark />
            <span>Flight Scheduling &amp; Resource Allocation System</span>
          </Link>
          <nav aria-label="Footer" className="fs-footer-links">
            <a href="#platform">Platform</a>
            <a href="#capabilities">Capabilities</a>
            <a href="#performance">Performance</a>
            <Link to={consoleHref}>{user ? 'Console' : 'Sign in'}</Link>
          </nav>
        </div>
        <div className="fs-wrap fs-footer-row fs-footer-fine">
          <span>© {new Date().getFullYear()} FSRA System</span>
          <span>Scenarios use simulated schedules.</span>
        </div>
      </footer>
    </div>
  );
}

/* ------------------------------------------------------------------ pieces */

function BrandMark() {
  // Two converging approach paths meeting a runway bar.
  return (
    <svg className="fs-mark" viewBox="0 0 32 32" aria-hidden>
      <path d="M4 6 C 12 8, 15 15, 16 24" stroke="currentColor" strokeWidth="2.4" fill="none" strokeLinecap="round" />
      <path d="M28 6 C 20 8, 17 15, 16 24" stroke="currentColor" strokeWidth="2.4" fill="none" strokeLinecap="round" opacity=".55" />
      <rect x="9" y="25.5" width="14" height="2.6" rx="1.3" fill="#f5b544" />
    </svg>
  );
}

function Stat({ value, prefix = '', suffix = '', label }: { value: number; prefix?: string; suffix?: string; label: string }) {
  return (
    <div className="fs-stat" data-item>
      <dt className="fs-stat-num">
        {prefix}
        <span data-count={value}>{value}</span>
        {suffix}
      </dt>
      <dd>{label}</dd>
    </div>
  );
}

function StackCard({ i, index, label, title, visual, children }: { i: number; index: string; label: string; title: string; visual: ReactNode; children: ReactNode }) {
  return (
    <div className="stack-slot">
      <article className="stack-card" style={{ top: `${i * 28}px` }}>
        <div className="stack-copy">
          <p className="fs-kicker">
            {index} — {label}
          </p>
          <h3>{title}</h3>
          <p>{children}</p>
        </div>
        <div className="stack-visual" aria-hidden>
          {visual}
        </div>
      </article>
    </div>
  );
}

/* ------------------------------------------------------------------ product mockup (re-plans on reveal) */

type Block = { id: string; row: number; x: number; w: number; tone: 1 | 2 | 3; to?: { row: number; x: number } };

// Timeline 06:00–12:00 (360 min). RW01 closes 07:45–08:45; three arrivals move to free RW02 slots.
const BLOCKS: Block[] = [
  { id: 'a', row: 0, x: 3, w: 7, tone: 1 },
  { id: 'b', row: 0, x: 13, w: 6, tone: 2 },
  { id: 'c', row: 0, x: 31, w: 6, tone: 1, to: { row: 1, x: 36 } },
  { id: 'd', row: 0, x: 38.5, w: 5, tone: 3, to: { row: 1, x: 49 } },
  { id: 'e', row: 0, x: 45, w: 6, tone: 2, to: { row: 1, x: 58 } },
  { id: 'f', row: 0, x: 62, w: 7, tone: 1 },
  { id: 'g', row: 0, x: 78, w: 6, tone: 3 },
  { id: 'h', row: 1, x: 6, w: 6, tone: 3 },
  { id: 'i', row: 1, x: 18, w: 7, tone: 1 },
  { id: 'j', row: 1, x: 27, w: 5, tone: 2 },
  { id: 'k', row: 1, x: 70, w: 7, tone: 2 },
  { id: 'l', row: 1, x: 86, w: 6, tone: 1 },
];

function ConsoleMockup() {
  const ref = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<0 | 1 | 2>(reduced() ? 2 : 0);

  useEffect(() => {
    if (reduced()) return;
    const el = ref.current;
    if (!el) return;
    const timers: number[] = [];
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        timers.push(window.setTimeout(() => setPhase(1), 900)); // runway closes
        timers.push(window.setTimeout(() => setPhase(2), 2000)); // arrivals re-planned
      },
      { threshold: 0.45 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      timers.forEach(clearTimeout);
    };
  }, []);

  return (
    <div className={`mock phase-${phase}`} ref={ref} data-item role="img" aria-label="Operations console: runway timeline re-planned after RW01 closes, 0 rule violations">
      <div className="mock-chrome">
        <span className="mock-dots" aria-hidden>
          <i />
          <i />
          <i />
        </span>
        <span className="mock-title">Operations console · Scenario 042</span>
        <span className={`mock-status ${phase === 2 ? 'ok' : phase === 1 ? 'alert' : ''}`}>
          {phase === 2 ? 'Re-planned · 0 violations' : phase === 1 ? 'RW01 closed 07:45–08:45' : 'Plan active'}
        </span>
      </div>
      <div className="mock-body">
        <aside className="mock-side" aria-hidden>
          <span className="on">Timeline</span>
          <span>Scenarios</span>
          <span>Runs</span>
          <span>Analytics</span>
        </aside>
        <div className="mock-main">
          <div className="mock-kpis">
            <MockKpi label="Arrivals" value="200" />
            <MockKpi label="Runways" value="2" />
            <MockKpi label="Affected" value={phase >= 1 ? '3' : '—'} accent={phase >= 1} />
            <MockKpi label="Violations" value="0" good />
          </div>
          <div className="gantt">
            <div className="gantt-labels">
              <span>RW01</span>
              <span>RW02</span>
            </div>
            <div className="gantt-area">
              <div className="gantt-rows" aria-hidden>
                <i />
                <i />
              </div>
              <div className="gantt-closed">Closed</div>
              {BLOCKS.map((b) => {
                const moved = phase === 2 && b.to;
                const row = moved ? b.to!.row : b.row;
                const x = moved ? b.to!.x : b.x;
                return (
                  <span
                    key={b.id}
                    className={`gblk t${b.tone}${b.to ? ' hit' : ''}${moved ? ' moved' : ''}`}
                    style={{ left: `${x}%`, width: `${b.w}%`, top: `calc(${row} * var(--row-h) + 9px)` }}
                  />
                );
              })}
            </div>
            <div className="gantt-axis" aria-hidden>
              <span>06:00</span>
              <span>08:00</span>
              <span>10:00</span>
              <span>12:00</span>
            </div>
          </div>
          <div className="mock-foot">
            <span>
              <b>First scheduled</b> 77,199 pax·min
            </span>
            <span>
              <b>Passenger-weighted</b> 63,264 pax·min
            </span>
            <span className="good">−18.1%</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function MockKpi({ label, value, accent, good }: { label: string; value: string; accent?: boolean; good?: boolean }) {
  return (
    <div className={`mock-kpi${accent ? ' accent' : ''}${good ? ' good' : ''}`}>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

/* ------------------------------------------------------------------ card visuals */

function VisSchedule() {
  const rows = [
    [4, 12, 22, 34, 47, 60, 74, 86],
    [8, 18, 30, 41, 55, 67, 80],
  ];
  return (
    <div className="vis-sched">
      {rows.map((r, ri) => (
        <div className="vs-row" key={ri}>
          <span className="vs-label">RW0{ri + 1}</span>
          <div className="vs-track">
            {r.map((x, i) => (
              <i key={i} className={`t${((i + ri) % 3) + 1}`} style={{ left: `${x}%` }} />
            ))}
          </div>
        </div>
      ))}
      <div className="vs-legend">
        <span>
          <i className="dot" /> Historic slots protected
        </span>
        <span>Within declared capacity</span>
      </div>
    </div>
  );
}

function VisCapacity() {
  const bins = [7, 7, 7, 0, 0, 0, 0, 7, 7, 7, 7, 7];
  const used = [5, 6, 7, 0, 0, 0, 0, 6, 4, 5, 3, 2];
  return (
    <div className="vis-cap">
      <div className="vc-head">
        <span>RW01 · slots per 15 min</span>
        <span className="vc-closed">Closed 07:45–08:45</span>
      </div>
      <div className="vc-bars">
        {bins.map((c, i) => (
          <div key={i} className={`vc-bin${c === 0 ? ' off' : ''}`}>
            <i style={{ height: `${(Math.max(c, 0.001) / 7) * 100}%` }} />
            <b style={{ height: `${(used[i] / 7) * 100}%` }} />
          </div>
        ))}
      </div>
    </div>
  );
}

function VisReplan() {
  return (
    <div className="vis-rp">
      {[
        ['First scheduled', '77,199', '576'],
        ['Passenger-weighted', '63,264', '591'],
      ].map(([name, pax, fl], i) => (
        <div key={name} className={`rp-col${i ? ' win' : ''}`}>
          <span className="rp-name">{name}</span>
          <strong>{pax}</strong>
          <span className="rp-unit">passenger-minutes</span>
          <span className="rp-sub">{fl} flight-minutes</span>
        </div>
      ))}
      <div className="rp-fair">
        <span>Airline share shift</span>
        <span className="rp-meter">
          <i style={{ width: '94.8%' }} />
        </span>
        <b>4.7 / 5 pp</b>
      </div>
    </div>
  );
}

function VisVerify() {
  return (
    <div className="vis-ver">
      {['One slot per flight', 'Runway rates respected', 'Closed runways unused', 'Never before schedule', 'Within maximum delay'].map((c) => (
        <div className="vv-row" key={c}>
          <span className="vv-tick">
            <Check size={13} />
          </span>
          {c}
          <span className="vv-pass">Pass</span>
        </div>
      ))}
    </div>
  );
}
