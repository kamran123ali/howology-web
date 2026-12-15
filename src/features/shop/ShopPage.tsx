import { useUI } from '@/app/ui'
import { errorMessage } from '@/api/errors'
import { useInventory, useShop } from '@/api/queries'
import type { ShopItemDTO } from '@/api/types'
import { CountUp, SectionTitle } from '@/design/bits'
import { Button } from '@/design/Button'
import { Skeleton } from '@/design/Card'
import { Sheet } from '@/design/Sheet'
import { GEM_BOOST_MINUTES } from '@/game/constants'
import { useGame } from '@/game/store'
import { purchaseItem } from '@/game/sync'
import { cn } from '@/lib/cn'
import { BatteryCharging, CircleCheck, Crown, Gem, MoonStar, Snowflake, Sparkles, Timer, Zap, type LucideIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'

const ART: Record<string, { icon: LucideIcon; color: string; detail: string }> = {
  'refill-energy': { icon: BatteryCharging, color: '#00C7A7', detail: 'Charge your battery back to 30' },
  'energy-boost': { icon: Zap, color: '#E0A91B', detail: `${GEM_BOOST_MINUTES} minutes of unlimited energy` },
  'streak-freeze': { icon: Snowflake, color: '#4DB6FF', detail: 'Protect your streak for a day off' },
  'xp-boost': { icon: Timer, color: '#E0A91B', detail: 'Double XP until you finish your next lesson' },
  'cosmetic-galaxy': { icon: MoonStar, color: '#6B5CFF', detail: 'A cosmic look for Pip' },
  'cosmetic-gold': { icon: Crown, color: '#E0A91B', detail: 'Bling for your mascot' },
}

export function ShopPage() {
  const { data: items, isLoading } = useShop()
  const { data: inventory } = useInventory()
  const gems = useGame((s) => s.gems)
  const isPremium = useGame((s) => s.isPremium)
  const owned = useGame((s) => s.purchasedItems)
  const enabled = useGame((s) => s.enabledCosmetics)
  const openPaywall = useUI((u) => u.openPaywall)
  const [buying, setBuying] = useState<string | null>(null)
  const [offer, setOffer] = useState<ShopItemDTO | null>(null)

  // The server's inventory is the record of what has been bought.
  useEffect(() => {
    if (!inventory) return
    const g = useGame.getState()
    useGame.setState({
      purchasedItems: [...new Set([...g.purchasedItems, ...(inventory.cosmetics ?? [])])],
      streakFreezes: inventory.streakFreezes ?? g.streakFreezes,
      xpBoostActive: inventory.xpBoostActive ?? g.xpBoostActive,
    })
  }, [inventory])

  async function buy(item: ShopItemDTO) {
    if (gems < item.priceGems) {
      toast.error('Not enough gems. Keep learning to earn more!')
      return
    }
    setBuying(item.id)
    try {
      const ok = await purchaseItem(item)
      if (!ok) {
        toast.error('Not enough gems. Keep learning to earn more!')
        return
      }
      toast.success(`Purchased ${item.name}!`)
      if (item.kind === 'cosmetic') setOffer(item)
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setBuying(null)
    }
  }

  const powerUps = (items ?? []).filter((i) => i.kind !== 'cosmetic')
  const cosmetics = (items ?? []).filter((i) => i.kind === 'cosmetic')

  const row = (item: ShopItemDTO) => {
    const art = ART[item.id] ?? { icon: Sparkles, color: '#6B5CFF', detail: '' }
    const isOwned = item.kind === 'cosmetic' && owned.includes(item.id)
    const on = enabled.includes(item.id)
    return (
      <li key={item.id} className="flex items-center gap-3.5 rounded-card bg-surface p-3.5 shadow-soft">
        <span className="grid size-14 shrink-0 place-items-center rounded-[16px]" style={{ background: `color-mix(in srgb, ${art.color} 16%, transparent)`, color: art.color }}>
          <art.icon className="size-7" strokeWidth={2.2} />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-h3">{item.name}</h3>
          <p className="text-caption text-ink-2">{art.detail}</p>
        </div>
        {isOwned ? (
          <button
            onClick={() => useGame.getState().setCosmeticEnabled(item.id, !on)}
            aria-pressed={on}
            className={cn('flex h-10 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-caption font-black', on ? 'bg-primary-tint text-primary-text' : 'bg-surface-alt text-ink')}
          >
            {on ? <><CircleCheck className="size-4" /> On</> : <><Sparkles className="size-4" /> Turn on</>}
          </button>
        ) : (
          <button
            onClick={() => buy(item)}
            disabled={buying !== null}
            aria-label={`Buy ${item.name} for ${item.priceGems} gems`}
            className={cn(
              'tabular flex h-10 shrink-0 items-center gap-1.5 rounded-full border-2 px-3.5 text-caption font-black transition-transform active:scale-95 disabled:opacity-60',
              gems < item.priceGems && 'opacity-60',
            )}
            style={{ borderColor: `color-mix(in srgb, ${art.color} 55%, transparent)`, background: `color-mix(in srgb, ${art.color} 12%, transparent)` }}
          >
            {buying === item.id ? 'Buying…' : <><Gem className="size-4" strokeWidth={2.6} /> {item.priceGems}</>}
          </button>
        )}
      </li>
    )
  }

  return (
    <div className="mx-auto flex max-w-[720px] flex-col gap-6 pt-2">
      <h1 className="text-h1">Shop</h1>
      <div className="flex items-center gap-4 rounded-card bg-linear-to-br from-[#00D6B4] to-[#00B89A] p-5 text-[#05332c] shadow-card">
        <Gem className="size-10" strokeWidth={2.2} />
        <div className="flex-1">
          <p className="text-[2.125rem] leading-none font-black"><CountUp value={gems} /></p>
          <p className="font-extrabold">gems</p>
        </div>
        <p className="max-w-[14ch] text-right text-caption font-bold">Earn more by completing lessons and quests</p>
      </div>

      {!isPremium && (
        <button onClick={() => openPaywall('shop')} className="flex items-center gap-3.5 rounded-card border-[1.5px] border-yellow/60 bg-yellow-tint p-4 text-left">
          <Crown className="size-7 shrink-0 text-yellow-deep dark:text-yellow" fill="currentColor" strokeWidth={1.4} />
          <span className="flex-1">
            <span className="block font-extrabold">Howology Plus</span>
            <span className="block text-caption text-ink-2">Unlimited energy, unlimited Ask Pip, real photos</span>
          </span>
          <span className="font-black text-primary-text">See plans</span>
        </button>
      )}

      {isLoading ? (
        <div className="flex flex-col gap-3" aria-busy="true">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-20 !rounded-card" />)}</div>
      ) : (
        <>
          <section>
            <SectionTitle icon={Zap} color="var(--c-yellow-deep)">Power-ups</SectionTitle>
            <ul className="flex flex-col gap-3">{powerUps.map(row)}</ul>
          </section>
          {cosmetics.length > 0 && (
            <section>
              <SectionTitle icon={Sparkles} color="var(--c-secondary)">Cosmetics</SectionTitle>
              <ul className="flex flex-col gap-3">{cosmetics.map(row)}</ul>
            </section>
          )}
        </>
      )}

      <Sheet open={!!offer} onOpenChange={(o) => !o && setOffer(null)} title={`Turn on ${offer?.name ?? ''} now?`} description="You can switch it on or off any time in Settings, under Cosmetics." size="sm">
        <div className="mt-5 flex flex-col gap-2.5">
          <Button size="lg" full onClick={() => { if (offer) useGame.getState().setCosmeticEnabled(offer.id, true); setOffer(null) }}>Turn on</Button>
          <Button size="lg" full variant="soft" onClick={() => setOffer(null)}>Not now</Button>
        </div>
      </Sheet>
    </div>
  )
}
