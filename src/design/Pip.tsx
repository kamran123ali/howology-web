// Pip, the Howology mascot: a smiling atom. Redrawn as SVG from the iOS
// Components/MascotView.swift geometry (core 0.66 of the frame, three orbit
// rings at 0, 60 and 120 degrees, each carrying one bead).

import { usePrefersReducedMotion } from '@/lib/useMediaQuery'
import { activeLook, useGame } from '@/game/store'
import { useId } from 'react'

export type PipMood = 'idle' | 'wave' | 'think' | 'celebrate' | 'sad' | 'thumbsUp'
type Look = 'standard' | 'galaxy' | 'golden'

const CORE: Record<Look, [string, string, string]> = {
  standard: ['#5FE6CF', '#19C7AB', '#0FB199'],
  galaxy: ['#B7A8FF', '#7A6BFF', '#4B3BD6'],
  golden: ['#FFE58A', '#FFC93C', '#E0A100'],
}
const GLOW: Record<Look, string> = { standard: '#00C7A7', galaxy: '#7A6BFF', golden: '#FFC93C' }
const RINGS = [
  { color: '#6B5CFF', rotate: 0, t: 0 },
  { color: '#FF6B4A', rotate: 60, t: 0.5 },
  { color: '#FFC93C', rotate: 120, t: 0.25 },
]
const FACE = '#16202A'

export function Pip({ size = 96, mood = 'idle', look, className }: { size?: number; mood?: PipMood; look?: Look; className?: string }) {
  const uid = useId().replace(/:/g, '')
  const reduced = usePrefersReducedMotion()
  const storeLook = useGame(activeLook)
  const l = look ?? storeLook

  // Drawn in a 100 x 105 box; everything below is in those units.
  const S = 100
  const cx = 50
  const cy = 52.5
  const F = 0.66 * S
  const rx = (1.02 * S) / 2
  const ry = (0.46 * S) / 2
  const spin = mood === 'celebrate' ? 2.2 : mood === 'think' || mood === 'sad' ? 9 : 6
  const eyeDx = 0.14 * F
  const eyeY = cy - 0.04 * F
  const mouthY = cy + 0.16 * F

  return (
    <svg
      viewBox="0 0 100 105"
      width={size}
      height={size * 1.05}
      className={className}
      role="img"
      aria-label="Pip, the Howology mascot"
      style={{ overflow: 'visible' }}
    >
      <defs>
        <radialGradient id={`${uid}-core`} cx="35%" cy="30%" r="80%">
          <stop offset="0%" stopColor={CORE[l][0]} />
          <stop offset="55%" stopColor={CORE[l][1]} />
          <stop offset="100%" stopColor={CORE[l][2]} />
        </radialGradient>
        <radialGradient id={`${uid}-glow`}>
          <stop offset="0%" stopColor={GLOW[l]} stopOpacity="0.5" />
          <stop offset="100%" stopColor={GLOW[l]} stopOpacity="0" />
        </radialGradient>
      </defs>

      <g>
        {!reduced && (
          <animateTransform attributeName="transform" type="translate" values="0 -2.5; 0 2.5; 0 -2.5" dur="2.8s" repeatCount="indefinite" calcMode="spline" keySplines="0.45 0 0.55 1; 0.45 0 0.55 1" />
        )}
        <circle cx={cx} cy={cy} r={62} fill={`url(#${uid}-glow)`} />

        <g>
          {!reduced && (
            <animateTransform attributeName="transform" type="rotate" from={`0 ${cx} ${cy}`} to={`360 ${cx} ${cy}`} dur={`${spin}s`} repeatCount="indefinite" />
          )}
          {RINGS.map((ring) => (
            <g key={ring.rotate} transform={`rotate(${ring.rotate} ${cx} ${cy})`}>
              <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="none" stroke={ring.color} strokeWidth={3.5} />
              <circle
                cx={cx + rx * Math.cos(2 * Math.PI * ring.t)}
                cy={cy + ry * Math.sin(2 * Math.PI * ring.t)}
                r={5}
                fill={ring.color}
              />
            </g>
          ))}
        </g>

        <circle cx={cx} cy={cy} r={F / 2} fill={`url(#${uid}-core)`} />
        <ellipse cx={cx - 16} cy={cy - 20} rx={9} ry={6} fill="#fff" opacity={0.35} />

        {/* eyes */}
        {[-1, 1].map((side) => {
          const ex = cx + side * eyeDx
          if (mood === 'celebrate') {
            return <path key={side} d={`M ${ex - 5} ${eyeY + 2} Q ${ex} ${eyeY - 6} ${ex + 5} ${eyeY + 2}`} fill="none" stroke={FACE} strokeWidth={3.2} strokeLinecap="round" />
          }
          const px = mood === 'think' ? 1.3 : 0
          const py = mood === 'think' ? -1.3 : mood === 'sad' ? 1.3 : 0
          return (
            <g key={side}>
              <ellipse cx={ex} cy={eyeY} rx={0.085 * F} ry={0.09 * F} fill="#fff" />
              <circle cx={ex + px} cy={eyeY + py} r={mood === 'sad' ? 0.045 * F : 0.05 * F} fill={FACE} />
              <circle cx={ex + px - 1.3} cy={eyeY + py - 1.3} r={1.15} fill="#fff" />
            </g>
          )
        })}

        {/* mouth */}
        {(mood === 'celebrate' || mood === 'wave') && (
          <g>
            <rect x={cx - 6.6} y={mouthY - 4} width={13.2} height={8} rx={4} fill={FACE} />
            <circle cx={cx} cy={mouthY + 2} r={3.1} fill="#FF7C72" />
          </g>
        )}
        {(mood === 'idle' || mood === 'thumbsUp') && (
          <path d={`M ${cx - 7} ${mouthY - 1.5} Q ${cx} ${mouthY + 6.5} ${cx + 7} ${mouthY - 1.5}`} fill="none" stroke={FACE} strokeWidth={3} strokeLinecap="round" />
        )}
        {mood === 'think' && <rect x={cx - 4} y={mouthY - 1.3} width={8} height={2.6} rx={1.3} fill={FACE} />}
        {mood === 'sad' && (
          <path d={`M ${cx - 6.5} ${mouthY + 3} Q ${cx} ${mouthY - 4} ${cx + 6.5} ${mouthY + 3}`} fill="none" stroke={FACE} strokeWidth={3} strokeLinecap="round" />
        )}

        {mood === 'celebrate' &&
          Array.from({ length: 6 }, (_, i) => {
            const a = (i / 6) * 2 * Math.PI
            const color = ['#FFC93C', '#FF6B4A', '#6B5CFF'][i % 3]
            return <Sparkle key={i} x={cx + 60 * Math.cos(a)} y={cy + 50 * Math.sin(a)} color={color} />
          })}
        {mood === 'wave' && (
          <g transform={`translate(${cx + 34} ${cy - 18})`}>
            {!reduced && <animateTransform attributeName="transform" type="rotate" values="-6;14;-6" dur="1.1s" repeatCount="indefinite" additive="sum" />}
            <Hand />
          </g>
        )}
        {mood === 'thumbsUp' && (
          <g transform={`translate(${cx + 32} ${cy + 10})`}>
            <path d="M -5 2 h 4 v 9 h -4 z M 0 2 l 4 -8 c 3 0 3.5 2 3 4 l -1 3 h 5 c 2 0 3 1.500 2.500 3.500 l -1.500 5 c -0.500 1.500 -1.500 2 -3 2 h -9 z" fill="var(--c-primary)" />
          </g>
        )}
      </g>
    </svg>
  )
}

function Sparkle({ x, y, color }: { x: number; y: number; color: string }) {
  return <path transform={`translate(${x} ${y})`} d="M0 -5 L1.500 -1.500 L5 0 L1.500 1.500 L0 5 L-1.500 1.500 L-5 0 L-1.500 -1.500 Z" fill={color} />
}

function Hand() {
  return (
    <g fill="var(--c-primary)">
      <rect x={-5} y={-2} width={10} height={11} rx={4.5} />
      <rect x={-5} y={-9} width={2.4} height={9} rx={1.2} />
      <rect x={-2.2} y={-11} width={2.4} height={11} rx={1.2} />
      <rect x={0.6} y={-10.5} width={2.4} height={10.5} rx={1.2} />
      <rect x={3.2} y={-8} width={2.2} height={8} rx={1.1} />
    </g>
  )
}
