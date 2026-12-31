import { describe, expect, it } from 'vitest'
import { isCalendarDate, limaToday, TIME_SLOTS } from './calendar.js'

describe('calendar', () => {
  it('uses the date in Peru, not in UTC', () => {
    expect(limaToday(new Date('2026-12-29T03:00:00Z'))).toBe('2026-12-28')
    expect(limaToday(new Date('2026-12-29T05:00:00Z'))).toBe('2026-12-29')
  })

  it('rejects dates that do not exist', () => {
    expect(isCalendarDate('2027-02-28')).toBe(true)
    expect(isCalendarDate('2027-02-30')).toBe(false)
    expect(isCalendarDate('tomorrow')).toBe(false)
  })

  it('offers hourly slots from 07:00 to 23:00', () => {
    expect(TIME_SLOTS[0]).toBe('07:00')
    expect(TIME_SLOTS.at(-1)).toBe('23:00')
  })
})
