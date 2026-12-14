import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import App from '../App'
import { findTemplate } from '../model/catalog'
import { createDistribution, reducer } from '../model/distribution'
import { buildTopology } from '../model/topology'
import type { Distribution } from '../model/types'
import { cableLabel } from './labels'
import { computeLayout } from './layout'

function sample(): Distribution {
  let d = createDistribution({ fields: 1, rowsPerField: 2 })
  for (const id of ['hs-4p-63', 'rcd-4p-40-30-a', 'ls-1p-b16', 'ls-1p-b16', 'ls-3p-b16'])
    d = reducer(d, { type: 'addDeviceAnywhere', template: findTemplate(id)! })
  return d
}

describe('Schaltpläne', () => {
  it('legt Spalten je Endstromkreis an', () => {
    const t = buildTopology(sample())
    const ein = computeLayout(t, 'einpolig')
    expect(ein.maxDepth).toBe(3)
    const leaves = ein.placed.filter((p) => p.node.children.length === 0)
    expect(new Set(leaves.map((p) => p.left)).size).toBe(3)
    expect(computeLayout(t, 'allpolig').g.colW).toBeGreaterThan(ein.g.colW)
  })

  it('beschriftet Leitungen mit Aderzahl und Querschnitt', () => {
    let d = sample()
    const t0 = buildTopology(d)
    const ls = [...t0.nodes.values()].find((n) => n.device.designation === '-F1.1')!
    d = reducer(d, { type: 'updateDevice', deviceId: ls.device.id, patch: { circuit: { cableCrossSectionMm2: 1.5, cableLengthM: 12 } } })
    const node = buildTopology(d).nodes.get(ls.device.id)!
    expect(cableLabel(node)).toBe('NYM-J 3×1,5 mm², 12 m')
    const three = [...buildTopology(d).nodes.values()].find((n) => n.device.designation === '-F1.3')!
    expect(cableLabel(three)).toBe('NYM-J 5×… mm²')
  })

  it('zeigt einpoligen und allpoligen Plan und wählt Geräte aus', () => {
    render(<App initial={sample()} />)
    fireEvent.click(screen.getByRole('tab', { name: 'Übersicht einpolig' }))
    expect(screen.getByRole('img', { name: 'Übersichtsschaltplan (einpolig)' })).toBeInTheDocument()
    fireEvent.click(screen.getByTestId('plan--F1.1'))
    expect(screen.getByLabelText('Außenleiter')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Außenleiter'), { target: { value: 'L3' } })
    expect(screen.getByText('-F1.1 L3/N/PE')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('tab', { name: 'Stromlauf allpolig' }))
    expect(screen.getByRole('img', { name: 'Stromlaufplan (allpolig)' })).toBeInTheDocument()
    expect(screen.getByText('PE-Schiene')).toBeInTheDocument()
  })
})
