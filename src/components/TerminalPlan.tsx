import { useMemo, useRef, useState } from 'react'
import type { Action } from '../model/distribution'
import { allDevices } from '../model/layout'
import { buildTerminalPlan, type Terminal, type TerminalStrip } from '../model/terminals'
import { crossSectionFor, formatMm2, ratedCurrent, TERMINAL_KIND_IDS, TERMINAL_KINDS, type TerminalKind } from '../model/terminalTypes'
import type { Distribution, TerminalPatch } from '../model/types'

interface Props {
  dist: Distribution
  projectName: string
  date: string
  dispatch: (action: Action) => void
}

// Maße der Zeichnung in px
const KW = 26 // Klemmenbreite
const KH = 64 // Klemmenhöhe
const LEFT = 120 // Platz für die Leistenbeschriftung
const TEXT = 118 // Platz für Ziel innen / außen
const BRIDGE = 12 // Abstand je Brücke
const GAP = 46 // Abstand zwischen Leisten

function fill(conductor: string): string {
  if (conductor === 'PE') return 'url(#pe)'
  if (conductor === 'N') return '#9cc9f5'
  if (/^L/.test(conductor)) return '#e3e3e3'
  return '#fff'
}

interface StripGeom {
  strip: TerminalStrip
  top: number
  bridgeTop: number
  termTop: number
  height: number
}

function layout(strips: TerminalStrip[]): { geoms: StripGeom[]; width: number; height: number } {
  let y = 70
  let width = 600
  const geoms = strips.map((strip) => {
    const bridgeH = Math.max(1, strip.bridges.length) * BRIDGE + 6
    const g = { strip, top: y, bridgeTop: y + TEXT, termTop: y + TEXT + bridgeH, height: TEXT + bridgeH + KH + TEXT }
    y += g.height + GAP
    width = Math.max(width, LEFT + strip.terminals.length * KW + 40)
    return g
  })
  return { geoms, width, height: y + 10 }
}

/** Klemmenplan als Zeichnung, automatisch aus dem Verteiler erzeugt und bearbeitbar. */
export function TerminalPlan({ dist, projectName, date, dispatch }: Props) {
  const strips = useMemo(() => buildTerminalPlan(dist), [dist])
  const [selected, setSelected] = useState<string[]>([])
  const [bridgeId, setBridgeId] = useState<string | null>(null)
  const svgRef = useRef<SVGSVGElement>(null)
  const { geoms, width, height } = layout(strips)

  const all = strips.flatMap((s) => s.terminals.map((t) => ({ strip: s, t })))
  const sel = selected.flatMap((k) => all.filter((x) => x.t.key === k))
  const one = sel.length === 1 ? sel[0] : null
  const selStrip = sel.length > 0 && sel.every((x) => x.strip.key === sel[0].strip.key) ? sel[0].strip : null
  const bridge = strips.flatMap((s) => s.bridges.map((b) => ({ strip: s, b }))).find((x) => x.b.id === bridgeId)
  const placed = new Map(allDevices(dist).filter((d) => d.stripKey).map((d) => [d.stripKey!, d]))

  const toggle = (t: Terminal, multi: boolean) => {
    setBridgeId(null)
    setSelected((cur) => (multi ? (cur.includes(t.key) ? cur.filter((k) => k !== t.key) : [...cur, t.key]) : cur.length === 1 && cur[0] === t.key ? [] : [t.key]))
  }

  const saveSvg = () => {
    const svg = svgRef.current
    if (!svg) return
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n${new XMLSerializer().serializeToString(svg)}`
    const url = URL.createObjectURL(new Blob([xml], { type: 'image/svg+xml' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `${dist.name || 'verteiler'} - Klemmenplan.svg`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <>
      <main className="plan" onClick={(e) => e.target === e.currentTarget && setSelected([])}>
        <div className="plan-toolbar">
          <span className="hint">
            Wird automatisch erzeugt. Klemme anklicken zum Bearbeiten, mit Strg/Umschalt mehrere wählen und brücken.
          </span>
          <div className="spacer" />
          <button type="button" onClick={saveSvg}>
            Als SVG speichern
          </button>
          <button type="button" onClick={() => window.print()}>
            Drucken / PDF
          </button>
        </div>
        {strips.length === 0 ? (
          <p className="hint">Noch keine Abgänge im Verteiler. Sobald LS oder RCBO gesetzt sind, entsteht hier der Klemmenplan.</p>
        ) : (
          <>
            <div className="strip-actions">
              {strips.map((s) => {
                const dev = placed.get(s.key)
                return (
                  <div key={s.key} className="strip-row">
                    <strong>{s.designation}</strong>
                    <span className="hint">
                      {s.feeder} · {s.terminals.length} Klemmen · {s.widthTE} TE
                    </span>
                    <button type="button" onClick={() => dispatch({ type: 'addTerminal', stripKey: s.key })} aria-label={`Klemme zu ${s.designation} hinzufügen`}>
                      + Klemme
                    </button>
                    <button type="button" onClick={() => dispatch({ type: 'nBridge', stripKey: s.key })} disabled={s.terminals.filter((t) => t.conductor === 'N').length < 2}>
                      N-Brücke
                    </button>
                    {s.removedCount > 0 && (
                      <button type="button" onClick={() => dispatch({ type: 'restoreTerminals', stripKey: s.key })}>
                        {s.removedCount} entfernte wiederherstellen
                      </button>
                    )}
                    {dev ? (
                      dev.spec.widthTE < s.widthTE ? (
                        <span className="strip-warn">Im Aufbau nur {dev.spec.widthTE} TE frei, {s.widthTE} TE nötig</span>
                      ) : (
                        <span className="hint">im Aufbau gesetzt</span>
                      )
                    ) : (
                      <button type="button" onClick={() => dispatch({ type: 'placeStrip', stripKey: s.key })}>
                        Im Aufbau setzen
                      </button>
                    )}
                  </div>
                )
              })}
            </div>
            <div className="plan-sheet">
              <svg
                ref={svgRef}
                xmlns="http://www.w3.org/2000/svg"
                width={width}
                height={height}
                viewBox={`0 0 ${width} ${height}`}
                role="img"
                aria-label="Klemmenplan"
                fontFamily="Arial, Helvetica, sans-serif"
              >
                <defs>
                  <pattern id="pe" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                    <rect width="8" height="8" fill="#ffe14d" />
                    <rect width="4" height="8" fill="#43a047" />
                  </pattern>
                </defs>
                <rect x={0} y={0} width={width} height={height} fill="#fff" />
                <text x={16} y={30} fontSize={18} fontWeight="bold">
                  Klemmenplan – {dist.name}
                </text>
                <text x={16} y={50} fontSize={11} fill="#555">
                  {projectName} · {date}
                </text>
                {geoms.map((g) => (
                  <StripDrawing
                    key={g.strip.key}
                    g={g}
                    selected={selected}
                    bridgeId={bridgeId}
                    onTerminal={toggle}
                    onBridge={(id) => {
                      setSelected([])
                      setBridgeId(id)
                    }}
                  />
                ))}
              </svg>
            </div>
          </>
        )}
      </main>
      <aside className="panel props" aria-label="Klemme bearbeiten">
        {one ? (
          <>
            <h2>
              Klemme {one.strip.designation}:{one.t.label}
            </h2>
            <p className="hint">{one.t.auto ? `Automatisch aus ${one.t.internal}` : 'Von Hand hinzugefügt'}</p>
            <label>
              Bezeichnung
              <input value={one.t.label} onChange={(e) => dispatch({ type: 'editTerminal', key: one.t.key, patch: { label: e.target.value } })} />
            </label>
            <label>
              Leiter
              <input value={one.t.conductor} placeholder="z. B. L1, N, PE" onChange={(e) => dispatch({ type: 'editTerminal', key: one.t.key, patch: { conductor: e.target.value } })} />
            </label>
            <label>
              Klemmentyp
              <select value={one.t.kind} onChange={(e) => dispatch({ type: 'editTerminal', key: one.t.key, patch: { kind: e.target.value as TerminalKind } })}>
                {TERMINAL_KIND_IDS.map((k) => (
                  <option key={k} value={k}>
                    {TERMINAL_KINDS[k].label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Querschnitt
              <select
                value={one.t.crossSectionAuto ? '' : String(one.t.crossSectionMm2)}
                onChange={(e) =>
                  dispatch({ type: 'editTerminal', key: one.t.key, patch: { crossSectionMm2: e.target.value ? Number(e.target.value) : undefined } })
                }
              >
                <option value="">
                  Aus Absicherung ({formatMm2(crossSectionFor(one.t.protectionA, undefined, one.t.kind))}
                  {one.t.protectionA ? ` bei ${one.t.protectionA} A` : ''})
                </option>
                {TERMINAL_KINDS[one.t.kind].crossSections.map((mm2) => (
                  <option key={mm2} value={mm2}>
                    {formatMm2(mm2)} ({String(ratedCurrent(mm2)).replace('.', ',')} A)
                  </option>
                ))}
              </select>
            </label>
            {one.t.overloaded && (
              <p className="strip-warn">
                Klemme {formatMm2(one.t.crossSectionMm2)} ({String(ratedCurrent(one.t.crossSectionMm2)).replace('.', ',')} A) ist kleiner als die Absicherung {one.t.protectionA} A.
              </p>
            )}
            <label>
              Ziel außen
              <input value={one.t.target} placeholder="Verbraucher / Leitung" onChange={(e) => dispatch({ type: 'editTerminal', key: one.t.key, patch: { target: e.target.value } })} />
            </label>
            <div className="button-row">
              <button type="button" onClick={() => dispatch({ type: 'addTerminal', stripKey: one.strip.key, afterKey: one.t.key })}>
                + Klemme dahinter
              </button>
              <button
                type="button"
                className="danger"
                onClick={() => {
                  dispatch({ type: 'removeTerminal', key: one.t.key })
                  setSelected([])
                }}
              >
                Klemme entfernen
              </button>
            </div>
          </>
        ) : sel.length > 1 ? (
          <>
            <h2>{sel.length} Klemmen gewählt</h2>
            <MultiEdit
              onChange={(patch) => dispatch({ type: 'editTerminals', keys: selected, patch })}
            />
            {selStrip ? (
              <button
                type="button"
                onClick={() => {
                  dispatch({ type: 'addBridge', stripKey: selStrip.key, keys: selected })
                  setSelected([])
                }}
              >
                Brücke setzen
              </button>
            ) : (
              <p className="hint">Brücken nur innerhalb einer Klemmleiste.</p>
            )}
            <button type="button" className="link" onClick={() => setSelected([])}>
              Auswahl aufheben
            </button>
          </>
        ) : bridge ? (
          <>
            <h2>Brücke {bridge.strip.designation}</h2>
            <p className="hint">
              Verbindet Klemme {bridge.b.indices.map((i) => bridge.strip.terminals[i].label).join(', ')}
            </p>
            <button
              type="button"
              className="danger"
              onClick={() => {
                dispatch({ type: 'removeBridge', id: bridge.b.id })
                setBridgeId(null)
              }}
            >
              Brücke entfernen
            </button>
          </>
        ) : (
          <>
            <h2>Klemmenplan</h2>
            <p className="hint">
              Je FI eine Klemmleiste, je Abgang L, N und PE. Jeder Aktorkanal hat eigene Klemmen. Änderungen am Verteiler werden
              übernommen, deine Bearbeitungen bleiben erhalten.
            </p>
          </>
        )}
      </aside>
    </>
  )
}

interface StripProps {
  g: StripGeom
  selected: string[]
  bridgeId: string | null
  onTerminal: (t: Terminal, multi: boolean) => void
  onBridge: (id: string) => void
}

function StripDrawing({ g, selected, bridgeId, onTerminal, onBridge }: StripProps) {
  const { strip, top, bridgeTop, termTop } = g
  const cx = (i: number) => LEFT + i * KW + KW / 2
  const right = LEFT + strip.terminals.length * KW
  return (
    <g>
      <text x={16} y={termTop + KH / 2} fontSize={16} fontWeight="bold">
        {strip.designation}
      </text>
      <text x={16} y={termTop + KH / 2 + 16} fontSize={10} fill="#555">
        {strip.feeder}
      </text>
      <text x={16} y={top + 12} fontSize={9} fill="#777">
        Ziel innen
      </text>
      <text x={16} y={termTop + KH + TEXT - 4} fontSize={9} fill="#777">
        Ziel außen
      </text>
      {/* Endplatten */}
      <rect x={LEFT - 6} y={termTop - 4} width={6} height={KH + 8} fill="#555" />
      <rect x={right} y={termTop - 4} width={6} height={KH + 8} fill="#555" />
      {strip.terminals.map((t, i) => {
        const x = LEFT + i * KW
        const isSel = selected.includes(t.key)
        return (
          <g
            key={t.key}
            role="button"
            aria-label={`Klemme ${strip.designation}:${t.label}`}
            className="terminal"
            onClick={(e) => onTerminal(t, e.ctrlKey || e.metaKey || e.shiftKey)}
          >
            <rect x={x} y={termTop} width={KW} height={KH} fill={fill(t.conductor)} stroke={isSel || t.overloaded ? '#d32f2f' : '#333'} strokeWidth={isSel ? 2.5 : t.overloaded ? 1.8 : 1} />
            {TERMINAL_KINDS[t.kind].levels > 1 && <line x1={x + 2} y1={termTop + 3} x2={x + KW - 2} y2={termTop + 3} stroke="#6a1b9a" strokeWidth={2} />}
            {t.kind === 'sicherung' && <rect x={x + 7} y={termTop + KH - 24} width={KW - 14} height={8} fill="#fff" stroke="#333" />}
            <circle cx={x + KW / 2} cy={termTop + 10} r={4} fill="#fff" stroke="#333" />
            <circle cx={x + KW / 2} cy={termTop + KH - 10} r={4} fill="#fff" stroke="#333" />
            <rect x={x + 3} y={termTop + KH / 2 - 13} width={KW - 6} height={26} fill="#fff" opacity={0.85} />
            <text x={x + KW / 2} y={termTop + KH / 2 - 2} fontSize={10} fontWeight="bold" textAnchor="middle">
              {t.label}
            </text>
            <text x={x + KW / 2} y={termTop + KH / 2 + 9} fontSize={8} textAnchor="middle">
              {t.conductor}
            </text>
            <text x={x + KW / 2} y={termTop + KH + 16} fontSize={7} textAnchor="middle" fill={t.overloaded ? '#d32f2f' : '#555'}>
              {String(t.crossSectionMm2).replace('.', ',')}
            </text>
            {/* Ziel innen oben, Ziel außen unten, senkrecht */}
            <text transform={`translate(${x + KW / 2 + 3} ${bridgeTop - 4}) rotate(-90)`} fontSize={9} fill={t.edited ? '#1565c0' : '#000'}>
              {t.internal}
            </text>
            <line x1={x + KW / 2} y1={termTop + KH} x2={x + KW / 2} y2={termTop + KH + 6} stroke="#333" />
            <text transform={`translate(${x + KW / 2 + 3} ${termTop + KH + 22}) rotate(90)`} fontSize={9} fill={t.edited ? '#1565c0' : '#000'}>
              {t.target}
            </text>
          </g>
        )
      })}
      {strip.bridges.map((b, j) => {
        const y = bridgeTop + 6 + j * BRIDGE
        const first = cx(b.indices[0])
        const last = cx(b.indices[b.indices.length - 1])
        const sel = b.id === bridgeId
        return (
          <g key={b.id} role="button" aria-label={`Brücke ${strip.designation} ${b.indices.map((i) => strip.terminals[i].label).join('-')}`} className="bridge" onClick={() => onBridge(b.id)}>
            <line x1={first} y1={y} x2={last} y2={y} stroke="transparent" strokeWidth={10} />
            <line x1={first} y1={y} x2={last} y2={y} stroke={sel ? '#d32f2f' : '#1565c0'} strokeWidth={3} />
            {b.indices.map((i) => (
              <g key={i}>
                <line x1={cx(i)} y1={y} x2={cx(i)} y2={termTop + 6} stroke={sel ? '#d32f2f' : '#1565c0'} strokeWidth={2} />
                <circle cx={cx(i)} cy={y} r={3} fill={sel ? '#d32f2f' : '#1565c0'} />
              </g>
            ))}
          </g>
        )
      })}
    </g>
  )
}

function MultiEdit({ onChange }: { onChange: (patch: TerminalPatch) => void }) {
  return (
    <>
      <label>
        Klemmentyp für alle
        <select value="" onChange={(e) => e.target.value && onChange({ kind: e.target.value as TerminalKind })}>
          <option value="">– ändern –</option>
          {TERMINAL_KIND_IDS.map((k) => (
            <option key={k} value={k}>
              {TERMINAL_KINDS[k].label}
            </option>
          ))}
        </select>
      </label>
      <label>
        Querschnitt für alle
        <select
          value=""
          onChange={(e) => e.target.value && onChange({ crossSectionMm2: e.target.value === 'auto' ? undefined : Number(e.target.value) })}
        >
          <option value="">– ändern –</option>
          <option value="auto">Aus Absicherung</option>
          {[1.5, 2.5, 4, 6, 10, 16, 35].map((mm2) => (
            <option key={mm2} value={mm2}>
              {formatMm2(mm2)}
            </option>
          ))}
        </select>
      </label>
    </>
  )
}
