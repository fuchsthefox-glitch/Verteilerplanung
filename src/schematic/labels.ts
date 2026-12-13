import type { CircuitNode } from '../model/topology'
import type { PlanMode } from './layout'

export const PLAN_TITLES: Record<PlanMode, string> = {
  einpolig: 'Übersichtsschaltplan (einpolig)',
  allpolig: 'Stromlaufplan (allpolig)',
}

const fmt = (n: number) => String(n).replace('.', ',')

export function cableLabel(node: CircuitNode): string {
  const c = node.device.circuit
  const cores = node.conductors.length + 1
  const cs = c.cableCrossSectionMm2 !== undefined ? fmt(c.cableCrossSectionMm2) : '…'
  const len = c.cableLengthM !== undefined ? `, ${fmt(c.cableLengthM)} m` : ''
  return `${c.cableType?.trim() || 'NYM-J'} ${cores}×${cs} mm²${len}`
}

