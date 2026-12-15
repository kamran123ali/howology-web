import type { QuizResult } from '@/game/state'

/** Draws the score card to a PNG the learner can save or share. */
export async function scoreCardImage(result: QuizResult, streak: number): Promise<Blob | null> {
  const S = 1080
  const canvas = document.createElement('canvas')
  canvas.width = S
  canvas.height = S
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  await document.fonts?.ready
  const font = (weight: number, size: number) => `${weight} ${size}px "Nunito Variable", system-ui, sans-serif`

  const bg = ctx.createLinearGradient(0, 0, S, S)
  bg.addColorStop(0, '#7A6BFF')
  bg.addColorStop(1, '#00B89A')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, S, S)

  ctx.fillStyle = '#fff'
  ctx.beginPath()
  ctx.roundRect(90, 150, S - 180, S - 300, 64)
  ctx.fill()

  ctx.textAlign = 'center'
  ctx.fillStyle = '#5A6072'
  ctx.font = font(800, 40)
  ctx.fillText(result.perfect ? 'Perfect score!' : 'Quiz complete!', S / 2, 260)

  ctx.fillStyle = '#1F2433'
  ctx.font = font(900, 56)
  const title = result.courseTitle.length > 30 ? `${result.courseTitle.slice(0, 29)}…` : result.courseTitle
  ctx.fillText(title, S / 2, 340)

  const pct = result.total ? Math.round((result.correct / result.total) * 100) : 0
  ctx.fillStyle = '#00A58A'
  ctx.font = font(900, 240)
  ctx.fillText(`${pct}%`, S / 2, 600)

  const stats = [`${result.correct}/${result.total} correct`, `+${result.xpEarned} XP`, streak > 0 ? `${streak} day streak` : `+${result.gems} gems`]
  ctx.fillStyle = '#1F2433'
  ctx.font = font(800, 44)
  stats.forEach((s, i) => ctx.fillText(s, S / 2 + (i - 1) * 290, 730))

  ctx.fillStyle = '#9AA1B2'
  ctx.font = font(800, 36)
  ctx.fillText('Howology. Learn how anything works.', S / 2, 860)

  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'))
}

export async function shareScore(result: QuizResult, streak: number): Promise<'shared' | 'downloaded' | 'failed'> {
  const blob = await scoreCardImage(result, streak)
  if (!blob) return 'failed'
  const file = new File([blob], 'howology-score.png', { type: 'image/png' })
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'My Howology score' })
      return 'shared'
    } catch (err) {
      if ((err as Error).name === 'AbortError') return 'shared'
    }
  }
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'howology-score.png'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
  return 'downloaded'
}
