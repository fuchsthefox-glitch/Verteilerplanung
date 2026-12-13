import { shortLabel } from '../model/catalog'
import { buildTopology, phaseCount } from '../model/topology'
import type { Distribution } from '../model/types'
import { voltageDropPercent } from '../rules/vde'
import { cableLabel } from '../schematic/labels'

interface Props {
  dist: Distribution
  projectName: string
  selectedId: string | null
  onSelect: (id: string | null) => void
}

/** Stromkreisliste / Legende für die Verteilertür. */
export function CircuitList({ dist, projectName, selectedId, onSelect }: Props) {
  const nodes = [...buildTopology(dist).nodes.values()]
  return (
    <main className="circuits">
      <div className="plan-toolbar">
        <span className="hint">Reihenfolge wie im Verteiler. Zeile anklicken zum Bearbeiten.</span>
        <div className="spacer" />
        <button type="button" onClick={() => window.print()}>
          Drucken / PDF
        </button>
      </div>
      <div className="circuit-sheet">
        <h2>Stromkreisliste – {dist.name}</h2>
        <p className="hint">
          {projectName} · Netz {dist.network ?? 'TN-S'} · 3/N/PE AC 50 Hz 230/400 V
        </p>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>BMK</th>
                <th>Gerät</th>
                <th>Kenndaten</th>
                <th>Leiter</th>
                <th>Vorgeschaltet</th>
                <th>Aktor</th>
                <th>Stromkreis</th>
                <th>Leitung</th>
                <th>Verlegeart</th>
                <th>ΔU</th>
              </tr>
            </thead>
            <tbody>
              {nodes.map((n) => {
                const final = n.children.length === 0 && n.device.spec.category !== 'uess'
                const du = voltageDropPercent(n)
                return (
                  <tr
                    key={n.device.id}
                    className={n.device.id === selectedId ? 'selected' : ''}
                    onClick={() => onSelect(n.device.id)}
                  >
                    <td className="bmk">{n.device.designation}</td>
                    <td>{n.device.spec.label}</td>
                    <td>{shortLabel(n.device.spec)}</td>
                    <td>{phaseCount(n.device.spec) === 3 ? 'L1–L3' : n.phase}</td>
                    <td>{n.parent?.device.designation ?? 'Einspeisung'}</td>
                    <td>{n.controller ? `${n.controller.device.designation} K${n.controller.channel}` : ''}</td>
                    <td>{n.device.circuit.description}</td>
                    <td>{final ? cableLabel(n) : ''}</td>
                    <td>{final ? (n.device.circuit.installationMethod ?? 'C') : ''}</td>
                    <td>{du !== undefined ? `${du.toLocaleString('de-DE', { maximumFractionDigits: 2 })} %` : ''}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        {nodes.length === 0 && <p>Noch keine Geräte gesetzt.</p>}
      </div>
    </main>
  )
}
