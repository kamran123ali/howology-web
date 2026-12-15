import type { RemoteMediaFields } from '@/api/types'
import { API_BASE } from '@/api/client'
import { cn } from '@/lib/cn'
import { ExternalLink } from 'lucide-react'

/** Image addresses may be absolute or relative to the API host. */
export function mediaUrl(url: string | undefined | null): string | undefined {
  if (!url) return undefined
  if (/^(https?:|data:|blob:)/.test(url)) return url
  return `${API_BASE}${url.startsWith('/') ? '' : '/'}${url}`
}

export function Attribution({ media, className }: { media: RemoteMediaFields; className?: string }) {
  const text = [media.attribution, media.license].filter(Boolean).join(', ')
  if (!text && !media.sourceUrl) return null
  return (
    <p className={cn('flex items-center gap-1.5 text-[0.75rem] text-ink-3', className)}>
      <span className="truncate">{text || 'Image source'}</span>
      {media.sourceUrl && (
        <a href={media.sourceUrl} target="_blank" rel="noreferrer noopener" aria-label="Open image source in a new tab" className="shrink-0 text-ink-2 hover:text-ink">
          <ExternalLink className="size-3.5" />
        </a>
      )}
    </p>
  )
}
