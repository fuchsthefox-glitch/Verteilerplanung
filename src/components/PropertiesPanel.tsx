import { CATEGORY_LABELS } from '../model/catalog'
import type { Action, DevicePatch } from '../model/distribution'
import { locateDevice, totalTE } from '../model/layout'
import type { DeviceSpec, Distribution } from '../model/types'

interface Props {
  dist: Distribution
  selectedId: string | null
  dispatch: (a: Action) => void
  onDeselect: () => void
}

function specRows(spec: DeviceSpec): [string, string][] {
  const rows: [string, string | undefined][] = [
    ['Art', CATEGORY_LABELS[spec.category]],
    ['Breite', `${spec.widthTE} TE`],
    ['Polzahl', spec.poles],
    ['Bemessungsstrom In', spec.ratedCurrentA !== undefined ? `${spec.ratedCurrentA} A` : undefined],
    ['Charakteristik', spec.characteristic],
    ['Schaltvermögen Icn', spec.breakingCapacityKA !== undefined ? `${spec.breakingCapacityKA} kA` : undefined],
    ['Differenzstrom IΔn', spec.residualCurrentMA !== undefined ? `${spec.residualCurrentMA} mA` : undefined],
    ['RCD-Typ', spec.rcdType],
    ['SPD-Typ', spec.spdClass],
  ]
  return rows.filter((r): r is [string, string] => r[1] !== undefined)
}

const toNumber = (v: string): number | undefined => (v.trim() === '' ? undefined : Number(v))

export function PropertiesPanel({ dist, selectedId, dispatch, onDeselect }: Props) {
  const loc = selectedId ? locateDevice(dist, selectedId) : undefined
  const { used, total } = totalTE(dist)

  if (!loc) {
    return (
      <aside className="panel props" aria-label="Eigenschaften">
        <h2>Verteiler</h2>
        <label>
          Name
          <input value={dist.name} onChange={(e) => dispatch({ type: 'rename', name: e.target.value })} />
        </label>
        <dl className="summary">
          <dt>Felder</dt>
          <dd>{dist.fields.length}</dd>
          <dt>Belegung</dt>
          <dd>
            {used} / {total} TE ({total ? Math.round((used / total) * 100) : 0} %)
          </dd>
        </dl>
        <p className="hint">Gerät anklicken, um Kenndaten und Stromkreis zu bearbeiten.</p>
      </aside>
    )
  }

  const { device, field, row } = loc
  const update = (patch: DevicePatch) =>
    dispatch({ type: 'updateDevice', deviceId: device.id, patch })

  return (
    <aside className="panel props" aria-label="Eigenschaften">
      <h2>{device.spec.label}</h2>
      <p className="hint">
        {field.name}, Reihe {field.rows.indexOf(row) + 1}, ab TE {device.startTE + 1}
      </p>
      <label>
        BMK
        <input value={device.designation} onChange={(e) => update({ designation: e.target.value })} />
      </label>
      <label>
        Stromkreis / Verbraucher
        <input
          value={device.circuit.description}
          placeholder="z. B. Küche Steckdosen"
          onChange={(e) => update({ circuit: { description: e.target.value } })}
        />
      </label>
      <label>
        Leitungsquerschnitt (mm²)
        <input
          type="number"
          min={0}
          step="any"
          value={device.circuit.cableCrossSectionMm2 ?? ''}
          onChange={(e) => update({ circuit: { cableCrossSectionMm2: toNumber(e.target.value) } })}
        />
      </label>
      <label>
        Leitungslänge (m)
        <input
          type="number"
          min={0}
          step="any"
          value={device.circuit.cableLengthM ?? ''}
          onChange={(e) => update({ circuit: { cableLengthM: toNumber(e.target.value) } })}
        />
      </label>
      <h3>Kenndaten</h3>
      <dl>
        {specRows(device.spec).map(([k, v]) => (
          <div key={k} className="dl-row">
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      <div className="actions">
        <button
          type="button"
          className="danger"
          onClick={() => {
            dispatch({ type: 'removeDevice', deviceId: device.id })
            onDeselect()
          }}
        >
          Gerät entfernen
        </button>
        <button type="button" onClick={onDeselect}>
          Schließen
        </button>
      </div>
    </aside>
  )
}
