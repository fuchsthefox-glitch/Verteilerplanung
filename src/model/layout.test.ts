import { describe, expect, it } from 'vitest'
import { canPlace, findFreeStart, totalTE } from './layout'
import { createDistribution, createRow } from './distribution'
import type { PlacedDevice, Row } from './types'

function device(id: string, startTE: number, widthTE: number): PlacedDevice {
  return {
    id,
    templateId: 't',
    spec: { category: 'ls', label: 'LS', widthTE },
    startTE,
    designation: '',
    circuit: { description: '' },
  }
}

function row(devices: PlacedDevice[], widthTE = 12): Row {
  return { ...createRow(widthTE), devices }
}

describe('canPlace', () => {
  it('erlaubt Platzierung in einer leeren Reihe', () => {
    expect(canPlace(row([]), 0, 12)).toBe(true)
  })

  it('verhindert Überstand über das Reihenende', () => {
    expect(canPlace(row([]), 10, 3)).toBe(false)
    expect(canPlace(row([]), -1, 1)).toBe(false)
  })

  it('verhindert Überlappung, erlaubt direktes Anreihen', () => {
    const r = row([device('a', 2, 3)]) // belegt TE 2..4
    expect(canPlace(r, 4, 1)).toBe(false)
    expect(canPlace(r, 0, 3)).toBe(false)
    expect(canPlace(r, 0, 2)).toBe(true)
    expect(canPlace(r, 5, 2)).toBe(true)
  })

  it('ignoriert das zu verschiebende Gerät selbst', () => {
    const r = row([device('a', 2, 3)])
    expect(canPlace(r, 3, 3, 'a')).toBe(true)
  })

  it('lehnt nicht-ganzzahlige Positionen ab', () => {
    expect(canPlace(row([]), 0.5, 1)).toBe(false)
  })
})

describe('findFreeStart', () => {
  it('findet die erste passende Lücke', () => {
    const r = row([device('a', 0, 2), device('b', 3, 4)]) // frei: 2, 7..11
    expect(findFreeStart(r, 1)).toBe(2)
    expect(findFreeStart(r, 2)).toBe(7)
    expect(findFreeStart(r, 6)).toBeNull()
  })
})

describe('totalTE', () => {
  it('summiert belegte und vorhandene TE', () => {
    const d = createDistribution({ fields: 2, rowsPerField: 3, rowWidthTE: 12 })
    expect(totalTE(d)).toEqual({ used: 0, total: 72 })
  })
})
