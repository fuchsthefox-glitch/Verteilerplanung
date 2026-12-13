import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import App from '../App'
import { checkDistribution } from '../rules/vde'
import { findTemplate, shortLabel } from './catalog'
import { createDistribution, reducer } from './distribution'
import { allDevices } from './layout'
import { buildTopology } from './topology'
import type { Distribution } from './types'

function build(ids: string[]): Distribution {
  let d = createDistribution({ fields: 1, rowsPerField: 8, rowWidthTE: 24 })
  for (const id of ids) d = reducer(d, { type: 'addDeviceAnywhere', template: findTemplate(id)! })
  return d
}
const knxFindings = (d: Distribution) => checkDistribution(d).filter((f) => f.ruleId === 'knx-busstrom')

describe('KNX und Smart Home', () => {
  it('vergibt G für Spannungsversorgungen und K für Aktoren', () => {
    const d = build(['knx-ps-640', 'knx-sa-8', 'lox-miniserver'])
    expect(allDevices(d).map((x) => x.designation)).toEqual(['-G1', '-K1', '-K2'])
    expect(shortLabel(allDevices(d)[1].spec)).toBe('8-fach 16A')
  })

  it('erscheinen nicht im Stromlaufplan', () => {
    expect(buildTopology(build(['knx-ps-640', 'knx-sa-4'])).nodes.size).toBe(0)
  })

  it('prüft den KNX-Busstrom', () => {
    expect(knxFindings(build(['knx-sa-4']))[0].severity).toBe('fehler')
    expect(knxFindings(build(['knx-ps-640', 'knx-sa-4', 'knx-be-8']))).toEqual([])
    const many = build(['knx-ps-320', ...Array.from({ length: 27 }, () => 'knx-be-8')])
    expect(knxFindings(many)[0].severity).toBe('warnung')
  })

  it('blendet den Loxone-Katalog ein und aus', () => {
    render(<App initial={createDistribution()} />)
    expect(screen.getByText('Loxone Miniserver')).toBeInTheDocument()
    expect(screen.getByText('KNX-Schaltaktor 8-fach 16 A')).toBeInTheDocument()
    fireEvent.click(screen.getByLabelText('Herstellerkatalog Loxone'))
    expect(screen.queryByText('Loxone Miniserver')).not.toBeInTheDocument()
  })
})
