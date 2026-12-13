import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import App from '../App'
import { checkDistribution } from '../rules/vde'
import { findTemplate } from './catalog'
import { createDistribution, reducer, type DevicePatch } from './distribution'
import { allDevices } from './layout'
import { actuatorOptions, buildTopology } from './topology'
import type { Distribution } from './types'

function build(ids: string[]): Distribution {
  let d = createDistribution({ fields: 1, rowsPerField: 4, rowWidthTE: 24 })
  for (const id of ids) d = reducer(d, { type: 'addDeviceAnywhere', template: findTemplate(id)! })
  return d
}
const dev = (d: Distribution, bmk: string) => allDevices(d).find((x) => x.designation === bmk)!
const patch = (d: Distribution, bmk: string, p: DevicePatch) => reducer(d, { type: 'updateDevice', deviceId: dev(d, bmk).id, patch: p })
const BASE = ['hs-4p-63', 'rcd-4p-40-30-a', 'ls-1p-b16', 'ls-1p-b16', 'knx-ps-640', 'knx-sa-8', 'knx-be-8', 'lox-miniserver']

describe('Aktorkanäle', () => {
  it('nennt nur Aktoren mit Ausgängen', () => {
    expect(actuatorOptions(build(BASE)).map((a) => a.spec.label)).toEqual(['KNX-Schaltaktor 8-fach 16 A', 'Loxone Miniserver'])
  })

  it('verknüpft Stromkreis und Kanal und ignoriert ungültige Kanäle', () => {
    let d = build(BASE)
    const k = dev(d, '-K1')
    d = patch(d, '-F2', { controlledBy: { deviceId: k.id, channel: 3 } })
    d = patch(d, '-F3', { controlledBy: { deviceId: k.id, channel: 99 } })
    const t = buildTopology(d)
    expect(t.nodes.get(dev(d, '-F2').id)!.controller).toMatchObject({ channel: 3 })
    expect(t.nodes.get(dev(d, '-F3').id)!.controller).toBeUndefined()
  })

  it('meldet doppelt belegte und zu schwache Kanäle', () => {
    let d = build(BASE)
    const k = dev(d, '-K1')
    const ms = dev(d, '-K3')
    d = patch(d, '-F2', { controlledBy: { deviceId: k.id, channel: 1 } })
    d = patch(d, '-F3', { controlledBy: { deviceId: k.id, channel: 1 } })
    expect(checkDistribution(d).find((f) => f.ruleId === 'aktorkanaele')?.severity).toBe('fehler')
    d = patch(d, '-F3', { controlledBy: { deviceId: ms.id, channel: 1 } })
    const findings = checkDistribution(d).filter((f) => f.ruleId === 'aktorkanaele')
    expect(findings.map((f) => f.severity)).toEqual(['warnung'])
    expect(findings[0].message).toContain('nur 10 A')
  })

  it('löst die Verknüpfung, wenn der Aktor entfernt wird', () => {
    let d = build(BASE)
    const k = dev(d, '-K1')
    d = patch(d, '-F2', { controlledBy: { deviceId: k.id, channel: 2 } })
    d = reducer(d, { type: 'removeDevice', deviceId: k.id })
    expect(dev(d, '-F2').controlledBy).toBeUndefined()
  })

  it('wählt Aktor und Kanal in den Eigenschaften und zeigt sie im Plan', () => {
    render(<App initial={build(BASE)} />)
    fireEvent.click(screen.getByRole('button', { name: /-F2/ }))
    const sel = screen.getByLabelText('Geschaltet über') as HTMLSelectElement
    const opt = [...sel.options].find((o) => o.text.startsWith('-K1'))!
    fireEvent.change(sel, { target: { value: opt.value } })
    expect(screen.getByLabelText('Kanal')).toHaveValue('1')
    fireEvent.click(screen.getByRole('button', { name: /-K1/ }))
    expect(screen.getByRole('cell', { name: '-F2' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('tab', { name: 'Übersicht einpolig' }))
    expect(screen.getByText('Kanal 1')).toBeInTheDocument()
  })
})
