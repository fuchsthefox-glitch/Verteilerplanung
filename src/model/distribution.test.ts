import { describe, expect, it } from 'vitest'
import { findTemplate } from './catalog'
import { createDistribution, isDistribution, reducer } from './distribution'
import { allDevices } from './layout'
import type { DeviceTemplate, Distribution } from './types'

const tpl = (id: string): DeviceTemplate => {
  const t = findTemplate(id)
  if (!t) throw new Error(id)
  return t
}

function setup(): { d: Distribution; fieldId: string; rowId: string; row2Id: string } {
  const d = createDistribution({ fields: 1, rowsPerField: 2, rowWidthTE: 12 })
  return { d, fieldId: d.fields[0].id, rowId: d.fields[0].rows[0].id, row2Id: d.fields[0].rows[1].id }
}

describe('reducer', () => {
  it('setzt ein Gerät und vergibt ein BMK', () => {
    const { d, fieldId, rowId } = setup()
    const next = reducer(d, { type: 'addDevice', template: tpl('ls-1p-b16'), target: { fieldId, rowId, startTE: 3 } })
    const [dev] = allDevices(next)
    expect(dev.startTE).toBe(3)
    expect(dev.designation).toBe('-F1')
    expect(dev.spec.ratedCurrentA).toBe(16)
    expect(dev.spec).not.toHaveProperty('id')
  })

  it('nummeriert BMK je Kennbuchstabe, LS hinter RCD mit dessen Nummer', () => {
    const { d } = setup()
    let next = reducer(d, { type: 'addDeviceAnywhere', template: tpl('hs-3p-63') })
    next = reducer(next, { type: 'addDeviceAnywhere', template: tpl('rcd-4p-40-30-a') })
    next = reducer(next, { type: 'addDeviceAnywhere', template: tpl('ls-1p-b16') })
    next = reducer(next, { type: 'addDeviceAnywhere', template: tpl('blank-1') })
    expect(allDevices(next).map((x) => x.designation)).toEqual(['-Q1', '-F1', '-F1.1', ''])
  })

  it('lehnt überlappende Platzierung ab', () => {
    const { d, fieldId, rowId } = setup()
    const a = reducer(d, { type: 'addDevice', template: tpl('rcd-4p-40-30-a'), target: { fieldId, rowId, startTE: 0 } })
    const b = reducer(a, { type: 'addDevice', template: tpl('ls-1p-b16'), target: { fieldId, rowId, startTE: 2 } })
    expect(b).toBe(a)
  })

  it('verschiebt ein Gerät in eine andere Reihe', () => {
    const { d, fieldId, rowId, row2Id } = setup()
    const a = reducer(d, { type: 'addDevice', template: tpl('ls-3p-b16'), target: { fieldId, rowId, startTE: 0 } })
    const id = allDevices(a)[0].id
    const b = reducer(a, { type: 'moveDevice', deviceId: id, target: { fieldId, rowId: row2Id, startTE: 9 } })
    expect(b.fields[0].rows[0].devices).toHaveLength(0)
    expect(b.fields[0].rows[1].devices[0]).toMatchObject({ id, startTE: 9 })
    const c = reducer(b, { type: 'moveDevice', deviceId: id, target: { fieldId, rowId: row2Id, startTE: 10 } })
    expect(c).toBe(b)
  })

  it('füllt bei addDeviceAnywhere die nächste Reihe, wenn eine voll ist', () => {
    const { d } = setup()
    let next = d
    for (let i = 0; i < 3; i++) next = reducer(next, { type: 'addDeviceAnywhere', template: tpl('rcd-4p-40-30-a') })
    expect(next.fields[0].rows[0].devices).toHaveLength(3)
    next = reducer(next, { type: 'addDeviceAnywhere', template: tpl('ls-1p-b16') })
    expect(next.fields[0].rows[1].devices).toHaveLength(1)
  })

  it('aktualisiert Stromkreisdaten und entfernt Geräte', () => {
    const { d } = setup()
    const a = reducer(d, { type: 'addDeviceAnywhere', template: tpl('ls-1p-b16') })
    const id = allDevices(a)[0].id
    const b = reducer(a, { type: 'updateDevice', deviceId: id, patch: { circuit: { description: 'Küche', cableCrossSectionMm2: 2.5 } } })
    expect(allDevices(b)[0].circuit).toEqual({ description: 'Küche', cableCrossSectionMm2: 2.5 })
    const c = reducer(b, { type: 'removeDevice', deviceId: id })
    expect(allDevices(c)).toHaveLength(0)
  })

  it('entfernt nur leere Reihen und Felder', () => {
    const { d, fieldId, rowId } = setup()
    const a = reducer(d, { type: 'addDeviceAnywhere', template: tpl('ls-1p-b16') })
    expect(reducer(a, { type: 'removeRow', fieldId, rowId })).toBe(a)
    const withField = reducer(a, { type: 'addField' })
    expect(withField.fields).toHaveLength(2)
    expect(reducer(withField, { type: 'removeField', fieldId })).toBe(withField)
    expect(reducer(withField, { type: 'removeField', fieldId: withField.fields[1].id }).fields).toHaveLength(1)
  })
})

describe('Reihenbreite', () => {
  it('ist nach oben frei wählbar, aber nicht kleiner als die Belegung', () => {
    const { d, fieldId, rowId } = setup()
    const a = reducer(d, { type: 'addDevice', template: tpl('rcd-4p-40-30-a'), target: { fieldId, rowId, startTE: 6 } })
    const wide = reducer(a, { type: 'setRowWidth', fieldId, rowId, widthTE: 120 })
    expect(wide.fields[0].rows[0].widthTE).toBe(120)
    expect(reducer(wide, { type: 'setRowWidth', fieldId, rowId, widthTE: 9 })).toBe(wide)
    expect(reducer(wide, { type: 'setRowWidth', fieldId, rowId, widthTE: 10 }).fields[0].rows[0].widthTE).toBe(10)
    expect(reducer(wide, { type: 'setRowWidth', fieldId, rowId, widthTE: 2.5 })).toBe(wide)
  })

  it('übernimmt beim Hinzufügen die Breite der letzten Reihe', () => {
    const { d, fieldId, row2Id } = setup()
    const a = reducer(d, { type: 'setRowWidth', fieldId, rowId: row2Id, widthTE: 24 })
    const b = reducer(a, { type: 'addRow', fieldId })
    expect(b.fields[0].rows[2].widthTE).toBe(24)
  })
})

describe('isDistribution', () => {
  it('erkennt gültige und ungültige Daten', () => {
    expect(isDistribution(createDistribution())).toBe(true)
    expect(isDistribution(JSON.parse(JSON.stringify(createDistribution())))).toBe(true)
    expect(isDistribution({ name: 'x' })).toBe(false)
    expect(isDistribution(null)).toBe(false)
  })
})
