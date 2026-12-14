import { describe, expect, it } from 'vitest'
import { findTemplate } from './catalog'
import { createDistribution, reducer } from './distribution'
import { allDevices } from './layout'
import { buildTerminalPlan, DIRECT_STRIP, stripWidthTE, terminalsWidthMm } from './terminals'
import type { Distribution } from './types'

function build(ids: string[]): Distribution {
  let d = createDistribution({ fields: 1, rowsPerField: 4, rowWidthTE: 24 })
  for (const id of ids) d = reducer(d, { type: 'addDeviceAnywhere', template: findTemplate(id)! })
  return d
}
const byBmk = (d: Distribution, b: string) => allDevices(d).find((x) => x.designation === b)!
const BASE = ['hs-4p-63', 'spd-t2-3n', 'rcd-4p-40-30-a', 'ls-1p-b16', 'ls-3p-b16', 'rcd-2p-40-30-a', 'ls-1p-b10', 'rcbo-1n-b16-30-a']

describe('Klemmenplan', () => {
  it('erzeugt eine Leiste je RCD und eine für Stromkreise ohne RCD', () => {
    let d = build(BASE)
    // RCBO direkt vom Hauptschalter
    d = reducer(d, { type: 'updateDevice', deviceId: allDevices(d).at(-1)!.id, patch: { feedFromId: byBmk(d, '-Q1').id } })
    const plan = buildTerminalPlan(d)
    expect(plan.map((s) => s.designation)).toEqual(['-X1', '-X2', '-X3'])
    expect(plan[0].feeder).toBe('FI -F2')
    expect(plan[0].terminals.map((t) => t.conductor)).toEqual(['L1', 'N', 'PE', 'L1', 'L2', 'L3', 'N', 'PE'])
    expect(plan[0].terminals[0].internal).toBe('-F2.1')
    expect(plan[2].key).toBe(DIRECT_STRIP)
    expect(plan[2].terminals.map((t) => t.internal)).toEqual(['-F4', '-F4', 'PE-Schiene'])
  })

  it('legt je Aktorkanal eigene Klemmen an', () => {
    let d = build(['hs-4p-63', 'rcd-4p-40-30-a', 'ls-1p-b16', 'knx-sa-8'])
    const k = byBmk(d, '-K1')
    d = reducer(d, { type: 'updateDevice', deviceId: byBmk(d, '-F1.1').id, patch: { controlledBy: [{ deviceId: k.id, channel: 1, description: 'Licht Bad' }, { deviceId: k.id, channel: 2 }] } })
    const [strip] = buildTerminalPlan(d)
    expect(strip.terminals).toHaveLength(6)
    expect(strip.terminals[0]).toMatchObject({ internal: '-F1.1.1 über -K1/1', target: 'Licht Bad' })
  })

  it('lässt Klemmen umbenennen, entfernen, hinzufügen und brücken', () => {
    let d = build(['hs-4p-63', 'rcd-4p-40-30-a', 'ls-1p-b16', 'ls-1p-b16'])
    let [strip] = buildTerminalPlan(d)
    const [l1, n1, pe1, l2, n2] = strip.terminals.map((t) => t.key)
    d = reducer(d, { type: 'editTerminal', key: l1, patch: { label: '1a', target: 'Herd' } })
    d = reducer(d, { type: 'removeTerminal', key: pe1 })
    d = reducer(d, { type: 'addTerminal', stripKey: strip.key, afterKey: n1 })
    d = reducer(d, { type: 'nBridge', stripKey: strip.key })
    ;[strip] = buildTerminalPlan(d)
    expect(strip.terminals.map((t) => t.label)).toEqual(['1a', '2', '3', '4', '5', '6'])
    expect(strip.terminals[0]).toMatchObject({ target: 'Herd', edited: true })
    expect(strip.terminals[2].auto).toBe(false)
    expect(strip.removedCount).toBe(1)
    expect(strip.bridges[0].keys).toEqual([n1, n2])
    expect(strip.bridges[0].indices).toEqual([1, 4])
    d = reducer(d, { type: 'restoreTerminals', stripKey: strip.key })
    d = reducer(d, { type: 'removeBridge', id: strip.bridges[0].id })
    ;[strip] = buildTerminalPlan(d)
    expect(strip.terminals.map((t) => t.key)).toContain(pe1)
    expect(strip.bridges).toEqual([])
    expect(l2).toBeTruthy()
  })

  it('setzt die Klemmleiste in den Aufbau und passt die Breite an', () => {
    let d = build(['hs-4p-63', 'rcd-4p-40-30-a', 'ls-1p-b16'])
    const [strip] = buildTerminalPlan(d)
    d = reducer(d, { type: 'placeStrip', stripKey: strip.key })
    const dev = allDevices(d).find((x) => x.stripKey === strip.key)!
    expect(dev.designation).toBe('-X1')
    expect(dev.spec.widthTE).toBe(stripWidthTE(3 * 4.2))
    // in Reihe 2 verschieben, dort ist Platz zum Wachsen
    d = reducer(d, { type: 'moveDevice', deviceId: dev.id, target: { fieldId: d.fields[0].id, rowId: d.fields[0].rows[1].id, startTE: 0 } })
    for (let i = 0; i < 4; i++) d = reducer(d, { type: 'addDeviceAnywhere', template: findTemplate('ls-3p-b16')! })
    const after = allDevices(d).find((x) => x.stripKey === strip.key)!
    expect(after.spec.label).toContain('23 Klemmen')
    expect(after.spec.widthTE).toBe(stripWidthTE(23 * 4.2))
    expect(stripWidthTE(23 * 4.2)).toBe(7)
  })

  it('wählt Typ und Querschnitt aus der Absicherung, beides änderbar', () => {
    let d = build(['hs-4p-63', 'rcd-4p-40-30-a', 'ls-1p-b16', 'ls-3p-c32'])
    let [strip] = buildTerminalPlan(d)
    expect(strip.terminals.map((t) => t.kind)).toEqual(['durchgang', 'n-trenn', 'pe', 'durchgang', 'durchgang', 'durchgang', 'n-trenn', 'pe'])
    expect(strip.terminals.map((t) => t.crossSectionMm2)).toEqual([1.5, 1.5, 1.5, 4, 4, 4, 4, 4])
    // Leitungsquerschnitt hebt den Klemmenquerschnitt an
    d = reducer(d, { type: 'updateDevice', deviceId: byBmk(d, '-F1.1').id, patch: { circuit: { cableCrossSectionMm2: 2.5 } } })
    ;[strip] = buildTerminalPlan(d)
    expect(strip.terminals[0].crossSectionMm2).toBe(2.5)
    // von Hand: zu kleine Klemme wird markiert
    d = reducer(d, { type: 'editTerminals', keys: [strip.terminals[3].key], patch: { crossSectionMm2: 2.5 } })
    ;[strip] = buildTerminalPlan(d)
    expect(strip.terminals[3]).toMatchObject({ crossSectionMm2: 2.5, crossSectionAuto: false, overloaded: true })
    // Etagenklemme: drei Klemmen in einem Gehäuse
    const keys = strip.terminals.slice(0, 3).map((t) => t.key)
    d = reducer(d, { type: 'editTerminals', keys, patch: { kind: 'etage' } })
    ;[strip] = buildTerminalPlan(d)
    expect(terminalsWidthMm(strip.terminals.slice(0, 3))).toBe(5.2)
  })
})
