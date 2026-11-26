const EMPTY_VALUE = '—';
const PAD_LENGTH = 2;

/** Formats a backend LocalDateTime (`2026-11-20T11:00:00`) as `20.11.2026 11:00` without timezone shifts. */
export function formatDateTime(value: string | null | undefined): string {
  const match = value?.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  if (!match) {
    return EMPTY_VALUE;
  }
  const [, year, month, day, hour, minute] = match;
  return `${day}.${month}.${year} ${hour}:${minute}`;
}

/** Formats a backend LocalDate (`2026-11-20`) as `20.11.2026`. */
export function formatDate(value: string | null | undefined): string {
  const match = value?.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) {
    return EMPTY_VALUE;
  }
  const [, year, month, day] = match;
  return `${day}.${month}.${year}`;
}

/** Current local time in the `yyyy-MM-ddTHH:mm` shape a datetime-local input expects. */
export function nowForDateTimeInput(now = new Date()): string {
  const pad = (part: number) => String(part).padStart(PAD_LENGTH, '0');
  return (
    `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}` +
    `T${pad(now.getHours())}:${pad(now.getMinutes())}`
  );
}
