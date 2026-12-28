const limaDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Lima',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

/** Current date in Peru as YYYY-MM-DD, whatever the server time zone is. */
export function limaToday(now: Date): string {
  return limaDate.format(now)
}

export function isCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const parsed = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value)
}

/** Hourly slots from 07:00 to 23:00, the same the website offers. */
export const TIME_SLOTS: readonly string[] = Array.from(
  { length: 17 },
  (_, i) => `${String(i + 7).padStart(2, '0')}:00`,
)
