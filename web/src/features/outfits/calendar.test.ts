import { describe, expect, it } from 'vitest'
import { monthGrid, monthRange, shiftMonth } from './calendar'

describe('monthGrid', () => {
  it('November 2026 starts on Sunday and spans 5 weeks', () => {
    const g = monthGrid(2026, 10)
    expect(g).toHaveLength(5)
    expect(g[0]?.[0]).toEqual({ date: '2026-11-01', day: 1, inMonth: true })
    expect(g[4]?.[1]).toEqual({ date: '2026-11-30', day: 30, inMonth: true })
    expect(g[4]?.[6]?.inMonth).toBe(false)
  })
  it('pads the first week with the previous month', () => {
    const g = monthGrid(2026, 11) // Dec 2026 starts on a Tuesday
    expect(g[0]?.slice(0, 3).map((c) => c.date)).toEqual(['2026-11-29', '2026-11-30', '2026-12-01'])
    expect(g.every((w) => w.length === 7)).toBe(true)
  })
})

it('monthRange and shiftMonth handle year boundaries', () => {
  expect(monthRange(2028, 1)).toEqual({ from: '2028-02-01', to: '2028-02-29' })
  expect(shiftMonth(2026, 11, 1)).toEqual({ year: 2027, month: 0 })
  expect(shiftMonth(2026, 0, -1)).toEqual({ year: 2025, month: 11 })
})
