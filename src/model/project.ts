import { createDistribution, isDistribution, reducer, type Action } from './distribution'
import { renumber } from './designation'
import { newId } from './id'
import type { ControlRef, DeviceTemplate, Distribution } from './types'

/** Ein Projekt mit mehreren Verteilern (z. B. HV, UV EG, UV OG) und eigenen Geräten. */
export interface Project {
  schemaVersion: 2
  id: string
  name: string
  distributions: Distribution[]
  activeId: string
  customDevices: DeviceTemplate[]
  /** Ausgeblendete Herstellerkataloge, z. B. ["Loxone"]. */
  hiddenVendors?: string[]
}

export type CustomDeviceInput = Omit<DeviceTemplate, 'id'>

export type ProjectAction =
  | { type: 'dist'; action: Action }
  | { type: 'addDistribution'; name?: string }
  | { type: 'duplicateDistribution'; id: string }
  | { type: 'removeDistribution'; id: string }
  | { type: 'selectDistribution'; id: string }
  | { type: 'renameProject'; name: string }
  | { type: 'addCustomDevice'; device: CustomDeviceInput }
  | { type: 'updateCustomDevice'; device: DeviceTemplate }
  | { type: 'removeCustomDevice'; id: string }
  | { type: 'toggleVendor'; vendor: string }
  | { type: 'load'; project: Project }

export function createProject(name = 'Neues Projekt'): Project {
  const dist = createDistribution({ name: 'Unterverteilung' })
  return { schemaVersion: 2, id: newId('proj'), name, distributions: [dist], activeId: dist.id, customDevices: [] }
}

export function activeDistribution(p: Project): Distribution {
  return p.distributions.find((d) => d.id === p.activeId) ?? p.distributions[0]
}

function uniqueName(p: Project, base: string): string {
  const names = new Set(p.distributions.map((d) => d.name))
  if (!names.has(base)) return base
  let i = 2
  while (names.has(`${base} ${i}`)) i++
  return `${base} ${i}`
}

/** Tiefe Kopie mit neuen IDs; Einspeisungsbezüge werden auf die neuen Geräte umgehängt. */
function cloneDistribution(d: Distribution, name: string): Distribution {
  const ids = new Map<string, string>()
  const fields = d.fields.map((f) => ({
    ...f,
    id: newId('field'),
    rows: f.rows.map((r) => ({
      ...r,
      id: newId('row'),
      devices: r.devices.map((dev) => {
        const id = newId('dev')
        ids.set(dev.id, id)
        return { ...dev, id, circuit: { ...dev.circuit } }
      }),
    })),
  }))
  for (const f of fields)
    for (const r of f.rows)
      for (const dev of r.devices) {
        if (dev.feedFromId) dev.feedFromId = ids.get(dev.feedFromId)
        if (dev.controlledBy) {
          dev.controlledBy = dev.controlledBy
            .map((c) => ({ ...c, deviceId: ids.get(c.deviceId) ?? '' }))
            .filter((c) => c.deviceId)
        }
      }
  // Klemmenplan-Schlüssel enthalten Geräte-IDs
  let terminals = d.terminals ? JSON.stringify(d.terminals) : undefined
  if (terminals) for (const [from, to] of ids) terminals = terminals.split(from).join(to)
  for (const f of fields) for (const r of f.rows) for (const dev of r.devices) if (dev.stripKey) dev.stripKey = ids.get(dev.stripKey) ?? dev.stripKey
  return { ...d, id: newId('dist'), name, fields, terminals: terminals ? JSON.parse(terminals) : undefined }
}

export function projectReducer(p: Project, action: ProjectAction): Project {
  switch (action.type) {
    case 'dist': {
      const current = activeDistribution(p)
      const next = reducer(current, action.action)
      if (next === current) return p
      const replaced = action.action.type === 'load' ? { ...next, id: current.id } : next
      return { ...p, distributions: p.distributions.map((d) => (d.id === current.id ? replaced : d)) }
    }
    case 'addDistribution': {
      const d = createDistribution({ name: uniqueName(p, action.name ?? 'Unterverteilung') })
      return { ...p, distributions: [...p.distributions, d], activeId: d.id }
    }
    case 'duplicateDistribution': {
      const src = p.distributions.find((d) => d.id === action.id)
      if (!src) return p
      const copy = cloneDistribution(src, uniqueName(p, `${src.name} (Kopie)`))
      return { ...p, distributions: [...p.distributions, copy], activeId: copy.id }
    }
    case 'removeDistribution': {
      if (p.distributions.length <= 1) return p
      const rest = p.distributions.filter((d) => d.id !== action.id)
      if (rest.length === p.distributions.length) return p
      return { ...p, distributions: rest, activeId: p.activeId === action.id ? rest[0].id : p.activeId }
    }
    case 'selectDistribution':
      return p.distributions.some((d) => d.id === action.id) ? { ...p, activeId: action.id } : p
    case 'renameProject':
      return { ...p, name: action.name }
    case 'addCustomDevice':
      return { ...p, customDevices: [...p.customDevices, { ...action.device, id: newId('custom') }] }
    case 'updateCustomDevice':
      return {
        ...p,
        customDevices: p.customDevices.map((t) => (t.id === action.device.id ? action.device : t)),
      }
    case 'removeCustomDevice':
      return { ...p, customDevices: p.customDevices.filter((t) => t.id !== action.id) }
    case 'toggleVendor': {
      const hidden = new Set(p.hiddenVendors ?? [])
      if (hidden.has(action.vendor)) hidden.delete(action.vendor)
      else hidden.add(action.vendor)
      return { ...p, hiddenVendors: [...hidden] }
    }
    case 'load':
      return action.project
  }
}

/** Ältere Stände speicherten einen einzelnen Aktorkanal als Objekt statt als Liste. */
function migrateDistribution(d: Distribution): Distribution {
  for (const f of d.fields)
    for (const r of f.rows)
      for (const dev of r.devices) {
        const c = dev.controlledBy as unknown
        if (c && !Array.isArray(c)) dev.controlledBy = [c as ControlRef]
      }
  return renumber(d)
}

/** Liest ein Projekt (Version 2) oder einen einzelnen Verteiler (Version 1, wird umgewandelt). */
export function toProject(value: unknown): Project | null {
  const p = parseProject(value)
  if (p) p.distributions = p.distributions.map(migrateDistribution)
  return p
}

function parseProject(value: unknown): Project | null {
  if (isDistribution(value)) {
    return { schemaVersion: 2, id: newId('proj'), name: value.name, distributions: [value], activeId: value.id, customDevices: [] }
  }
  if (typeof value !== 'object' || value === null) return null
  const v = value as Partial<Project>
  if (
    v.schemaVersion !== 2 ||
    typeof v.name !== 'string' ||
    !Array.isArray(v.distributions) ||
    v.distributions.length === 0 ||
    !v.distributions.every(isDistribution) ||
    !Array.isArray(v.customDevices)
  ) {
    return null
  }
  const activeId = v.distributions.some((d) => d.id === v.activeId) ? v.activeId! : v.distributions[0].id
  return { ...(v as Project), activeId }
}
