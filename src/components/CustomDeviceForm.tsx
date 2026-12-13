import { useState, type FormEvent } from 'react'
import { CATEGORY_LABELS } from '../model/catalog'
import type { CustomDeviceInput } from '../model/project'
import type { DeviceCategory, PoleConfig, RcdType, SpdClass, TripCharacteristic } from '../model/types'

interface Props {
  initial?: CustomDeviceInput
  onSave: (device: CustomDeviceInput) => void
  onCancel: () => void
}

const CATEGORIES = Object.keys(CATEGORY_LABELS) as DeviceCategory[]
const POLES: PoleConfig[] = ['1', '1+N', '2', '3', '3+N', '4']

const EMPTY: CustomDeviceInput = { category: 'ls', label: '', widthTE: 1, poles: '1', ratedCurrentA: 16, characteristic: 'B', breakingCapacityKA: 6 }

const num = (v: string): number | undefined => (v.trim() === '' ? undefined : Number(v))

/** Formular für herstellerneutrale eigene Geräte. Felder richten sich nach der Geräteart. */
export function CustomDeviceForm({ initial, onSave, onCancel }: Props) {
  const [d, setD] = useState<CustomDeviceInput>(initial ?? EMPTY)
  const set = (patch: Partial<CustomDeviceInput>) => setD((x) => ({ ...x, ...patch }))
  const c = d.category
  const isBus = c === 'knx' || c === 'smarthome'
  const hasPoles = c !== 'klemme' && c !== 'leerfeld' && !isBus
  const hasCurrent = hasPoles && c !== 'uess'
  const hasTrip = c === 'ls' || c === 'rcbo'
  const hasRcd = c === 'rcd' || c === 'rcbo'

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!d.label.trim() || !Number.isInteger(d.widthTE) || d.widthTE < 1) return
    const clean: CustomDeviceInput = { category: c, label: d.label.trim(), widthTE: d.widthTE }
    if (hasPoles) clean.poles = d.poles ?? '1'
    if (hasCurrent && d.ratedCurrentA !== undefined) clean.ratedCurrentA = d.ratedCurrentA
    if (hasTrip) {
      clean.characteristic = d.characteristic ?? 'B'
      if (d.breakingCapacityKA !== undefined) clean.breakingCapacityKA = d.breakingCapacityKA
    }
    if (hasRcd) {
      clean.residualCurrentMA = d.residualCurrentMA ?? 30
      clean.rcdType = d.rcdType ?? 'A'
    }
    if (c === 'uess') clean.spdClass = d.spdClass ?? 'T2'
    if (isBus) {
      if (d.channels !== undefined) clean.channels = d.channels
      if (d.channelKind && d.channelKind !== 'ausgang') clean.channelKind = d.channelKind
      if (d.channelCurrentA !== undefined) clean.channelCurrentA = d.channelCurrentA
      if (c === 'knx' && d.busLoadMA !== undefined) clean.busLoadMA = d.busLoadMA
      if (c === 'knx' && d.busSupplyMA !== undefined) {
        clean.busSupplyMA = d.busSupplyMA
        clean.designationPrefix = 'G'
      }
    }
    onSave(clean)
  }

  return (
    <form className="custom-form" onSubmit={submit} aria-label="Eigenes Gerät">
      <h3>{initial ? 'Gerät bearbeiten' : 'Eigenes Gerät'}</h3>
      <label>
        Art
        <select value={c} onChange={(e) => set({ category: e.target.value as DeviceCategory })}>
          {CATEGORIES.map((k) => (
            <option key={k} value={k}>
              {CATEGORY_LABELS[k]}
            </option>
          ))}
        </select>
      </label>
      <label>
        Bezeichnung
        <input required value={d.label} placeholder="z. B. LS 1-polig B13" onChange={(e) => set({ label: e.target.value })} />
      </label>
      <div className="form-grid">
        <label>
          Breite (TE)
          <input type="number" min={1} step={1} required value={d.widthTE} onChange={(e) => set({ widthTE: Number(e.target.value) })} />
        </label>
        {hasPoles && (
          <label>
            Polzahl
            <select value={d.poles ?? '1'} onChange={(e) => set({ poles: e.target.value as PoleConfig })}>
              {POLES.map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
          </label>
        )}
        {hasCurrent && (
          <label>
            In (A)
            <input type="number" min={0} step="any" value={d.ratedCurrentA ?? ''} onChange={(e) => set({ ratedCurrentA: num(e.target.value) })} />
          </label>
        )}
        {hasTrip && (
          <>
            <label>
              Charakteristik
              <select value={d.characteristic ?? 'B'} onChange={(e) => set({ characteristic: e.target.value as TripCharacteristic })}>
                <option>B</option>
                <option>C</option>
                <option>D</option>
              </select>
            </label>
            <label>
              Icn (kA)
              <input type="number" min={0} step="any" value={d.breakingCapacityKA ?? ''} onChange={(e) => set({ breakingCapacityKA: num(e.target.value) })} />
            </label>
          </>
        )}
        {hasRcd && (
          <>
            <label>
              IΔn (mA)
              <select value={d.residualCurrentMA ?? 30} onChange={(e) => set({ residualCurrentMA: Number(e.target.value) })}>
                {[10, 30, 100, 300, 500].map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Typ
              <select value={d.rcdType ?? 'A'} onChange={(e) => set({ rcdType: e.target.value as RcdType })}>
                {['AC', 'A', 'F', 'B'].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
          </>
        )}
        {isBus && (
          <>
            <label>
              Kanäle
              <input type="number" min={0} step={1} value={d.channels ?? ''} onChange={(e) => set({ channels: num(e.target.value) })} />
            </label>
            <label>
              Kanalart
              <select value={d.channelKind ?? 'ausgang'} onChange={(e) => set({ channelKind: e.target.value as 'ausgang' | 'eingang' | 'bus' })}>
                <option value="ausgang">Ausgang</option>
                <option value="eingang">Eingang</option>
                <option value="bus">Busanschluss</option>
              </select>
            </label>
            <label>
              A je Kanal
              <input type="number" min={0} step="any" value={d.channelCurrentA ?? ''} onChange={(e) => set({ channelCurrentA: num(e.target.value) })} />
            </label>
          </>
        )}
        {c === 'knx' && (
          <>
            <label>
              Busstrom (mA)
              <input type="number" min={0} step="any" value={d.busLoadMA ?? ''} onChange={(e) => set({ busLoadMA: num(e.target.value) })} />
            </label>
            <label title="Nur bei Spannungsversorgungen">
              Versorgung (mA)
              <input type="number" min={0} step="any" value={d.busSupplyMA ?? ''} onChange={(e) => set({ busSupplyMA: num(e.target.value) })} />
            </label>
          </>
        )}
        {c === 'uess' && (
          <label>
            SPD-Typ
            <select value={d.spdClass ?? 'T2'} onChange={(e) => set({ spdClass: e.target.value as SpdClass })}>
              {['T1', 'T2', 'T1+T2', 'T3'].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
        )}
      </div>
      <div className="actions">
        <button type="submit" className="primary">
          Speichern
        </button>
        <button type="button" onClick={onCancel}>
          Abbrechen
        </button>
      </div>
    </form>
  )
}
