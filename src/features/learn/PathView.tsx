// The winding learning path. Geometry follows the iOS Components/PathView:
// nodes 118 px apart, swinging left and right on a sine wave, joined by a road.

import { useUI } from '@/app/ui'
import { ApiError, errorMessage } from '@/api/errors'
import { sfIcon } from '@/design/icons'
import { Pip } from '@/design/Pip'
import { domainColor } from '@/game/interests'
import { nodeStatuses, usePath, type NodeStatus, type PathNode } from '@/game/path'
import { useGame } from '@/game/store'
import { cn } from '@/lib/cn'
import * as Tooltip from '@radix-ui/react-tooltip'
import { Check, Cloud, FlaskConical, Globe, Lock, MoonStar, RotateCw, Sparkles, Star, Atom } from 'lucide-react'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'

const ROW = 118
const NODE = 74

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [width, setWidth] = useState(0)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width))
    ro.observe(el)
    setWidth(el.getBoundingClientRect().width)
    return () => ro.disconnect()
  }, [])
  return [ref, width] as const
}

const PROPS = [
  { Icon: Cloud, x: 0.1, y: 60, size: 30, color: 'var(--c-ink-3)', opacity: 0.25, fill: true },
  { Icon: Star, x: 0.8, y: 80, size: 18, color: 'var(--c-yellow)', opacity: 0.6, fill: true },
  { Icon: Globe, x: 0.8, y: 320, size: 60, color: 'var(--c-secondary)', opacity: 0.18 },
  { Icon: Cloud, x: 0.15, y: 380, size: 26, color: 'var(--c-ink-3)', opacity: 0.2, fill: true },
  { Icon: FlaskConical, x: 0.1, y: 560, size: 44, color: 'var(--c-primary)', opacity: 0.2 },
  { Icon: Atom, x: 0.85, y: 600, size: 22, color: 'var(--c-info)', opacity: 0.45 },
  { Icon: MoonStar, x: 0.15, y: 760, size: 34, color: 'var(--c-secondary)', opacity: 0.22 },
]

export function PathView() {
  const nodes = usePath((s) => s.nodes)
  // Re-derive statuses when progress changes.
  const completedLessons = useGame((s) => s.completedLessons)
  const courseProgress = useGame((s) => s.courseProgress)
  const statuses = useMemo(() => nodeStatuses(nodes), [nodes, completedLessons, courseProgress]) // eslint-disable-line react-hooks/exhaustive-deps
  const [ref, W] = useWidth<HTMLDivElement>()
  const [opening, setOpening] = useState<string | null>(null)
  const firstCurrent = statuses.indexOf('current')
  const navigate = useNavigate()
  const openPaywall = useUI((u) => u.openPaywall)
  const currentRef = useRef<HTMLButtonElement>(null)
  const scrolled = useRef(false)

  const A = Math.max(40, Math.min(120, 0.17 * W))
  const point = (i: number) => ({ x: W / 2 + A * Math.sin(0.9 * i), y: ROW * i + ROW / 2 })
  const height = ROW * nodes.length + 40
  const labelWidth = Math.max(96, Math.min(160, 0.31 * W))

  // Bring the learner's place on the path into view once it has been laid out.
  useEffect(() => {
    if (scrolled.current || !W || !currentRef.current) return
    scrolled.current = true
    if (firstCurrent > 2) currentRef.current.scrollIntoView({ block: 'center', behavior: 'instant' as ScrollBehavior })
  }, [W, statuses])

  async function open(node: PathNode, status: NodeStatus) {
    if (status === 'locked' || opening) return
    if (node.courseId) {
      navigate(`/course/${encodeURIComponent(node.courseId)}`)
      return
    }
    setOpening(node.id)
    try {
      const course = await usePath.getState().open(node.id)
      if (course) navigate(`/course/${encodeURIComponent(course.id)}`)
      else toast.message('Still writing this course. Try again in a moment.')
    } catch (err) {
      if (err instanceof ApiError && err.isLearnerLimit) openPaywall('aiQuota')
      else toast.error(errorMessage(err))
    } finally {
      setOpening(null)
    }
  }

  return (
    <Tooltip.Provider delayDuration={350}>
      <div ref={ref} className="relative mx-auto w-full max-w-[560px]" style={{ height }}>
        {W > 0 && (
          <>
            <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
              {PROPS.map((p, i) => (
                <p.Icon
                  key={i}
                  className="absolute"
                  style={{ left: p.x * W - p.size / 2, top: p.y, width: p.size, height: p.size, color: p.color, opacity: p.opacity }}
                  fill={p.fill ? 'currentColor' : 'none'}
                  strokeWidth={p.fill ? 0 : 2}
                />
              ))}
            </div>
            <svg aria-hidden className="pointer-events-none absolute inset-0" width={W} height={height}>
              {nodes.slice(0, -1).map((n, i) => {
                const a = point(i)
                const b = point(i + 1)
                const lit = statuses[i] === 'done' && statuses[i + 1] !== 'locked'
                return (
                  <path
                    key={n.id}
                    d={`M ${a.x} ${a.y} Q ${a.x} ${(a.y + b.y) / 2} ${b.x} ${b.y}`}
                    fill="none"
                    stroke={lit ? 'var(--c-primary)' : 'var(--c-ink-3)'}
                    strokeOpacity={lit ? 0.55 : 0.24}
                    strokeWidth={16}
                    strokeLinecap="round"
                  />
                )
              })}
            </svg>
            {nodes.map((node, i) => {
              const p = point(i)
              const status = statuses[i]
              const upNext = i === firstCurrent
              return (
                <div
                  key={node.id}
                  className="absolute flex flex-col items-center"
                  style={{ left: p.x, top: p.y - NODE / 2, transform: 'translateX(-50%)', width: labelWidth }}
                >
                  <NodeButton
                    ref={upNext ? currentRef : undefined}
                    upNext={upNext}
                    node={node}
                    status={status}
                    busy={opening === node.id || node.state === 'building'}
                    onOpen={() => open(node, status)}
                    pipSide={p.x >= W / 2 ? 'left' : 'right'}
                  />
                  <span
                    className={cn(
                      'mt-1 line-clamp-2 w-full text-center text-[0.75rem] leading-[1.2] font-extrabold',
                      status === 'locked' ? 'text-ink-3' : 'text-ink',
                    )}
                  >
                    {node.title}
                  </span>
                </div>
              )
            })}
          </>
        )}
      </div>
    </Tooltip.Provider>
  )
}

function NodeButton({
  node, status, busy, onOpen, ref, pipSide, upNext,
}: { node: PathNode; status: NodeStatus; busy: boolean; onOpen: () => void; ref?: React.Ref<HTMLButtonElement>; pipSide: 'left' | 'right'; upNext: boolean }) {
  const Icon = sfIcon(node.iconName)
  const color = domainColor(node.domain)
  const locked = status === 'locked'
  const label = `${node.title}. ${node.domain}. ${
    locked ? 'Locked: finish the earlier steps first' : status === 'done' ? 'Completed' : busy ? 'Being written' : upNext ? 'Up next' : 'Open'
  }`

  const face =
    status === 'done'
      ? { background: `linear-gradient(160deg, color-mix(in srgb, ${color} 88%, white), ${color})`, color: '#fff' }
      : status === 'current'
        ? { background: 'var(--c-surface)', color, boxShadow: `inset 0 0 0 3.5px ${color}, var(--sh-card)` }
        : { background: 'linear-gradient(180deg, color-mix(in srgb, var(--c-ink-3) 38%, var(--c-surface)), color-mix(in srgb, var(--c-ink-3) 55%, var(--c-surface)))', color: 'rgb(255 255 255 / 0.9)' }

  const button = (
    <button
      ref={ref}
      onClick={onOpen}
      disabled={locked}
      aria-label={label}
      className={cn(
        'relative grid place-items-center rounded-full transition-transform duration-200',
        !locked && 'hover:scale-[1.06] active:scale-95',
        status === 'done' && 'shadow-card',
      )}
      style={{ width: NODE, height: NODE, ...face }}
    >
      {upNext && (
        <>
          <span aria-hidden className="absolute inset-0 rounded-full animate-pulse-ring" style={{ boxShadow: `0 0 0 6px color-mix(in srgb, ${color} 40%, transparent)` }} />
          <span aria-hidden className={cn('pointer-events-none absolute top-1/2 -mt-8 animate-float', pipSide === 'left' ? 'right-full mr-4' : 'left-full ml-4')}>
            <Pip size={56} mood="wave" />
          </span>
        </>
      )}
      <Icon style={{ width: NODE * 0.4, height: NODE * 0.4 }} strokeWidth={2.4} />

      {status === 'done' && (
        <Badge className="-right-1 -bottom-1 bg-surface" style={{ color }}><Check className="size-4" strokeWidth={4} /></Badge>
      )}
      {locked && (
        <Badge className="-right-1 -bottom-1 bg-surface text-ink-3"><Lock className="size-3.5" strokeWidth={3} /></Badge>
      )}
      {!locked && status !== 'done' && busy && (
        <Badge className="-top-1 -right-1 text-white" style={{ background: color }}>
          <span className="size-3.5 animate-spin rounded-full border-2 border-white border-r-transparent" />
        </Badge>
      )}
      {!locked && !busy && node.state === 'failed' && (
        <Badge className="-top-1 -right-1 bg-coral text-white"><RotateCw className="size-3.5" strokeWidth={3} /></Badge>
      )}
      {!locked && !busy && node.state === 'planned' && !node.courseId && (
        <Badge className="-top-1 -right-1 bg-surface" style={{ color }}><Sparkles className="size-3.5" strokeWidth={2.8} /></Badge>
      )}
    </button>
  )

  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>{button}</Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content
          side="right"
          sideOffset={14}
          className="z-50 hidden max-w-[260px] rounded-[16px] bg-surface p-3.5 shadow-pop md:block"
        >
          <p className="text-caption font-black" style={{ color }}>{node.domain}</p>
          <p className="font-extrabold leading-snug">{node.title}</p>
          {node.summary && <p className="mt-1 line-clamp-3 text-caption text-ink-2">{node.summary}</p>}
          <p className="mt-1.5 text-caption font-bold text-ink-3">
            {locked
              ? 'Finish the earlier steps to unlock this one.'
              : node.courseId
                ? `${node.estMinutes ?? 5} min`
                : 'Built when you get here'}
          </p>
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  )
}

function Badge({ className, style, children }: { className?: string; style?: React.CSSProperties; children: React.ReactNode }) {
  return (
    <span aria-hidden className={cn('absolute grid size-[26px] place-items-center rounded-full shadow-soft', className)} style={style}>
      {children}
    </span>
  )
}
