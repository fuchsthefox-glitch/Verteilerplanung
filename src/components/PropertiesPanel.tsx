import { CATEGORY_LABELS, DESIGNATION_PREFIX } from '../model/catalog'
import type { Action, DevicePatch } from '../model/distribution'
import { allDevices, locateDevice, totalTE } from '../model/layout'
import { actuatorOptions, buildTopology, feederOptions, isActuator, phaseCount, PHASES } from '../model/topology'
import { ampacity, INSTALLATION_METHODS } from '../rules/ampacity'
import { VOLTAGE_DROP_LIMIT_PERCENT, voltageDropPercent } from '../rules/vde'
import type { ControlRef, DeviceSpec, Distribution, InstallationMethod, NetworkSystem, Phase } from '../model/types'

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
    ['Kanäle', spec.channels !== undefined ? String(spec.channels) : undefined],
    ['Schaltstrom je Kanal', spec.channelCurrentA !== undefined ? `${spec.channelCurrentA} A` : undefined],
    ['Busstromaufnahme', spec.busLoadMA !== undefined ? `${spec.busLoadMA} mA` : undefined],
    ['Busstrom Ausgang', spec.busSupplyMA !== undefined ? `${spec.busSupplyMA} mA` : undefined],
    ['Hersteller', spec.vendor],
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
        <label>
          Netzsystem
          <select
            value={dist.network ?? 'TN-S'}
            onChange={(e) => dispatch({ type: 'setNetwork', network: e.target.value as NetworkSystem })}
          >
            <option value="TN-S">TN-S</option>
            <option value="TN-C-S">TN-C-S</option>
            <option value="TT">TT</option>
          </select>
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
  const node = buildTopology(dist).nodes.get(device.id)
  const feeders = feederOptions(dist, device)
  const isFinal = device.spec.category === 'ls' || device.spec.category === 'rcbo'
  const method = device.circuit.installationMethod ?? 'C'
  const iz =
    device.circuit.cableCrossSectionMm2 !== undefined
      ? ampacity(device.circuit.cableCrossSectionMm2, method, phaseCount(device.spec) === 3)
      : undefined
  const du = node ? voltageDropPercent(node) : undefined
  const topo = buildTopology(dist)
  const canBeControlled = !!node && node.children.length === 0 && ['ls', 'rcbo', 'schuetz'].includes(device.spec.category)
  const actuators = actuatorOptions(dist)
  const refs = device.controlledBy ?? []
  /** Wer belegt Kanal ch des Aktors schon (anderer Stromkreis oder andere Zeile dieses Stromkreises)? */
  const channelUser = (actId: string, ch: number, ownIndex: number): string | undefined => {
    const other = allDevices(dist).find(
      (d) => d.id !== device.id && d.controlledBy?.some((c) => c.deviceId === actId && c.channel === ch),
    )
    if (other) return other.designation
    return refs.some((c, i) => i !== ownIndex && c.deviceId === actId && c.channel === ch) ? 'hier' : undefined
  }
  const firstFree = (actId: string): number => {
    const act = actuators.find((a) => a.id === actId)
    const n = act?.spec.channels ?? 1
    return Array.from({ length: n }, (_, i) => i + 1).find((c) => !channelUser(actId, c, -1)) ?? 1
  }
  const setRef = (i: number, patch: Partial<ControlRef>) =>
    update({ controlledBy: refs.map((r, j) => (j === i ? { ...r, ...patch } : r)) })
  const addRef = () => {
    const actId = refs[refs.length - 1]?.deviceId ?? actuators[0].id
    update({ controlledBy: [...refs, { deviceId: actId, channel: firstFree(actId) }] })
  }
  const inheritsPhase = node?.parent !== null && node?.parent?.phase !== undefined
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
        <input
          value={device.designation}
          onChange={(e) => update({ designation: e.target.value, designationManual: e.target.value.trim() !== '' })}
        />
      </label>
      {device.designationManual && (device.spec.designationPrefix ?? DESIGNATION_PREFIX[device.spec.category]) === 'F' && (
        <button type="button" className="link" onClick={() => update({ designation: '', designationManual: false })}>
          BMK automatisch vergeben
        </button>
      )}
      <label>
        Stromkreis / Verbraucher
        <input
          value={device.circuit.description}
          placeholder="z. B. Küche Steckdosen"
          onChange={(e) => update({ circuit: { description: e.target.value } })}
        />
      </label>
      {node && device.spec.category !== 'hauptschalter' && (
        <label>
          Vorgeschaltet
          <select
            value={device.feedFromId ?? ''}
            onChange={(e) => update({ feedFromId: e.target.value || undefined })}
          >
            <option value="">Automatisch ({node.parent?.device.designation || 'Einspeisung'})</option>
            {feeders.map((f) => (
              <option key={f.id} value={f.id}>
                {f.designation} {f.spec.label}
              </option>
            ))}
          </select>
        </label>
      )}
      {canBeControlled && actuators.length > 0 && (
        <div className="control-refs">
          <span className="field-label">Geschaltet über</span>
          {refs.length === 0 && <p className="hint">Direkt, ohne Aktor.</p>}
          {refs.map((r, i) => {
            const act = actuators.find((a) => a.id === r.deviceId)
            return (
              <div key={i} className="control-ref">
                <select
                  aria-label={`Aktor ${i + 1}`}
                  value={r.deviceId}
                  onChange={(e) => setRef(i, { deviceId: e.target.value, channel: firstFree(e.target.value) })}
                >
                  {actuators.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.designation} {a.spec.label}
                    </option>
                  ))}
                </select>
                <select aria-label={`Kanal ${i + 1}`} value={r.channel} onChange={(e) => setRef(i, { channel: Number(e.target.value) })}>
                  {Array.from({ length: act?.spec.channels ?? 0 }, (_, k) => k + 1).map((c) => {
                    const used = channelUser(r.deviceId, c, i)
                    return (
                      <option key={c} value={c}>
                        K{c}
                        {used ? ` (belegt: ${used})` : ''}
                      </option>
                    )
                  })}
                </select>
                <button
                  type="button"
                  className="icon"
                  aria-label={`Kanal ${i + 1} entfernen`}
                  onClick={() => update({ controlledBy: refs.filter((_, j) => j !== i) })}
                >
                  ×
                </button>
                <input
                  aria-label={`Verbraucher an Kanal ${i + 1}`}
                  placeholder="Verbraucher, z. B. Licht Küche"
                  value={r.description ?? ''}
                  onChange={(e) => setRef(i, { description: e.target.value || undefined })}
                />
              </div>
            )
          })}
          <button type="button" className="add-ref" onClick={addRef}>
            + Aktorkanal
          </button>
        </div>
      )}
      {isActuator(device) && (
        <>
          <h3>Kanäle</h3>
          <table className="channels">
            <tbody>
              {Array.from({ length: device.spec.channels ?? 0 }, (_, i) => i + 1).map((c) => {
                const users = [...topo.nodes.values()].flatMap((n) =>
                  n.controllers
                    .filter((k) => k.device.id === device.id && k.channel === c)
                    .map((k) => ({ device: n.device, text: k.description || n.device.circuit.description })),
                )
                return (
                  <tr key={c}>
                    <td>K{c}</td>
                    <td>
                      {users.length === 0
                        ? <span className="hint">frei</span>
                        : users.map((u) => `${u.device.designation}${u.text ? ` ${u.text}` : ''}`).join(', ')}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </>
      )}
      {node && phaseCount(device.spec) === 1 && (
        <label>
          Außenleiter
          <select
            value={inheritsPhase ? '' : (device.phase ?? '')}
            disabled={inheritsPhase}
            title={inheritsPhase ? 'Vorgegeben durch das vorgeschaltete Gerät' : undefined}
            onChange={(e) => update({ phase: (e.target.value || undefined) as Phase | undefined })}
          >
            <option value="">Automatisch ({node.phase})</option>
            {PHASES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </label>
      )}
      {node && (
        <>
      <label>
        Leitungstyp
        <input
          value={device.circuit.cableType ?? ''}
          placeholder="NYM-J"
          onChange={(e) => update({ circuit: { cableType: e.target.value || undefined } })}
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
        </>
      )}
      {isFinal && (
        <label>
          Verlegeart
          <select
            value={method}
            onChange={(e) => update({ circuit: { installationMethod: e.target.value as InstallationMethod } })}
          >
            {INSTALLATION_METHODS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>
        </label>
      )}
      {isFinal && iz !== undefined && (
        <p className={`calc${(device.spec.ratedCurrentA ?? 0) > iz ? ' bad' : ''}`}>
          Iz = {iz.toLocaleString('de-DE')} A bei In = {device.spec.ratedCurrentA} A
        </p>
      )}
      {isFinal && du !== undefined && (
        <p className={`calc${du > VOLTAGE_DROP_LIMIT_PERCENT ? ' bad' : ''}`}>
          Spannungsfall {du.toLocaleString('de-DE', { maximumFractionDigits: 2 })} % (bei In)
        </p>
      )}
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
