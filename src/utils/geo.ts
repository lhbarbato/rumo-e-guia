export function haversineMeters(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number }
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return Math.round(2 * R * Math.asin(Math.sqrt(h)));
}

export function formatDistance(meters: number): string {
  if (meters < 1000) {
    return `${Math.round(meters)} m`;
  }
  const km = meters / 1000;
  return `${km.toFixed(km < 10 ? 1 : 0).replace('.', ',')} km`;
}

export function formatDuration(minutes: number): string {
  const rounded = Math.max(1, Math.round(minutes));
  if (rounded < 60) {
    return `${rounded} min`;
  }
  const hours = Math.floor(rounded / 60);
  const mins = rounded % 60;
  return mins > 0 ? `${hours}h ${mins}min` : `${hours}h`;
}

export interface TripDay {
  date: string; // YYYY-MM-DD
  dayNumber: number;
  weekday: string;
  shortWeekday: string;
  formattedDate: string;
}

const WEEKDAYS_PT = [
  'Domingo',
  'Segunda-feira',
  'Terça-feira',
  'Quarta-feira',
  'Quinta-feira',
  'Sexta-feira',
  'Sábado',
];

const SHORT_WEEKDAYS_PT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

const MONTHS_PT = [
  'jan',
  'fev',
  'mar',
  'abr',
  'mai',
  'jun',
  'jul',
  'ago',
  'set',
  'out',
  'nov',
  'dez',
];

export function generateTripDays(startDate: string, endDate: string): TripDay[] {
  if (!startDate || !endDate) return [];
  const start = new Date(`${startDate}T12:00:00`);
  const end = new Date(`${endDate}T12:00:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) {
    return [];
  }

  const days: TripDay[] = [];
  const cursor = new Date(start);
  let idx = 1;

  while (cursor <= end && days.length < 31) {
    const yyyy = cursor.getFullYear();
    const mm = String(cursor.getMonth() + 1).padStart(2, '0');
    const dd = String(cursor.getDate()).padStart(2, '0');
    const dayOfWeek = cursor.getDay();

    days.push({
      date: `${yyyy}-${mm}-${dd}`,
      dayNumber: idx,
      weekday: WEEKDAYS_PT[dayOfWeek],
      shortWeekday: SHORT_WEEKDAYS_PT[dayOfWeek],
      formattedDate: `${cursor.getDate()} de ${MONTHS_PT[cursor.getMonth()]}`,
    });

    cursor.setDate(cursor.getDate() + 1);
    idx += 1;
  }

  return days;
}

export function isGmpQuotaError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  const upper = msg.toUpperCase();
  return (
    upper.includes('RESOURCE_EXHAUSTED') ||
    upper.includes('OVER_QUERY_LIMIT') ||
    upper.includes('OVERQUOTAMAPERROR') ||
    upper.includes('QUOTAEXCEEDED') ||
    upper.includes('429')
  );
}

export function notifyQuotaExceededIfApplicable(err: unknown): void {
  if (isGmpQuotaError(err)) {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  }
}

export interface DayOpeningHoursMatch {
  weekdayLabel: string;
  hoursText: string;
  isClosed: boolean;
}

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

const WEEKDAY_SEARCH_KEYS: string[][] = [
  ['domingo', 'sunday'],
  ['segunda', 'monday'],
  ['terca', 'tuesday'],
  ['quarta', 'wednesday'],
  ['quinta', 'thursday'],
  ['sexta', 'friday'],
  ['sabado', 'saturday'],
];

export function getOpeningHoursForDate(
  openingHours: string[] | undefined,
  dateStr: string
): DayOpeningHoursMatch | null {
  if (!openingHours || openingHours.length === 0 || !dateStr) return null;
  const dt = new Date(`${dateStr}T12:00:00`);
  if (Number.isNaN(dt.getTime())) return null;

  const dayIdx = dt.getDay();
  const weekdayLabel = WEEKDAYS_PT[dayIdx];
  const keys = WEEKDAY_SEARCH_KEYS[dayIdx];

  const matched = openingHours.find((entry) => {
    const norm = normalizeText(entry);
    return keys.some((k) => norm.startsWith(k) || norm.includes(`${k}:`));
  });

  if (!matched) return null;

  const colonIdx = matched.indexOf(':');
  const rawHours =
    colonIdx >= 0 ? matched.slice(colonIdx + 1).trim() : matched.trim();
  const normHours = normalizeText(rawHours);
  const isClosed =
    normHours.includes('fechado') || normHours.includes('closed');

  return {
    weekdayLabel,
    hoursText: rawHours || 'Horário não informado',
    isClosed,
  };
}

export function formatPlaceMoney(
  money?: {
    currencyCode?: string | null;
    units?: number | null;
    nanos?: number | null;
  } | null
): string | null {
  if (!money || money.units === undefined || money.units === null) return null;
  const code = (money.currencyCode || '').toUpperCase();
  const value = money.units + (money.nanos ? money.nanos / 1e9 : 0);
  try {
    return new Intl.NumberFormat('pt-BR', {
      style: code ? 'currency' : 'decimal',
      currency: code || undefined,
      maximumFractionDigits: value % 1 === 0 ? 0 : 2,
    }).format(value);
  } catch {
    return `${code} ${value}`.trim();
  }
}
