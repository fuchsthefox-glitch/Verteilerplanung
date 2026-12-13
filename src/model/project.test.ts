import { describe, expect, it } from 'vitest'
import { findTemplate } from './catalog'
import { createDistribution } from './distribution'
import { allDevices } from './layout'
import { activeDistribution, createProject, projectReducer, toProject } from './project'

describe('Projekt', () => {
  it('wendet Verteiler-Aktionen auf den aktiven Verteiler an', () => {
    let p = createProject()
    p = projectReducer(p, { type: 'addDistribution', name: 'Hauptverteilung' })
    expect(activeDistribution(p).name).toBe('Hauptverteilung')
    p = projectReducer(p, { type: 'dist', action: { type: 'addDeviceAnywhere', template: findTemplate('ls-1p-b16')! } })
    expect(allDevices(p.distributions[0])).toHaveLength(0)
    expect(allDevices(p.distributions[1])).toHaveLength(1)
  })

  it('vergibt eindeutige Namen, dupliziert mit neuen IDs und entfernt nicht den letzten Verteiler', () => {
    let p = createProject()
    p = projectReducer(p, { type: 'dist', action: { type: 'addDeviceAnywhere', template: findTemplate('rcd-4p-40-30-a')! } })
    p = projectReducer(p, { type: 'dist', action: { type: 'addDeviceAnywhere', template: findTemplate('ls-1p-b16')! } })
    const [rcd, ls] = allDevices(activeDistribution(p))
    p = projectReducer(p, { type: 'dist', action: { type: 'updateDevice', deviceId: ls.id, patch: { feedFromId: rcd.id } } })
    p = projectReducer(p, { type: 'duplicateDistribution', id: p.activeId })
    const copy = activeDistribution(p)
    expect(copy.name).toBe('Unterverteilung (Kopie)')
    const [rcd2, ls2] = allDevices(copy)
    expect(rcd2.id).not.toBe(rcd.id)
    expect(ls2.feedFromId).toBe(rcd2.id)
    p = projectReducer(p, { type: 'addDistribution' })
    expect(activeDistribution(p).name).toBe('Unterverteilung 2')
    const single = createProject()
    expect(projectReducer(single, { type: 'removeDistribution', id: single.activeId })).toBe(single)
  })

  it('verwaltet eigene Geräte', () => {
    let p = createProject()
    p = projectReducer(p, { type: 'addCustomDevice', device: { category: 'ls', label: 'LS 1-polig B13', widthTE: 1, poles: '1', ratedCurrentA: 13, characteristic: 'B', breakingCapacityKA: 10 } })
    const [dev] = p.customDevices
    expect(dev.id).toMatch(/^custom-/)
    p = projectReducer(p, { type: 'updateCustomDevice', device: { ...dev, label: 'LS B13 10 kA' } })
    expect(p.customDevices[0].label).toBe('LS B13 10 kA')
    p = projectReducer(p, { type: 'removeCustomDevice', id: dev.id })
    expect(p.customDevices).toHaveLength(0)
  })

  it('liest Projekte und wandelt einzelne Verteiler (Version 1) um', () => {
    const d = createDistribution({ name: 'Alt' })
    const p = toProject(JSON.parse(JSON.stringify(d)))!
    expect(p.schemaVersion).toBe(2)
    expect(p.distributions[0].name).toBe('Alt')
    expect(toProject(JSON.parse(JSON.stringify(createProject())))).not.toBeNull()
    expect(toProject({ schemaVersion: 2, name: 'x', distributions: [], customDevices: [] })).toBeNull()
  })
})
