// Built-in diagrams, chosen by keyword in a block's `diagramPrompt`.
// SVG versions of the drawings in the iOS Components/DiagramView.swift.

import { cn } from '@/lib/cn'
import { Atom, ArrowDownToLine, ArrowLeft, ArrowRight, Leaf, Package, Sun, Zap } from 'lucide-react'

type Kind = 'atom' | 'cell' | 'solar' | 'photosynthesis' | 'states' | 'force' | 'gravity' | 'energy' | 'generic'

export function diagramKind(prompt: string | undefined | null): Kind {
  const p = (prompt ?? '').toLowerCase()
  if (p.includes('atom')) return 'atom'
  if (p.includes('cell')) return 'cell'
  if (p.includes('solar')) return 'solar'
  if (p.includes('photosynth')) return 'photosynthesis'
  if (p.includes('states') || p.includes('matter')) return 'states'
  if (p.includes('force')) return 'force'
  if (p.includes('gravity')) return 'gravity'
  if (p.includes('energy') || p.includes('coaster')) return 'energy'
  return 'generic'
}

export function Diagram({ prompt, alt, height = 200, labels = true, className }: { prompt?: string | null; alt?: string | null; height?: number; labels?: boolean; className?: string }) {
  const kind = diagramKind(prompt)
  return (
    <figure
      role="img"
      aria-label={alt || prompt || 'Diagram'}
      className={cn('grid place-items-center overflow-hidden rounded-card bg-linear-to-b from-[#F2FBFF] to-[#EFF1FB] p-4 text-[#1F2433] dark:from-[#182331] dark:to-[#1a1c30] dark:text-[#F2F4F8]', className)}
      style={{ height }}
    >
      {kind === 'atom' && <AtomDiagram labels={labels} />}
      {kind === 'cell' && <CellDiagram labels={labels} />}
      {kind === 'solar' && <SolarDiagram />}
      {kind === 'photosynthesis' && <PhotosynthesisDiagram />}
      {kind === 'states' && <StatesDiagram />}
      {kind === 'force' && (
        <div className="flex items-center gap-4">
          <ArrowLeft className="size-8 text-coral" strokeWidth={3} />
          <span className="grid h-12 w-16 place-items-center rounded-[10px] bg-secondary text-white"><Package className="size-6" /></span>
          <ArrowRight className="size-8 text-primary" strokeWidth={3} />
        </div>
      )}
      {kind === 'gravity' && <Glyph icon={<ArrowDownToLine className="size-12 text-info" strokeWidth={2.5} />} caption="Gravity pulls down" />}
      {kind === 'energy' && <Glyph icon={<Zap className="size-12 text-yellow-deep" fill="currentColor" strokeWidth={0} />} caption="Energy transforms" />}
      {kind === 'generic' && <Glyph icon={<Atom className="size-12 text-secondary" strokeWidth={2} />} caption={alt || prompt || ''} />}
    </figure>
  )
}

function Glyph({ icon, caption }: { icon: React.ReactNode; caption: string }) {
  return (
    <div className="flex max-w-[80%] flex-col items-center gap-2 text-center">
      {icon}
      {caption && <figcaption className="line-clamp-2 text-caption font-bold opacity-80">{caption}</figcaption>}
    </div>
  )
}

function AtomDiagram({ labels }: { labels: boolean }) {
  return (
    <div className="flex h-full items-center gap-5">
      <svg viewBox="-60 -60 120 120" className="h-full max-h-[168px]">
        <g>
          <animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="12s" repeatCount="indefinite" />
          {[0, 60, 120].map((deg, i) => (
            <g key={deg} transform={`rotate(${deg})`}>
              <ellipse rx={55} ry={24} fill="none" stroke="var(--c-info)" strokeOpacity={0.5} strokeWidth={2} />
              <circle cx={55 * Math.cos(2 * i)} cy={24 * Math.sin(2 * i)} r={6} fill="var(--c-info)" />
              <text x={55 * Math.cos(2 * i)} y={24 * Math.sin(2 * i) + 3} textAnchor="middle" fontSize={9} fontWeight={900} fill="#fff">−</text>
            </g>
          ))}
        </g>
        {Array.from({ length: 7 }, (_, i) => {
          const a = (i / 6) * 2 * Math.PI
          const r = i === 6 ? 0 : 8.4
          return (
            <g key={i}>
              <circle cx={r * Math.cos(a)} cy={r * Math.sin(a)} r={7.8} fill={i % 2 === 0 ? 'var(--c-coral)' : 'var(--c-secondary)'} />
              {i % 2 === 0 && <text x={r * Math.cos(a)} y={r * Math.sin(a) + 3} textAnchor="middle" fontSize={8} fontWeight={900} fill="#fff">+</text>}
            </g>
          )
        })}
      </svg>
      {labels && (
        <ul className="flex flex-col gap-2 text-caption font-bold">
          <Legend color="var(--c-coral)" name="Proton" note="+ charge" />
          <Legend color="var(--c-secondary)" name="Neutron" note="no charge" />
          <Legend color="var(--c-info)" name="Electron" note="− charge" />
        </ul>
      )}
    </div>
  )
}

function Legend({ color, name, note }: { color: string; name: string; note: string }) {
  return (
    <li className="flex items-center gap-2">
      <span className="size-3 rounded-full" style={{ background: color }} />
      <span>{name} <span className="font-semibold opacity-70">{note}</span></span>
    </li>
  )
}

function CellDiagram({ labels }: { labels: boolean }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-2">
      <svg viewBox="-110 -70 220 140" className="h-full max-h-[140px]">
        <defs>
          <radialGradient id="cell-fill"><stop offset="0%" stopColor="#D7F6EE" /><stop offset="100%" stopColor="#A9E8D6" /></radialGradient>
        </defs>
        <ellipse rx={104} ry={64} fill="url(#cell-fill)" stroke="var(--c-primary)" strokeOpacity={0.6} strokeWidth={3} />
        <circle r={28} fill="var(--c-secondary)" fillOpacity={0.85} />
        <circle r={11} fill="var(--c-secondary-deep)" />
        {[0, 1, 2, 3].map((i) => (
          <rect key={i} x={-15} y={-7} width={30} height={14} rx={7} fill="var(--c-coral)" transform={`translate(${70 * Math.cos(1.7 * i)} ${40 * Math.sin(1.7 * i)}) rotate(${i * 47})`} />
        ))}
      </svg>
      {labels && <figcaption className="text-caption font-bold opacity-80">Nucleus, membrane and mitochondria</figcaption>}
    </div>
  )
}

function SolarDiagram() {
  const planets = ['var(--c-coral)', 'var(--c-yellow)', 'var(--c-info)', '#FF6B4A']
  return (
    <svg viewBox="-80 -80 160 160" className="h-full max-h-[176px]">
      <defs>
        <radialGradient id="sun-fill"><stop offset="0%" stopColor="#FFE08A" /><stop offset="100%" stopColor="#FFC93C" /></radialGradient>
      </defs>
      {[0.3, 0.45, 0.6, 0.75].map((f, i) => (
        <g key={f}>
          <circle r={f * 100} fill="none" stroke="currentColor" strokeOpacity={0.22} strokeWidth={1} />
          <g>
            <animateTransform attributeName="transform" type="rotate" from={`${i * 80}`} to={`${i * 80 + 360}`} dur={`${6 + 3 * i}s`} repeatCount="indefinite" />
            <circle cx={f * 100} r={5.5} fill={planets[i]} />
          </g>
        </g>
      ))}
      <circle r={13} fill="url(#sun-fill)" />
    </svg>
  )
}

function PhotosynthesisDiagram() {
  return (
    <div className="flex flex-wrap items-center justify-center gap-3 text-caption font-extrabold">
      <span className="flex flex-col items-center gap-1"><Sun className="size-9 text-yellow-deep" fill="currentColor" strokeWidth={1.5} />Sunlight</span>
      <span className="flex flex-col items-center gap-1"><ArrowRight className="size-5 opacity-60" strokeWidth={3} />CO₂ + H₂O</span>
      <span className="flex flex-col items-center gap-1"><Leaf className="size-10 text-primary" fill="currentColor" strokeWidth={1.5} />Plant</span>
      <span className="flex flex-col items-center gap-1 text-primary-text"><ArrowRight className="size-5" strokeWidth={3} />O₂ + sugar</span>
    </div>
  )
}

function StatesDiagram() {
  // Fixed offsets (not random) so the picture is stable between renders.
  const jitter = [[-3, 2], [4, -3], [-2, -4], [3, 4], [-4, 1], [2, -2], [-1, 3], [4, 2], [-3, -3]]
  const box = (label: string, grid: number, spread: number) => (
    <div className="flex flex-col items-center gap-1.5">
      <svg viewBox="0 0 78 78" className="size-[78px]">
        <rect x={1} y={1} width={76} height={76} rx={12} fill="none" stroke="currentColor" strokeOpacity={0.3} strokeWidth={2} />
        {Array.from({ length: grid * grid }, (_, i) => {
          const col = i % grid
          const row = Math.floor(i / grid)
          const step = 78 / (grid + 1)
          const [jx, jy] = jitter[i % jitter.length]
          return <circle key={i} cx={step * (col + 1) + (jx / 4) * spread} cy={step * (row + 1) + (jy / 4) * spread} r={4.5} fill="var(--c-info)" />
        })}
      </svg>
      <span className="text-caption font-extrabold">{label}</span>
    </div>
  )
  return <div className="flex items-end gap-4">{box('Solid', 3, 0)}{box('Liquid', 3, 4)}{box('Gas', 2, 10)}</div>
}
