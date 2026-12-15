// Renders one lesson block. Mirrors the iOS Features/Lesson/BlockView.swift,
// including what Plus unlocks: real photos and photo galleries.

import { useUI } from '@/app/ui'
import type { Block, GalleryImage } from '@/api/types'
import { Markdown } from '@/design/Markdown'
import { Sheet } from '@/design/Sheet'
import { useGame } from '@/game/store'
import { cn } from '@/lib/cn'
import { Crown, ExternalLink, Globe, Images, KeyRound, Lightbulb, Link2, Lock, Maximize2, Star, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { Diagram } from './Diagram'
import { Attribution, mediaUrl } from './Media'
import { SimBlock } from './Sims'

const CALLOUT = {
  tip: { icon: Lightbulb, color: 'var(--c-primary)', text: 'var(--c-primary-text)', title: 'Tip' },
  warn: { icon: TriangleAlert, color: 'var(--c-coral)', text: 'var(--c-coral-deep)', title: 'Watch out' },
  fact: { icon: Star, color: 'var(--c-info)', text: '#1272b8', title: 'Did you know?' },
  example: { icon: Lightbulb, color: 'var(--c-yellow)', text: '#8a6400', title: 'Example' },
} as const

function Callout({ kind, markdown }: { kind: keyof typeof CALLOUT; markdown?: string }) {
  const c = CALLOUT[kind]
  return (
    <aside
      className="rounded-card border p-4"
      style={{ background: `color-mix(in srgb, ${c.color} 10%, transparent)`, borderColor: `color-mix(in srgb, ${c.color} 28%, transparent)` }}
    >
      <p className="mb-1 flex items-center gap-2 font-black dark:brightness-150" style={{ color: c.text }}>
        <c.icon className="size-[18px]" strokeWidth={2.6} /> {c.title}
      </p>
      <Markdown text={markdown} className="text-[1.0625rem] leading-relaxed" />
    </aside>
  )
}

export function BlockView({ block }: { block: Block }) {
  const isPremium = useGame((s) => s.isPremium)
  const openPaywall = useUI((u) => u.openPaywall)

  switch (block.kind) {
    case 'image': {
      const photo = mediaUrl(block.imageUrl)
      if (!photo) return <Diagram prompt={block.diagramPrompt} alt={block.alt} />
      if (!isPremium) {
        return (
          <button onClick={() => openPaywall('lessonPhoto')} className="relative block w-full text-left" aria-label="See the real photo with Howology Plus">
            <Diagram prompt={block.diagramPrompt} alt={block.alt} />
            <span className="absolute bottom-3 left-3 flex items-center gap-1.5 rounded-full bg-surface/90 px-3 py-1.5 text-caption font-extrabold shadow-soft backdrop-blur">
              <Lock className="size-3.5" strokeWidth={3} /> See the real photo
              <span className="text-primary-text">Upgrade</span>
            </span>
          </button>
        )
      }
      return <Photo src={photo} block={block} />
    }
    case 'keyTerms':
      return (
        <section className="rounded-card bg-secondary-tint p-4">
          <p className="mb-2 flex items-center gap-2 font-black text-secondary"><KeyRound className="size-[18px]" strokeWidth={2.6} /> Key terms</p>
          <dl className="flex flex-col gap-2">
            {(block.terms ?? []).map((t) => (
              <div key={t.term} className="text-[1.0625rem] leading-relaxed">
                <dt className="inline font-black">{t.term}: </dt>
                <dd className="inline">{t.def}</dd>
              </div>
            ))}
          </dl>
        </section>
      )
    case 'example':
      return <Callout kind="example" markdown={block.markdown} />
    case 'callout':
      return <Callout kind={block.tone && block.tone in CALLOUT ? block.tone : 'tip'} markdown={block.markdown} />
    case 'sim':
      return <SimBlock simType={block.simType} params={block.params} />
    case 'gallery': {
      const images = (block.images ?? []).filter((i) => i.imageUrl || i.url)
      if (!images.length) return null
      if (!isPremium) {
        return (
          <button onClick={() => openPaywall('gallery')} className="flex w-full items-center gap-3 rounded-card bg-yellow-tint p-4 text-left">
            <Crown className="size-6 shrink-0 text-yellow-deep dark:text-yellow" fill="currentColor" strokeWidth={1.5} />
            <span className="flex-1 font-extrabold">Unlock rich photo galleries</span>
            <span className="font-black text-primary-text">Upgrade</span>
          </button>
        )
      }
      return <Gallery images={images} />
    }
    case 'source':
      return (
        <section className="rounded-card bg-primary-tint p-4">
          <p className="mb-2 flex items-center gap-2 font-black"><Link2 className="size-[18px]" strokeWidth={2.6} /> Learn more</p>
          <ul className="flex flex-col gap-2">
            {(block.links ?? []).map((l) => (
              <li key={l.url}>
                <a href={l.url} target="_blank" rel="noreferrer noopener" className="flex items-center gap-2 font-bold text-primary-text hover:underline">
                  <Globe className="size-4 shrink-0" /> <span className="min-w-0 flex-1 truncate">{l.title}</span>
                  <ExternalLink className="size-4 shrink-0" aria-label="Opens in a new tab" />
                </a>
              </li>
            ))}
          </ul>
        </section>
      )
    case 'text':
    default:
      return <Markdown text={(block as { markdown?: string }).markdown} className="text-[1.125rem] leading-[1.7]" />
  }
}

function Photo({ src, block }: { src: string; block: Extract<Block, { kind: 'image' }> }) {
  const [open, setOpen] = useState(false)
  const [failed, setFailed] = useState(false)
  if (failed) return <Diagram prompt={block.diagramPrompt} alt={block.alt} />
  return (
    <figure>
      <button onClick={() => setOpen(true)} className="relative block w-full" aria-label={`Enlarge photo: ${block.alt ?? ''}`}>
        <img src={mediaUrl(block.thumbUrl) ?? src} alt={block.alt ?? ''} loading="lazy" onError={() => setFailed(true)} className="h-[220px] w-full rounded-card object-cover" />
        <span className="absolute top-3 right-3 grid size-8 place-items-center rounded-full bg-black/50 text-white"><Maximize2 className="size-4" /></span>
      </button>
      <Attribution media={block} className="mt-1.5" />
      <Sheet open={open} onOpenChange={setOpen} title={block.alt || 'Photo'} size="lg">
        <img src={src} alt={block.alt ?? ''} className="mt-4 max-h-[70dvh] w-full rounded-card object-contain" />
        <Attribution media={block} className="mt-2" />
      </Sheet>
    </figure>
  )
}

function Gallery({ images }: { images: GalleryImage[] }) {
  const [active, setActive] = useState<GalleryImage | null>(null)
  return (
    <section>
      <p className="mb-2 flex items-center gap-2 font-black"><Images className="size-[18px]" strokeWidth={2.6} /> Photos</p>
      <div className="no-scrollbar flex gap-2.5 overflow-x-auto">
        {images.map((img) => {
          const src = mediaUrl(img.thumbUrl ?? img.imageUrl ?? img.url)
          return (
            <button key={src} onClick={() => setActive(img)} className={cn('shrink-0 overflow-hidden rounded-small')} aria-label={`Open photo: ${img.alt ?? ''}`}>
              <img src={src} alt={img.alt ?? ''} loading="lazy" className="h-[100px] w-[140px] object-cover" />
            </button>
          )
        })}
      </div>
      <Sheet open={!!active} onOpenChange={(o) => !o && setActive(null)} title={active?.alt || 'Photo'} size="lg">
        {active && (
          <>
            <img src={mediaUrl(active.imageUrl ?? active.url)} alt={active.alt ?? ''} className="mt-4 max-h-[70dvh] w-full rounded-card object-contain" />
            <Attribution media={active} className="mt-2" />
          </>
        )}
      </Sheet>
    </section>
  )
}
