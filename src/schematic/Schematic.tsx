import { forwardRef, type ReactNode } from 'react'
import { shortLabel } from '../model/catalog'
import { cableLabel, PLAN_TITLES } from './labels'
import { buildTopology, phaseCount, type CircuitNode, type Conductor } from '../model/topology'
import type { Distribution } from '../model/types'
import { attachX, bandTop, busOffset, computeLayout, slotX, type Geometry, type Layout, type PlanMode, type Placed } from './layout'

/**
 * Übersichtsschaltplan (einpolig) und Stromlaufplan (allpolig), automatisch aus dem Verteiler erzeugt.
 * Schaltzeichen angelehnt an DIN EN 60617, Darstellung nach DIN EN 61082-1.
 */

interface Props {
  dist: Distribution
  mode: PlanMode
  selectedId: string | null
  onSelect: (id: string) => void
  /** Datum für das Schriftfeld. */
  date: string
}

const INK = '#111'
const SELECTED = '#1f6feb'

/** Schrägstriche für die Leiteranzahl (DIN EN 60617-3). */
function Strokes({ x, y, count }: { x: number; y: number; count: number }) {
  if (count <= 1) return null
  if (count > 5) {
    return (
      <g>
        <line x1={x - 5} y1={y + 4} x2={x + 5} y2={y - 4} />
        <text x={x + 7} y={y + 3} stroke="none">
          {count}
        </text>
      </g>
    )
  }
  return (
    <g>
      {Array.from({ length: count }, (_, i) => {
        const yy = y + (i - (count - 1) / 2) * 4
        return <line key={i} x1={x - 4} y1={yy + 3} x2={x + 4} y2={yy - 3} />
      })}
    </g>
  )
}

type Mark = 'leistungsschalter' | 'lasttrenner' | 'schuetz' | 'none'

function markFor(node: CircuitNode): Mark {
  switch (node.device.spec.category) {
    case 'ls':
    case 'rcbo':
      return 'leistungsschalter'
    case 'hauptschalter':
      return 'lasttrenner'
    case 'schuetz':
      return 'schuetz'
    default:
      return 'none'
  }
}

/** Schließer in einer senkrechten Leitung von y0 bis y0+100. */
function Contact({ x, y0, mark }: { x: number; y0: number; mark: Mark }) {
  const yf = y0 + 25
  return (
    <g>
      <line x1={x} y1={y0} x2={x} y2={yf} />
      <line x1={x} y1={y0 + 50} x2={x - 10} y2={y0 + 27} />
      <line x1={x} y1={y0 + 50} x2={x} y2={y0 + 100} />
      {mark === 'leistungsschalter' && (
        <g>
          <line x1={x - 3} y1={yf - 3} x2={x + 3} y2={yf + 3} />
          <line x1={x - 3} y1={yf + 3} x2={x + 3} y2={yf - 3} />
        </g>
      )}
      {mark === 'lasttrenner' && (
        <g>
          <circle cx={x} cy={yf + 3} r={2.5} fill="#fff" />
          <line x1={x - 4} y1={yf} x2={x + 4} y2={yf} />
        </g>
      )}
      {mark === 'schuetz' && <path d={`M ${x - 3.5} ${yf} a 3.5 3.5 0 0 0 7 0`} fill="none" />}
    </g>
  )
}

function Spd({ x, y0 }: { x: number; y0: number }) {
  return (
    <g>
      <line x1={x} y1={y0} x2={x} y2={y0 + 36} />
      <rect x={x - 4} y={y0 + 36} width={8} height={22} fill="#fff" />
      <polyline points={`${x - 7},${y0 + 56} ${x + 5},${y0 + 39} ${x + 8},${y0 + 39}`} fill="none" />
      <line x1={x} y1={y0 + 58} x2={x} y2={y0 + 72} />
    </g>
  )
}

function Earth({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <line x1={x - 7} y1={y} x2={x + 7} y2={y} />
      <line x1={x - 4.5} y1={y + 4} x2={x + 4.5} y2={y + 4} />
      <line x1={x - 2} y1={y + 8} x2={x + 2} y2={y + 8} />
    </g>
  )
}

function Box({ x, y, label }: { x: number; y: number; label: string }) {
  return (
    <g>
      <rect x={x} y={y} width={18} height={14} fill="#fff" />
      <text x={x + 9} y={y + 10} textAnchor="middle" stroke="none" fontSize={8}>
        {label}
      </text>
    </g>
  )
}

function DeviceSymbol({ g, p, L }: { g: Geometry; p: Placed; L: Layout }) {
  const { node, left } = p
  const y0 = bandTop(p.depth)
  const cat = node.device.spec.category
  const ax = attachX(g, left)
  const out: ReactNode[] = []
  const switchedX = node.switched.map((c) => slotX(g, left, c))
  const minX = Math.min(...switchedX)
  const maxX = Math.max(...switchedX)

  if (cat === 'uess') {
    const conds = g.mode === 'einpolig' ? node.conductors.slice(0, 1) : node.conductors
    conds.forEach((c) => out.push(<Spd key={c} x={slotX(g, left, c)} y0={y0} />))
    if (g.mode === 'einpolig') {
      const x = slotX(g, left, 'L1')
      out.push(<line key="pe" x1={x} y1={y0 + 72} x2={x} y2={y0 + 80} />, <Earth key="e" x={x} y={y0 + 80} />)
    } else {
      const pe = slotX(g, left, 'PE')
      out.push(
        <line key="h" x1={minX} y1={y0 + 72} x2={pe} y2={y0 + 72} />,
        <line key="pe" x1={pe} y1={y0 + 72} x2={pe} y2={L.yPE} />,
        <circle key="d" cx={pe} cy={L.yPE} r={2} fill={INK} />,
      )
    }
  } else {
    const mark = markFor(node)
    const conds = g.mode === 'einpolig' ? node.conductors.slice(0, 1) : node.conductors
    conds.forEach((c) => {
      const x = slotX(g, left, c)
      if (g.mode === 'einpolig' || node.switched.includes(c)) out.push(<Contact key={c} x={x} y0={y0} mark={mark} />)
      else out.push(<line key={c} x1={x} y1={y0} x2={x} y2={y0 + 100} />)
    })
    const overcurrent = cat === 'ls' || cat === 'rcbo'
    const residual = cat === 'rcd' || cat === 'rcbo'
    const coil = cat === 'schuetz'
    const linkEnd = overcurrent || coil ? ax : residual ? ax + 9 : maxX - 5
    if (linkEnd > minX - 5) {
      out.push(<line key="link" x1={minX - 5} y1={y0 + 38} x2={linkEnd} y2={y0 + 38} strokeDasharray="3 2" />)
    }
    if (overcurrent) out.push(<Box key="i" x={ax} y={y0 + 31} label="I>" />)
    if (coil) {
      out.push(<rect key="coil" x={ax} y={y0 + 31} width={18} height={14} fill="#fff" />)
    }
    if (residual) {
      const cx = (minX + maxX) / 2
      const rx = (maxX - minX) / 2 + 6
      out.push(
        <ellipse key="t" cx={cx} cy={y0 + 62} rx={rx} ry={4} fill="none" />,
        <line key="tl" x1={cx + rx} y1={y0 + 62} x2={ax} y2={y0 + 62} />,
        <Box key="d" x={ax} y={y0 + 55} label="IΔ" />,
        <line key="dl" x1={ax + 9} y1={y0 + 55} x2={ax + 9} y2={overcurrent ? y0 + 45 : y0 + 38} strokeDasharray="3 2" />,
      )
    }
  }

  out.push(
    <text key="bmk" x={ax - 2} y={y0 + 86} fontWeight={700} stroke="none" fontSize={10}>
      {node.device.designation}
    </text>,
    <text key="lbl" x={ax - 2} y={y0 + 98} stroke="none">
      {shortLabel(node.device.spec)}
    </text>,
  )
  return <>{out}</>
}

function junctionDot(childLeft: number, parentLeft: number, lastLeft: number): boolean {
  const ends = 1 + (childLeft > parentLeft ? 1 : 0) + (childLeft < lastLeft ? 1 : 0) + (childLeft === parentLeft ? 1 : 0)
  return ends >= 3
}

function Connections({ g, p, L }: { g: Geometry; p: Placed; L: Layout }) {
  const { node, left } = p
  const y0 = bandTop(p.depth)
  const isSpd = node.device.spec.category === 'uess'
  const conds: Conductor[] = g.mode === 'einpolig' ? node.conductors.slice(0, 1) : node.conductors
  const out: ReactNode[] = []
  const strokeCount = node.conductors.length + 1

  if (p.lastChildLeft !== undefined) {
    const last = p.lastChildLeft
    for (const c of conds) {
      const by = y0 + 118 + busOffset(g, c)
      out.push(
        <line key={`v${c}`} x1={slotX(g, left, c)} y1={y0 + 100} x2={slotX(g, left, c)} y2={by} />,
        <line key={`h${c}`} x1={slotX(g, left, c)} y1={by} x2={slotX(g, last, c)} y2={by} />,
      )
    }
    if (g.mode === 'einpolig') out.push(<Strokes key="s" x={slotX(g, left, 'L1')} y={y0 + 108} count={strokeCount} />)
    for (const child of node.children) {
      const cp = L.placed.find((x) => x.node === child)!
      const cconds = g.mode === 'einpolig' ? child.conductors.slice(0, 1) : child.conductors
      for (const c of cconds) {
        const x = slotX(g, cp.left, c)
        const by = y0 + 118 + busOffset(g, c)
        out.push(<line key={`${child.device.id}${c}`} x1={x} y1={by} x2={x} y2={bandTop(cp.depth)} />)
        if (junctionDot(cp.left, left, last)) out.push(<circle key={`d${child.device.id}${c}`} cx={x} cy={by} r={2} fill={INK} />)
      }
    }
  } else if (!isSpd) {
    const ctls = node.controllers
    const yC = L.yTerm - 100
    const outputs = Math.max(1, ctls.length)
    const lefts = Array.from({ length: outputs }, (_, i) => left + i * g.colW)
    const busY = (c: Conductor) => yC - 26 + (g.mode === 'einpolig' ? 0 : busOffset(g, c) * 0.6)

    if (ctls.length === 0) {
      for (const c of conds) {
        const x = slotX(g, left, c)
        out.push(<line key={`x${c}`} x1={x} y1={y0 + 100} x2={x} y2={L.yTerm} />)
      }
    } else {
      // Verteilung vom LS auf die Aktorkanäle
      for (const c of conds) {
        const x0 = slotX(g, left, c)
        const by = busY(c)
        out.push(<line key={`x${c}`} x1={x0} y1={y0 + 100} x2={x0} y2={by} />)
        if (outputs > 1) out.push(<line key={`b${c}`} x1={x0} y1={by} x2={slotX(g, lefts[outputs - 1], c)} y2={by} />)
        lefts.forEach((l, i) => {
          const x = slotX(g, l, c)
          if (c !== 'N') {
            out.push(<line key={`o${c}${i}`} x1={x} y1={by} x2={x} y2={yC} />, <Contact key={`k${c}${i}`} x={x} y0={yC} mark="none" />)
          } else {
            out.push(<line key={`o${c}${i}`} x1={x} y1={by} x2={x} y2={L.yTerm} />)
          }
          if (outputs > 1 && (i < outputs - 1 || i === 0)) out.push(<circle key={`j${c}${i}`} cx={x} cy={by} r={2} fill={INK} />)
        })
      }
      ctls.forEach((ctl, i) => {
        const phases = conds.filter((c) => c !== 'N').map((c) => slotX(g, lefts[i], c))
        const ax = attachX(g, lefts[i])
        if (phases.length > 1) {
          out.push(<line key={`kl${i}`} x1={Math.min(...phases) - 5} y1={yC + 38} x2={Math.max(...phases) - 5} y2={yC + 38} strokeDasharray="3 2" />)
        }
        out.push(
          <text key={`kb${i}`} x={ax - 2} y={yC + 34} fontWeight={700} stroke="none">
            {ctl.device.designation}
          </text>,
          <text key={`kc${i}`} x={ax - 2} y={yC + 46} stroke="none">
            Kanal {ctl.channel}
          </text>,
        )
      })
    }
    if (g.mode === 'einpolig') out.push(<Strokes key="s" x={slotX(g, left, 'L1')} y={y0 + 112} count={strokeCount} />)

    lefts.forEach((l, i) => {
      for (const c of conds) out.push(<circle key={`t${c}${i}`} cx={slotX(g, l, c)} cy={L.yTerm} r={2.2} fill="#fff" />)
      if (g.mode === 'allpolig') {
        const pe = slotX(g, l, 'PE')
        out.push(
          <line key={`pe${i}`} x1={pe} y1={L.yTerm} x2={pe} y2={L.yPE} />,
          <circle key={`pet${i}`} cx={pe} cy={L.yTerm} r={2.2} fill="#fff" />,
          <circle key={`ped${i}`} cx={pe} cy={L.yPE} r={2} fill={INK} />,
        )
      }
      const ctl = ctls[i]
      const tx = g.mode === 'einpolig' ? l + 32 : l + 72
      const desc = (ctl?.description || node.device.circuit.description).trim() || '–'
      const conductorsText = phaseCount(node.device.spec) === 3 ? '3/N/PE' : `${node.phase}/N/PE`
      const bmk = outputs > 1 ? `${node.device.designation}.${i + 1}` : node.device.designation
      const lines = [
        { text: desc.length > 34 ? `${desc.slice(0, 33)}…` : desc, bold: true },
        { text: cableLabel(node), bold: false },
        { text: `${bmk}  ${conductorsText}${ctl ? `  über ${ctl.device.designation}/${ctl.channel}` : ''}`, bold: false },
      ]
      lines.forEach((ln, k) => {
        const x = tx + k * 13
        out.push(
          <text
            key={`txt${i}-${k}`}
            x={x}
            y={L.yTerm + 8}
            transform={`rotate(-90 ${x} ${L.yTerm + 8})`}
            textAnchor="end"
            fontWeight={ln.bold ? 700 : 400}
            stroke="none"
          >
            {ln.text}
          </text>,
        )
      })
    })
  }
  return <>{out}</>
}

function Supply({ dist, L }: { dist: Distribution; L: Layout }) {
  const { g } = L
  const conds: Conductor[] = g.mode === 'einpolig' ? ['L1'] : ['L1', 'L2', 'L3', 'N']
  const out: ReactNode[] = [
    <text key="lbl" x={g.marginLeft} y={13} stroke="none" fontSize={10} fontWeight={700}>
      Einspeisung 3/N/PE AC 50 Hz 230/400 V, {dist.network ?? 'TN-S'}
    </text>,
  ]
  if (L.rootsLeft.length === 0) return <>{out}</>
  const first = L.rootsLeft[0]
  const last = L.rootsLeft[L.rootsLeft.length - 1]
  for (const c of conds) {
    const by = 34 + busOffset(g, c)
    const x0 = slotX(g, first, c)
    out.push(<line key={`in${c}`} x1={x0} y1={20} x2={x0} y2={by} />)
    if (last !== first) out.push(<line key={`b${c}`} x1={x0} y1={by} x2={slotX(g, last, c)} y2={by} />)
    L.rootsLeft.forEach((rl, i) => {
      const x = slotX(g, rl, c)
      out.push(<line key={`r${c}${i}`} x1={x} y1={by} x2={x} y2={bandTop(1)} />)
    })
    if (g.mode === 'allpolig') {
      out.push(
        <text key={`n${c}`} x={x0 + 2} y={27} stroke="none" fontSize={7}>
          {c}
        </text>,
      )
    }
  }
  if (g.mode === 'einpolig') {
    out.push(<Strokes key="s" x={slotX(g, first, 'L1')} y={26} count={5} />)
  } else {
    out.push(
      <line key="pe" x1={20} y1={20} x2={20} y2={L.yPE} />,
      <line key="peb" x1={20} y1={L.yPE} x2={L.width - 20} y2={L.yPE} />,
      <text key="pel" x={23} y={27} stroke="none" fontSize={7}>
        PE
      </text>,
      <text key="pebl" x={L.width - 20} y={L.yPE - 4} textAnchor="end" stroke="none" fontSize={8}>
        PE-Schiene
      </text>,
    )
  }
  return <>{out}</>
}

function TitleBlock({ dist, mode, L, date }: { dist: Distribution; mode: PlanMode; L: Layout; date: string }) {
  const w = 440
  const h = 60
  const x = L.width - w - 20
  const y = L.height - h - 16
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} fill="#fff" />
      <line x1={x + 270} y1={y} x2={x + 270} y2={y + h} />
      <line x1={x + 270} y1={y + 20} x2={x + w} y2={y + 20} />
      <line x1={x + 270} y1={y + 40} x2={x + w} y2={y + 40} />
      <text x={x + 10} y={y + 24} stroke="none" fontSize={14} fontWeight={700}>
        {PLAN_TITLES[mode]}
      </text>
      <text x={x + 10} y={y + 44} stroke="none" fontSize={11}>
        {dist.name}
      </text>
      <text x={x + 278} y={y + 14} stroke="none">
        Datum: {date}
      </text>
      <text x={x + 278} y={y + 34} stroke="none">
        Blatt 1 / 1
      </text>
      <text x={x + 278} y={y + 54} stroke="none" fontSize={8}>
        DIN EN 60617 · DIN EN 61082-1
      </text>
    </g>
  )
}

export const Schematic = forwardRef<SVGSVGElement, Props>(function Schematic({ dist, mode, selectedId, onSelect, date }, ref) {
  const topo = buildTopology(dist)
  const L = computeLayout(topo, mode)
  const { g } = L
  return (
    <svg
      ref={ref}
      xmlns="http://www.w3.org/2000/svg"
      width={L.width}
      height={L.height}
      viewBox={`0 0 ${L.width} ${L.height}`}
      fontFamily="Arial, Helvetica, sans-serif"
      fontSize={9}
      stroke={INK}
      strokeWidth={1}
      fill={INK}
      role="img"
      aria-label={PLAN_TITLES[mode]}
    >
      <rect x={0} y={0} width={L.width} height={L.height} fill="#fff" stroke="none" />
      <Supply dist={dist} L={L} />
      {L.placed.map((p) => {
        const sel = p.node.device.id === selectedId
        return (
          <g key={p.node.device.id} stroke={sel ? SELECTED : INK} fill={sel ? SELECTED : INK}>
            <Connections g={g} p={p} L={L} />
            <g
              data-testid={`plan-${p.node.device.designation}`}
              style={{ cursor: 'pointer' }}
              onClick={() => onSelect(p.node.device.id)}
            >
              <rect x={p.left + 2} y={bandTop(p.depth)} width={g.colW - 4} height={104} fill="transparent" stroke="none" />
              <DeviceSymbol g={g} p={p} L={L} />
            </g>
          </g>
        )
      })}
      {topo.roots.length === 0 && (
        <text x={g.marginLeft} y={bandTop(1) + 30} stroke="none" fontSize={12}>
          Noch keine Geräte gesetzt. Bestücke den Verteiler in der Ansicht „Aufbau“.
        </text>
      )}
      <TitleBlock dist={dist} mode={mode} L={L} date={date} />
    </svg>
  )
})
