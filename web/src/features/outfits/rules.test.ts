import { describe, expect, it } from 'vitest'
import { outfitProblems, selectionFrom, selectionItems, toggleInSelection } from './rules'

describe('toggleInSelection', () => {
  it('single slots hold one item, toggling off when tapped again', () => {
    let s = toggleInSelection({}, 'top', 'a')
    s = toggleInSelection(s, 'top', 'b')
    expect(s.top).toEqual(['b'])
    expect(toggleInSelection(s, 'top', 'b').top).toEqual([])
  })
  it('accessories can be several', () => {
    const s = toggleInSelection(toggleInSelection({}, 'accessory', 'x'), 'accessory', 'y')
    expect(s.accessory).toEqual(['x', 'y'])
  })
  it('one-piece clears top and bottom, and the reverse', () => {
    const s = toggleInSelection({ top: ['a'], bottom: ['b'] }, 'one_piece', 'd')
    expect(s).toMatchObject({ top: [], bottom: [], one_piece: ['d'] })
    expect(toggleInSelection(s, 'top', 'a')).toMatchObject({ top: ['a'], one_piece: [] })
  })
})

describe('outfitProblems', () => {
  it('needs top+bottom or a one-piece', () => {
    expect(outfitProblems({ top: ['a'] })).toHaveLength(1)
    expect(outfitProblems({ top: ['a'], bottom: ['b'] })).toEqual([])
    expect(outfitProblems({ one_piece: ['d'], shoes: ['s'] })).toEqual([])
  })
})

it('selection round-trips through rows', () => {
  const sel = { top: ['a'], bottom: ['b'], accessory: ['x', 'y'] }
  expect(selectionFrom(selectionItems(sel))).toEqual(sel)
})
