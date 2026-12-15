// Interactive simulations inside lessons. Formulas and ranges follow the iOS
// Features/Lesson/BlockView.swift and InclineLab.swift.

import { cn } from '@/lib/cn'
import * as Slider from '@radix-ui/react-slider'
import { Atom, MousePointerClick, Package, Triangle } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

function num(v: unknown, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback
}

function SimSlider({
  label, value, onChange, min, max, step = 1, unit, color = 'var(--c-primary)', decimals,
}: { label: string; value: number; onChange: (v: number) => void; min: number; max: number; step?: number; unit?: string; color?: string; decimals?: number }) {
  const shown = decimals !== undefined ? value.toFixed(decimals) : unit ? `${value.toFixed(0)} ${unit}` : value.toFixed(1)
  return (
    <label className="flex flex-col gap-1.5">
      <span className="flex justify-between text-caption font-extrabold">
        <span>{label}</span>
        <span className="tabular" style={{ color }}>{decimals !== undefined && unit ? `${shown} ${unit}` : shown}</span>
      </span>
      <Slider.Root
        value={[value]}
        min={min}
        max={max}
        step={step}
        onValueChange={([v]) => onChange(v)}
        className="relative flex h-7 touch-none items-center select-none"
      >
        <Slider.Track className="relative h-2 grow rounded-full bg-stroke">
          <Slider.Range className="absolute h-full rounded-full" style={{ background: color }} />
        </Slider.Track>
        <Slider.Thumb aria-label={label} className="block size-6 rounded-full border-[3px] bg-surface shadow-soft" style={{ borderColor: color }} />
      </Slider.Root>
    </label>
  )
}

export function SimBlock({ simType, params }: { simType?: string; params?: Record<string, unknown> }) {
  const type = (simType ?? 'generic').toLowerCase()
  const p = params ?? {}
  return (
    <div className="rounded-card bg-surface p-4 shadow-soft">
      <p className="mb-3 flex items-center gap-2 text-h3 text-secondary">
        <MousePointerClick className="size-5" strokeWidth={2.6} /> Try it
      </p>
      {type === 'forceslider' ? (
        <ForceSim mass={num(p.mass, 2)} force={num(p.force, 10)} mu={num(p.mu, 0.3)} />
      ) : type === 'pendulum' ? (
        <PendulumSim length={num(p.length, 1)} />
      ) : type === 'phmixer' ? (
        <PhSim ph={num(p.ph, 7)} />
      ) : ['incline', 'inclinedplane', 'ramplab', 'hingelab'].includes(type) ? (
        <InclineLab mu={num(p.mu, 0.3)} />
      ) : (
        <div className="flex items-center gap-3 text-ink-2">
          <Atom className="size-8 text-secondary" /> Interactive: {simType ?? 'simulation'}
        </div>
      )}
    </div>
  )
}

function ForceSim({ mass: m0, force: f0, mu }: { mass: number; force: number; mu: number }) {
  const [force, setForce] = useState(Math.min(50, Math.max(0, f0)))
  const [mass, setMass] = useState(Math.min(20, Math.max(1, m0)))
  const [ramp, setRamp] = useState(false)
  const a = force / mass
  return (
    <div className="flex flex-col gap-4">
      <div className="relative h-14" aria-hidden>
        <div className="absolute inset-x-0 bottom-0 h-1.5 rounded-full bg-stroke" />
        <div
          className="absolute bottom-1.5 grid size-11 place-items-center rounded-[10px] bg-secondary text-white transition-[left] duration-500 ease-[cubic-bezier(.34,1.56,.64,1)]"
          style={{ left: `calc(${Math.min(1, a / 10)} * (100% - 44px))` }}
        >
          <Package className="size-5" />
        </div>
      </div>
      <SimSlider label="Force" value={force} onChange={setForce} min={0} max={50} unit="N" />
      <SimSlider label="Mass" value={mass} onChange={setMass} min={1} max={20} unit="kg" color="var(--c-coral)" />
      <p aria-live="polite">Acceleration = F ÷ m = <strong className="font-black">{a.toFixed(1)} m/s²</strong></p>
      <button onClick={() => setRamp((r) => !r)} className="flex items-center gap-2 self-start text-caption font-extrabold text-secondary">
        <Triangle className="size-4" fill="currentColor" strokeWidth={0} /> {ramp ? 'Hide the ramp' : 'Now put it on a ramp'}
      </button>
      {ramp && <InclineLab mu={mu} />}
    </div>
  )
}

function PendulumSim({ length: l0 }: { length: number }) {
  const [length, setLength] = useState(Math.min(3, Math.max(0.2, l0)))
  const period = 2 * Math.PI * Math.sqrt(length / 9.81)
  const rope = 40 + (length / 3) * 60
  return (
    <div className="flex flex-col gap-4">
      <svg viewBox="-100 0 200 140" className="h-[140px] w-full" aria-hidden>
        <circle cx={0} cy={12} r={4} fill="var(--c-ink-3)" />
        <g style={{ transformOrigin: '0px 12px', animation: `pendulum ${period}s ease-in-out infinite` }}>
          <line x1={0} y1={12} x2={0} y2={12 + rope} stroke="var(--c-ink-3)" strokeWidth={2} />
          <circle cx={0} cy={12 + rope} r={14} fill="var(--c-secondary)" />
        </g>
        <style>{'@keyframes pendulum { 0%,100% { transform: rotate(-30deg) } 50% { transform: rotate(30deg) } }'}</style>
      </svg>
      <SimSlider label="Length" value={length} onChange={setLength} min={0.2} max={3} step={0.1} unit="m" decimals={1} color="var(--c-secondary)" />
      <p aria-live="polite">Period T ≈ <strong className="font-black">{period.toFixed(2)} s</strong></p>
    </div>
  )
}

function PhSim({ ph: p0 }: { ph: number }) {
  const [ph, setPh] = useState(Math.min(14, Math.max(0, p0)))
  const color = ph < 4 ? '#FF4A4A' : ph < 7 ? '#FFA040' : ph === 7 ? '#4CAF50' : '#4A90E2'
  const label = ph < 4 ? 'Strongly acidic' : ph < 6 ? 'Acidic' : ph < 8 ? 'Neutral' : ph < 11 ? 'Basic' : 'Strongly basic'
  return (
    <div className="flex flex-col gap-4">
      <div className="relative h-6 rounded-full" style={{ background: 'linear-gradient(90deg,#FF4A4A,#FFA040,#4CAF50,#4A90E2)' }} aria-hidden>
        <span className="absolute top-1/2 size-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white shadow-soft" style={{ left: `${(ph / 14) * 100}%`, background: color }} />
      </div>
      <SimSlider label="pH" value={ph} onChange={setPh} min={0} max={14} step={0.5} color={color} decimals={1} />
      <p aria-live="polite" className="font-black" style={{ color }}>pH {ph.toFixed(1)}, {label}</p>
    </div>
  )
}

export function InclineLab({ mu: mu0 }: { mu: number }) {
  const [angle, setAngle] = useState(20)
  const [mu, setMu] = useState(Math.min(1, Math.max(0, mu0)))
  const rad = (angle * Math.PI) / 180
  const sliding = Math.tan(rad) > mu
  const a = sliding ? 9.81 * (Math.sin(rad) - mu * Math.cos(rad)) : 0
  const crit = Math.round((Math.atan(mu) * 180) / Math.PI)

  const W = 320
  const H = 190
  const base = { x: 16, y: H - 12 }
  const L = Math.max(60, Math.min(W - 40, angle > 0 ? (H - 30) / Math.max(0.01, Math.sin(rad)) : W - 40))
  const top = { x: base.x + L * Math.cos(rad), y: base.y - L * Math.sin(rad) }

  // The block slides down from the top at the computed acceleration, then repeats.
  const [dist, setDist] = useState(0)
  const start = useRef(performance.now())
  useEffect(() => {
    start.current = performance.now()
    setDist(0)
    if (!sliding || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let frame = 0
    const tick = (now: number) => {
      const t = (now - start.current) / 1000
      setDist((0.5 * a * t * t * 22) % Math.max(1, L - 30))
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [a, sliding, L])

  const along = L - 30 - dist
  const block = { x: base.x + along * Math.cos(rad), y: base.y - along * Math.sin(rad) }

  return (
    <div className="flex flex-col gap-4">
      <p className="flex items-center gap-2 text-caption font-extrabold text-ink-2">
        <Triangle className="size-4" fill="currentColor" strokeWidth={0} /> Move the slider to tilt the ramp
      </p>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" aria-hidden>
        <polygon
          points={`${base.x},${base.y} ${top.x},${top.y} ${top.x},${base.y}`}
          fill="color-mix(in srgb, var(--c-secondary) 18%, transparent)"
          stroke="color-mix(in srgb, var(--c-secondary) 60%, transparent)"
          strokeWidth={2}
          strokeLinejoin="round"
        />
        <g transform={`translate(${block.x} ${block.y}) rotate(${-angle})`}>
          <rect x={0} y={-24} width={28} height={24} rx={5} fill="var(--c-coral)" />
        </g>
        <text x={base.x + 34} y={base.y - 6} fontSize={12} fontWeight={800} fill="var(--c-ink-2)">{angle}°</text>
      </svg>
      <SimSlider label="Ramp angle" value={angle} onChange={setAngle} min={0} max={90} unit="°" />
      <SimSlider label="Friction μ" value={mu} onChange={setMu} min={0} max={1} step={0.01} decimals={2} color="var(--c-coral)" />
      <p>
        θ = <strong className="font-black">{angle}°</strong>, a = g(sin θ − μ cos θ) = <strong className="font-black">{a.toFixed(2)} m/s²</strong>
      </p>
      <p aria-live="polite" className={cn('text-caption font-bold', sliding ? 'text-primary-text' : 'text-ink-2')}>
        {sliding
          ? `It slides! Past ${crit}°, gravity along the slope beats friction.`
          : `It stays put. Friction wins until θ passes arctan μ ≈ ${crit}°.`}
      </p>
    </div>
  )
}
