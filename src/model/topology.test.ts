import { describe, expect, it } from 'vitest'
import { findTemplate } from './catalog'
import { createDistribution, reducer } from './distribution'
import { allDevices } from './layout'
import { buildTopology } from './topology'
import type { Distribution } from './types'

function build(ids: string[]): Distribution {
  let d = createDistribution({ fields: 1, rowsPerField: 3, rowWidthTE: 12 })
  for (const id of ids) d = reducer(d, { type: 'addDeviceAnywhere', template: findTemplate(id)! })
  return d
}

const byBmk = (d: Distribution, bmk: string) => allDevices(d).find((x) => x.designation === bmk)!

describe('buildTopology', () => {
  it('ordnet LS dem davorliegenden RCD zu, RCD und SPD dem Hauptschalter', () => {
    const d = build(['hs-4p-63', 'spd-t2-3n', 'rcd-4p-40-30-a', 'ls-1p-b16', 'ls-1p-b16', 'rcd-4p-40-30-a', 'ls-3p-b16'])
    const t = buildTopology(d)
    expect(t.roots.map((n) => n.device.designation)).toEqual(['-Q1'])
    const q1 = t.roots[0]
    expect(q1.children.map((n) => n.device.designation)).toEqual(['-F1', '-F2', '-F3'])
    expect(t.nodes.get(byBmk(d, '-F2').id)!.children.map((n) => n.device.designation)).toEqual(['-F2.1', '-F2.2'])
    expect(t.nodes.get(byBmk(d, '-F3').id)!.children.map((n) => n.device.designation)).toEqual(['-F3.1'])
  })

  it('verteilt einphasige Abgänge reihum auf L1, L2, L3', () => {
    const d = build(['hs-4p-63', 'rcd-4p-40-30-a', 'ls-1p-b16', 'ls-1p-b16', 'ls-1p-b16', 'ls-1p-b16'])
    const t = buildTopology(d)
    const phases = ['-F1.1', '-F1.2', '-F1.3', '-F1.4'].map((b) => t.nodes.get(byBmk(d, b).id)!.phase)
    expect(phases).toEqual(['L1', 'L2', 'L3', 'L1'])
    expect(t.nodes.get(byBmk(d, '-F1.1').id)!.conductors).toEqual(['L1', 'N'])
    expect(t.nodes.get(byBmk(d, '-F1.1').id)!.switched).toEqual(['L1'])
  })

  it('übernimmt manuelle Einspeisung und Phase', () => {
    let d = build(['hs-4p-63', 'rcd-4p-40-30-a', 'rcd-4p-40-30-a', 'ls-1p-b16'])
    const ls = byBmk(d, '-F2.1')
    d = reducer(d, { type: 'updateDevice', deviceId: ls.id, patch: { feedFromId: byBmk(d, '-F1').id, phase: 'L3' } })
    const node = buildTopology(d).nodes.get(ls.id)!
    expect(node.parent?.device.designation).toBe('-F1')
    expect(node.feedIsAuto).toBe(false)
    expect(node.phase).toBe('L3')
  })

  it('ignoriert unzulässige Einspeisung (LS speist RCD)', () => {
    let d = build(['hs-4p-63', 'ls-1p-b16', 'rcd-4p-40-30-a'])
    const rcd = byBmk(d, '-F2')
    d = reducer(d, { type: 'updateDevice', deviceId: rcd.id, patch: { feedFromId: byBmk(d, '-F1').id } })
    expect(buildTopology(d).nodes.get(rcd.id)!.parent?.device.designation).toBe('-Q1')
  })

  it('gibt Kindern eines 2-poligen RCD dessen Phase', () => {
    let d = build(['hs-4p-63', 'rcd-2p-40-30-a', 'ls-1p-b16', 'ls-1p-b16'])
    const rcd = byBmk(d, '-F1')
    d = reducer(d, { type: 'updateDevice', deviceId: rcd.id, patch: { phase: 'L2' } })
    const t = buildTopology(d)
    expect(t.nodes.get(rcd.id)!.children.map((n) => n.phase)).toEqual(['L2', 'L2'])
  })

  it('lässt Klemmen und Leerfelder weg', () => {
    const d = build(['hs-4p-63', 'x-pe-n-4', 'blank-1'])
    expect(buildTopology(d).nodes.size).toBe(1)
  })
})
