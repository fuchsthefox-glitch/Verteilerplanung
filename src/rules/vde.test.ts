import { describe, expect, it } from 'vitest'
import { findTemplate } from '../model/catalog'
import { createDistribution, reducer, type DevicePatch } from '../model/distribution'
import { allDevices } from '../model/layout'
import { buildTerminalPlan } from '../model/terminals'
import { buildTopology } from '../model/topology'
import type { Distribution } from '../model/types'
import { ampacity } from './ampacity'
import { checkDistribution, voltageDropPercent } from './vde'

function build(ids: string[]): Distribution {
  let d = createDistribution({ fields: 1, rowsPerField: 3 })
  for (const id of ids) d = reducer(d, { type: 'addDeviceAnywhere', template: findTemplate(id)! })
  return d
}
const patch = (d: Distribution, bmk: string, p: DevicePatch) =>
  reducer(d, { type: 'updateDevice', deviceId: allDevices(d).find((x) => x.designation === bmk)!.id, patch: p })
const rules = (d: Distribution) => checkDistribution(d).map((f) => `${f.ruleId}:${f.severity}`)

describe('Strombelastbarkeit', () => {
  it('liefert Tabellenwerte nach DIN VDE 0298-4', () => {
    expect(ampacity(1.5, 'C', false)).toBe(19.5)
    expect(ampacity(2.5, 'B2', true)).toBe(20)
    expect(ampacity(3, 'C', false)).toBeUndefined()
  })
})

describe('VDE-Prüfung', () => {
  const ok = () => {
    let d = build(['hs-4p-63', 'spd-t2-3n', 'rcd-4p-40-30-a', 'ls-1p-b16', 'rcd-4p-40-30-a', 'ls-1p-b10'])
    d = patch(d, '-F2.1', { circuit: { cableCrossSectionMm2: 2.5, cableLengthM: 15 } })
    d = patch(d, '-F3.1', { circuit: { cableCrossSectionMm2: 1.5, cableLengthM: 10 } })
    return d
  }

  it('meldet keine Fehler bei sauberer Planung', () => {
    expect(rules(ok())).toEqual([])
  })

  it('erkennt Überlast: B16 auf 1,5 mm² in Verlegeart A1', () => {
    const d = patch(ok(), '-F2.1', { circuit: { cableCrossSectionMm2: 1.5, installationMethod: 'A1' } })
    expect(rules(d)).toContain('leitungsschutz:fehler')
  })

  it('weist auf fehlenden Querschnitt hin', () => {
    const d = build(['hs-4p-63', 'spd-t2-3n', 'rcd-4p-40-30-a', 'ls-1p-b16'])
    expect(rules(d)).toEqual(['leitungsschutz:info'])
  })

  it('berechnet den Spannungsfall und warnt über 3 %', () => {
    const d = patch(ok(), '-F2.1', { circuit: { cableLengthM: 40 } })
    const node = [...buildTopology(d).nodes.values()].find((n) => n.device.designation === '-F2.1')!
    expect(voltageDropPercent(node)).toBeCloseTo((2 * 40 * 16) / (56 * 2.5) / 230 * 100, 5)
    expect(rules(d)).toContain('spannungsfall:warnung')
  })

  it('verlangt RCD ≤ 30 mA für Endstromkreise bis 32 A', () => {
    let d = build(['hs-4p-63', 'spd-t2-3n', 'ls-1p-b16'])
    d = patch(d, '-F2', { circuit: { cableCrossSectionMm2: 2.5 } })
    expect(rules(d)).toContain('zusatzschutz-rcd:fehler')
  })

  it('akzeptiert RCBO als Zusatzschutz', () => {
    let d = build(['hs-4p-63', 'spd-t2-3n', 'rcbo-1n-b16-30-a'])
    d = patch(d, '-F2', { circuit: { cableCrossSectionMm2: 2.5 } })
    expect(rules(d)).toEqual([])
  })

  it('warnt ohne Überspannungsschutz', () => {
    let d = build(['hs-4p-63', 'rcd-4p-40-30-a', 'ls-1p-b16'])
    d = patch(d, '-F1.1', { circuit: { cableCrossSectionMm2: 2.5 } })
    expect(rules(d)).toEqual(['ueberspannungsschutz:warnung'])
  })

  it('erkennt dreiphasiges Gerät hinter 2-poligem RCD', () => {
    let d = build(['hs-4p-63', 'spd-t2-3n', 'rcd-2p-40-30-a', 'ls-3p-b16'])
    d = patch(d, '-F2.1', { circuit: { cableCrossSectionMm2: 2.5 } })
    expect(rules(d)).toContain('leiterzuordnung:fehler')
  })

  it('empfiehlt Aufteilung auf mehrere RCD', () => {
    let d = build(['hs-4p-63', 'spd-t2-3n', 'rcd-4p-40-30-a', 'ls-1p-b16', 'ls-1p-b16', 'ls-1p-b16'])
    for (const b of ['-F2.1', '-F2.2', '-F2.3']) d = patch(d, b, { circuit: { cableCrossSectionMm2: 2.5 } })
    expect(rules(d)).toEqual(['rcd-aufteilung:info'])
  })

  it('warnt bei Klemme kleiner als die Absicherung', () => {
    let d = build(['hs-4p-63', 'spd-t2-3n', 'rcd-4p-40-30-a', 'ls-3p-c32'])
    d = patch(d, '-F2.1', { circuit: { cableCrossSectionMm2: 6 } })
    expect(rules(d)).toEqual([])
    const strip = buildTerminalPlan(d)[0]
    d = reducer(d, { type: 'editTerminal', key: strip.terminals[0].key, patch: { crossSectionMm2: 2.5 } })
    expect(rules(d)).toEqual(['klemmen:warnung'])
  })
})
