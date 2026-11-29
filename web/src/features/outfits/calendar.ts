/** Local calendar date as YYYY-MM-DD (not UTC: "today" means today where you are). */
export function isoDate(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}

export const today = () => isoDate(new Date())

export type MonthCell = { date: string; day: number; inMonth: boolean }

/** Weeks (Sunday first) covering the month, padded with neighbouring days. month is 0-based. */
export function monthGrid(year: number, month: number): MonthCell[][] {
  const first = new Date(year, month, 1)
  const start = new Date(year, month, 1 - first.getDay())
  const weeks: MonthCell[][] = []
  const cursor = new Date(start)
  do {
    const week: MonthCell[] = []
    for (let i = 0; i < 7; i++) {
      week.push({ date: isoDate(cursor), day: cursor.getDate(), inMonth: cursor.getMonth() === month })
      cursor.setDate(cursor.getDate() + 1)
    }
    weeks.push(week)
  } while (cursor.getMonth() === month)
  return weeks
}

export function monthRange(year: number, month: number): { from: string; to: string } {
  return { from: isoDate(new Date(year, month, 1)), to: isoDate(new Date(year, month + 1, 0)) }
}

export function shiftMonth(year: number, month: number, delta: number): { year: number; month: number } {
  const d = new Date(year, month + delta, 1)
  return { year: d.getFullYear(), month: d.getMonth() }
}
