import type { DistanceBand, Flight, Method } from '../api/types';

/** Minutes from midnight -> "HH:MM", with "+1d" past midnight and "−1d" before it (e.g. a leg departing the day before). */
export function hhmm(minutes: number | null | undefined): string {
  if (minutes === null || minutes === undefined) return '—';
  const day = Math.floor(minutes / 1440);
  const rest = ((minutes % 1440) + 1440) % 1440;
  const text = `${String(Math.floor(rest / 60)).padStart(2, '0')}:${String(rest % 60).padStart(2, '0')}`;
  return day > 0 ? `${text} +${day}d` : day < 0 ? `${text} −${-day}d` : text;
}

/** A slot as its whole time bin, "06:45–07:00". The flight lands inside the bin, never before its scheduled time. */
export function slotWindow(start: number | null | undefined, binMinutes: number): string {
  if (start === null || start === undefined) return '—';
  return `${hhmm(start)}–${hhmm(start + binMinutes)}`;
}

/** "HH:MM" (from <input type="time">) -> minutes from midnight. */
export function toMinutes(value: string): number {
  const [h, m] = value.split(':').map(Number);
  return h * 60 + m;
}

export function fromMinutes(minutes: number): string {
  return hhmm(minutes % 1440);
}

export const num = (n: number) => n.toLocaleString('en-US');

export const pct = (n: number, digits = 1) => `${n.toFixed(digits)}%`;

export const dateTime = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });

export const METHOD_LABEL: Record<Method, string> = {
  BASELINE: 'Baseline (IP)',
  STANDARD_RBS: 'Standard RBS',
  WEIGHTED_RBS: 'Passenger-weighted RBS',
};

export const RULE_LABEL: Record<string, string> = {
  ONE_SLOT: 'One slot per flight',
  BEFORE_SCHEDULED: 'Slot before scheduled arrival',
  CAPACITY: 'Runway capacity exceeded',
  CLOSED_RUNWAY: 'Closed runway used',
  MAX_DELAY: 'Maximum delay exceeded',
  UNKNOWN_REF: 'Unknown flight or runway',
  AIRBORNE_LIMIT: 'Airborne-delay limit exceeded',
};

/** "DEL → HYD → BLR", or null when the flight has no route data. */
export function routeText(f: Flight): string | null {
  const legs = f.legs ?? [];
  if (!legs.length) return null;
  return [legs[0].from_airport, ...legs.map((l) => l.to_airport)].join(' → ');
}

/** Distance of the final leg into the hub, in km. */
export const finalLegKm = (f: Flight): number | null => (f.legs?.length ? f.legs[f.legs.length - 1].distance_km : null);

export const BAND_LABEL: Record<DistanceBand, string> = {
  '<500': 'Under 500 km',
  '500-1000': '500–1,000 km',
  '>1000': 'Over 1,000 km',
};

/** Display codes used instead of raw ids: SC-017, RUN-030, EV-004 (URLs keep the plain ids). */
const code = (prefix: string, id: number | null | undefined) => (id === null || id === undefined ? '—' : `${prefix}-${String(id).padStart(3, '0')}`);
export const scenarioCode = (id: number | null | undefined) => code('SC', id);
export const runCode = (id: number | null | undefined) => code('RUN', id);
export const eventCode = (id: number | null | undefined) => code('EV', id);
