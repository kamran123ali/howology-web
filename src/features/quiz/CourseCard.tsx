import type { Course } from '@/api/types'
import { IconTile } from '@/design/bits'
import { sfIcon } from '@/design/icons'
import { ProgressBar } from '@/design/Progress'
import { levelTitle } from '@/game/constants'
import { domainColor } from '@/game/interests'
import { useGame } from '@/game/store'
import { Users, Zap } from 'lucide-react'
import { Link } from 'react-router'

export function CourseCard({ course, to }: { course: Course; to?: string }) {
  const progress = useGame((s) => s.courseProgress[course.id] ?? 0)
  const color = domainColor(course.domain)
  const questions = course.quiz?.length || course.quizCount || 0
  const xp = Math.max(questions, 5) * 10
  const learners = course.playCount || course.openCount || 0
  return (
    <Link
      to={to ?? `/course/${encodeURIComponent(course.id)}`}
      className="flex items-center gap-3.5 rounded-card bg-surface p-3.5 shadow-soft transition-transform hover:-translate-y-0.5"
    >
      <IconTile icon={sfIcon(course.iconName)} color={color} size={56} solid rounded="xl" />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-extrabold">{course.title}</span>
        <span className="block truncate text-caption text-ink-2">{course.domain}, {levelTitle(course.level)}</span>
        <span className="mt-1 flex items-center gap-3 text-[0.75rem] font-extrabold text-ink-2">
          <span className="flex items-center gap-1"><Zap className="size-3.5 text-yellow-deep dark:text-yellow" fill="currentColor" strokeWidth={0} /> {xp} XP</span>
          {learners > 0 && <span className="flex items-center gap-1"><Users className="size-3.5" /> {learners.toLocaleString()}</span>}
        </span>
        {progress > 0 && <ProgressBar value={progress} className="mt-2 h-1.5" label={`${course.title} progress`} />}
      </span>
    </Link>
  )
}
