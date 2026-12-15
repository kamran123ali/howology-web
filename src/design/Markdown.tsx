// Lesson text uses inline markdown only: bold, italic, code and line breaks.

import { Fragment, type ReactNode } from 'react'

const TOKEN = /(\*\*[^*]+\*\*|__[^_]+__|\*[^*\n]+\*|_[^_\n]+_|`[^`]+`)/g

function inline(text: string, keyPrefix: string): ReactNode[] {
  return text.split(TOKEN).map((part, i) => {
    const key = `${keyPrefix}-${i}`
    if (/^(\*\*|__)/.test(part) && part.length > 4) return <strong key={key} className="font-extrabold">{part.slice(2, -2)}</strong>
    if (/^`/.test(part) && part.length > 2) {
      return <code key={key} className="rounded-md bg-surface-alt px-1.5 py-0.5 text-[0.92em] font-bold">{part.slice(1, -1)}</code>
    }
    if (/^[*_]/.test(part) && part.length > 2) return <em key={key}>{part.slice(1, -1)}</em>
    return <Fragment key={key}>{part}</Fragment>
  })
}

export function Markdown({ text, className }: { text?: string | null; className?: string }) {
  const paragraphs = (text ?? '').trim().split(/\n{2,}/)
  return (
    <div className={className}>
      {paragraphs.map((p, i) => (
        <p key={i} className={i ? 'mt-3' : undefined}>
          {p.split('\n').map((line, j) => (
            <Fragment key={j}>
              {j > 0 && <br />}
              {inline(line, `${i}-${j}`)}
            </Fragment>
          ))}
        </p>
      ))}
    </div>
  )
}
