import { Card } from '@/design/Card'
import { useGame } from '@/game/store'
import { ChevronLeft } from 'lucide-react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router'
import { AuthForm } from './AuthForm'

export function SignInPage() {
  const isGuest = useGame((s) => s.isGuest)
  const onboarded = useGame((s) => s.onboarded)
  const navigate = useNavigate()
  const [params] = useSearchParams()
  if (!isGuest) return <Navigate to="/" replace />
  return (
    <div className="scene grid min-h-dvh place-items-center px-4 py-8">
      <div className="w-full max-w-[440px]">
        <Link to={onboarded ? '/' : '/welcome'} className="mb-3 flex items-center gap-1 font-extrabold text-ink-2 hover:text-ink">
          <ChevronLeft className="size-5" strokeWidth={3} /> Back
        </Link>
        <Card className="p-6">
          <h1 className="sr-only">Sign in to Howology</h1>
          <AuthForm initialMode={params.get('mode') === 'signup' ? 'signup' : 'signin'} onDone={() => navigate('/', { replace: true })} />
        </Card>
      </div>
    </div>
  )
}
