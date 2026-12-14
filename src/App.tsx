import { useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { Board } from './components/Board'
import { CheckView } from './components/CheckView'
import { CircuitList } from './components/CircuitList'
import { DeviceLibrary } from './components/DeviceLibrary'
import type { DragPayload } from './components/drag'
import { PropertiesPanel } from './components/PropertiesPanel'
import { TerminalPlan } from './components/TerminalPlan'
import type { Action } from './model/distribution'
import { findFreeStart } from './model/layout'
import { activeDistribution, createProject, projectReducer, toProject, type Project } from './model/project'
import type { Distribution } from './model/types'
import type { Severity } from './rules/types'
import { checkDistribution } from './rules/vde'
import type { PlanMode } from './schematic/layout'
import { PlanView } from './schematic/PlanView'
import { loadProject, saveProject } from './storage'

type View = 'aufbau' | PlanMode | 'klemmen' | 'liste' | 'pruefung'

const VIEWS: { id: View; label: string }[] = [
  { id: 'aufbau', label: 'Aufbau' },
  { id: 'einpolig', label: 'Übersicht einpolig' },
  { id: 'allpolig', label: 'Stromlauf allpolig' },
  { id: 'klemmen', label: 'Klemmenplan' },
  { id: 'liste', label: 'Stromkreisliste' },
  { id: 'pruefung', label: 'Prüfung' },
]

interface Props {
  /** Startzustand für Tests: ein Projekt oder ein einzelner Verteiler. */
  initial?: Project | Distribution
}

function initProject(initial?: Project | Distribution): Project {
  if (!initial) return loadProject()
  return toProject(initial) ?? createProject()
}

export default function App({ initial }: Props) {
  const [project, pdispatch] = useReducer(projectReducer, initial, initProject)
  const dist = activeDistribution(project)
  const dispatch = (action: Action) => pdispatch({ type: 'dist', action })
  const [drag, setDrag] = useState<DragPayload | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [view, setView] = useState<View>('aufbau')
  const [date] = useState(() => new Date().toLocaleDateString('de-DE'))
  const fileInput = useRef<HTMLInputElement>(null)

  useEffect(() => saveProject(project), [project])

  const findings = useMemo(() => checkDistribution(dist), [dist])
  const flags = useMemo(() => {
    const m = new Map<string, Severity>()
    for (const f of findings) {
      if (f.severity === 'info') continue
      for (const id of f.deviceIds) if (m.get(id) !== 'fehler') m.set(id, f.severity)
    }
    return m
  }, [findings])
  const errorCount = findings.filter((f) => f.severity === 'fehler').length
  const warnCount = findings.filter((f) => f.severity === 'warnung').length

  const selectDistribution = (id: string) => {
    pdispatch({ type: 'selectDistribution', id })
    setSelectedId(null)
  }

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${project.name || 'projekt'}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  const importJson = async (file: File) => {
    try {
      const parsed = toProject(JSON.parse(await file.text()))
      if (!parsed) throw new Error('Format')
      pdispatch({ type: 'load', project: parsed })
      setSelectedId(null)
      setMessage(`„${parsed.name}“ geladen.`)
    } catch {
      setMessage('Datei ist kein gültiges Projekt.')
    }
  }

  return (
    <div className="app">
      <header className="toolbar">
        <h1>Verteilerplanung</h1>
        <input
          className="project-name"
          aria-label="Projektname"
          value={project.name}
          onChange={(e) => pdispatch({ type: 'renameProject', name: e.target.value })}
        />
        <div className="dist-select">
          <select aria-label="Verteiler" value={dist.id} onChange={(e) => selectDistribution(e.target.value)}>
            {project.distributions.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
          <button type="button" title="Neuer Verteiler" onClick={() => pdispatch({ type: 'addDistribution' })}>
            + Verteiler
          </button>
          <button type="button" title="Verteiler duplizieren" onClick={() => pdispatch({ type: 'duplicateDistribution', id: dist.id })}>
            Duplizieren
          </button>
          <button
            type="button"
            title="Verteiler löschen"
            disabled={project.distributions.length <= 1}
            onClick={() => {
              if (confirm(`Verteiler „${dist.name}“ löschen?`)) {
                pdispatch({ type: 'removeDistribution', id: dist.id })
                setSelectedId(null)
              }
            }}
          >
            Löschen
          </button>
        </div>
        <nav className="tabs" role="tablist" aria-label="Ansicht">
          {VIEWS.map((v) => (
            <button
              key={v.id}
              type="button"
              role="tab"
              aria-selected={view === v.id}
              className={view === v.id ? 'active' : ''}
              onClick={() => setView(v.id)}
            >
              {v.label}
              {v.id === 'pruefung' && errorCount + warnCount > 0 && (
                <span className={`tab-badge${errorCount ? '' : ' warnung'}`}>{errorCount + warnCount}</span>
              )}
            </button>
          ))}
        </nav>
        <div className="spacer" />
        {message && (
          <span className="message" role="status">
            {message}
          </span>
        )}
        <button
          type="button"
          onClick={() => {
            if (confirm('Neues, leeres Projekt anlegen? Das aktuelle Projekt wird ersetzt.')) {
              pdispatch({ type: 'load', project: createProject() })
              setSelectedId(null)
            }
          }}
        >
          Neu
        </button>
        <button type="button" onClick={() => fileInput.current?.click()}>
          Öffnen…
        </button>
        <button type="button" onClick={exportJson} title="Projekt als JSON-Datei speichern">
          Projekt speichern
        </button>
        <input
          ref={fileInput}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) void importJson(f)
            e.target.value = ''
          }}
        />
      </header>
      <div className={`workspace view-${view}`}>
        {view === 'aufbau' && (
          <DeviceLibrary
            customDevices={project.customDevices}
            hiddenVendors={project.hiddenVendors ?? []}
            onToggleVendor={(vendor) => pdispatch({ type: 'toggleVendor', vendor })}
            onDragStart={setDrag}
            onDragEnd={() => setDrag(null)}
            onQuickAdd={(template) => {
              const hasSpace = dist.fields.some((f) => f.rows.some((r) => findFreeStart(r, template.widthTE) !== null))
              dispatch({ type: 'addDeviceAnywhere', template })
              setMessage(hasSpace ? null : 'Kein Platz mehr frei.')
            }}
            onAddCustom={(device) => pdispatch({ type: 'addCustomDevice', device })}
            onUpdateCustom={(device) => pdispatch({ type: 'updateCustomDevice', device })}
            onRemoveCustom={(id) => pdispatch({ type: 'removeCustomDevice', id })}
          />
        )}
        {view === 'aufbau' ? (
          <Board
            dist={dist}
            drag={drag}
            selectedId={selectedId}
            dispatch={dispatch}
            onSelect={setSelectedId}
            onDragStart={setDrag}
            onDragEnd={() => setDrag(null)}
            flags={flags}
          />
        ) : view === 'pruefung' ? (
          <CheckView dist={dist} findings={findings} onSelect={setSelectedId} />
        ) : view === 'liste' ? (
          <CircuitList dist={dist} projectName={project.name} selectedId={selectedId} onSelect={setSelectedId} />
        ) : view === 'klemmen' ? (
          <TerminalPlan dist={dist} projectName={project.name} date={date} dispatch={dispatch} />
        ) : (
          <PlanView dist={dist} mode={view} selectedId={selectedId} onSelect={setSelectedId} />
        )}
        {view !== 'klemmen' && (
          <PropertiesPanel dist={dist} selectedId={selectedId} dispatch={dispatch} onDeselect={() => setSelectedId(null)} />
        )}
      </div>
    </div>
  )
}
