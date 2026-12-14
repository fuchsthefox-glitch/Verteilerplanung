import { describe, expect, it } from 'vitest'
import { findTemplate } from './catalog'
import { createDistribution, reducer } from './distribution'
import { allDevices } from './layout'
import { toProject } from './project'
import type { Distribution } from './types'

function build(ids: string[]): Distribution {
  let d = createDistribution({ fields: 1, rowsPerField: 3, rowWidthTE: 40 })
  for (const id of ids) d = reducer(d, { type: 'addDeviceAnywhere', template: findTemplate(id)! })
  return d
}
const bmks = (d: Distribution) => allDevices(d).map((x) => x.designation)
const byBmk = (d: Distribution, b: string) => allDevices(d).find((x) => x.designation === b)!

describe('BMK nach RCD', () => {
  it('nummeriert LS hinter einem RCD mit dessen Nummer', () => {
    const d = build(['hs-4p-63', 'spd-t2-3n', 'rcd-4p-40-30-a', 'ls-1p-b16', 'ls-1p-b16', 'rcd-4p-40-30-a', 'ls-1p-b10', 'rcbo-1n-b16-30-a'])
    expect(bmks(d)).toEqual(['-Q1', '-F1', '-F2', '-F2.1', '-F2.2', '-F3', '-F3.1', '-F3.2'])
  })

  it('nummeriert neu, wenn ein LS einem anderen RCD zugeordnet wird', () => {
    let d = build(['hs-4p-63', 'rcd-4p-40-30-a', 'ls-1p-b16', 'rcd-4p-40-30-a', 'ls-1p-b16'])
    d = reducer(d, { type: 'updateDevice', deviceId: byBmk(d, '-F2.1').id, patch: { feedFromId: byBmk(d, '-F1').id } })
    expect(bmks(d)).toEqual(['-Q1', '-F1', '-F1.1', '-F2', '-F1.2'])
  })

  it('lässt von Hand vergebene BMK stehen und nutzt sie als Vorsatz', () => {
    let d = build(['hs-4p-63', 'rcd-4p-40-30-a', 'ls-1p-b16', 'ls-1p-b16'])
    d = reducer(d, { type: 'updateDevice', deviceId: byBmk(d, '-F1').id, patch: { designation: '-F10', designationManual: true } })
    expect(bmks(d)).toEqual(['-Q1', '-F10', '-F10.1', '-F10.2'])
    d = reducer(d, { type: 'updateDevice', deviceId: byBmk(d, '-F10.2').id, patch: { designation: '-F99', designationManual: true } })
    expect(bmks(d)).toEqual(['-Q1', '-F10', '-F10.1', '-F99'])
  })

  it('nummeriert alte Pläne beim Öffnen um', () => {
    const d = build(['hs-4p-63', 'rcd-4p-40-30-a', 'ls-1p-b16'])
    const raw = JSON.parse(JSON.stringify(d))
    raw.fields[0].rows[0].devices[2].designation = '-F2'
    expect(bmks(toProject(raw)!.distributions[0])).toEqual(['-Q1', '-F1', '-F1.1'])
  })
})
