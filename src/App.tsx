import { useBoot } from '@/app/boot'
import { Overlays } from '@/app/Overlays'
import { Shell } from '@/app/Shell'
import { EmptyState } from '@/design/bits'
import { Button } from '@/design/Button'
import { Pip } from '@/design/Pip'
import { useApplyTheme } from '@/design/theme'
import { LearnPage } from '@/features/learn/LearnPage'
import { useGame } from '@/game/store'
import { Suspense, lazy, useEffect, useState } from 'react'
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from 'react-router'
import { Toaster } from 'sonner'

// Each screen loads on demand; Learn ships in the first bundle.
const AskPage = lazy(() => import('@/features/ask/AskPage').then((m) => ({ default: m.AskPage })))
const SignInPage = lazy(() => import('@/features/auth/SignInPage').then((m) => ({ default: m.SignInPage })))
const CoursePage = lazy(() => import('@/features/course/CoursePage').then((m) => ({ default: m.CoursePage })))
const FlashcardsPage = lazy(() => import('@/features/course/FlashcardsPage').then((m) => ({ default: m.FlashcardsPage })))
const SessionPage = lazy(() => import('@/features/lesson/SessionPage').then((m) => ({ default: m.SessionPage })))
const OnboardingPage = lazy(() => import('@/features/onboarding/OnboardingPage').then((m) => ({ default: m.OnboardingPage })))
const LeaguePage = lazy(() => import('@/features/profile/LeaguePage').then((m) => ({ default: m.LeaguePage })))
const ProfilePage = lazy(() => import('@/features/profile/ProfilePage').then((m) => ({ default: m.ProfilePage })))
const StatsPage = lazy(() => import('@/features/profile/StatsPage').then((m) => ({ default: m.StatsPage })))
const QuizzesPage = lazy(() => import('@/features/quiz/QuizzesPage').then((m) => ({ default: m.QuizzesPage })))
const AccountPage = lazy(() => import('@/features/settings/AccountPage').then((m) => ({ default: m.AccountPage })))
const SettingsPage = lazy(() => import('@/features/settings/SettingsPage').then((m) => ({ default: m.SettingsPage })))
const ShopPage = lazy(() => import('@/features/shop/ShopPage').then((m) => ({ default: m.ShopPage })))
const LandingPage = lazy(() => import('@/features/landing/LandingPage').then((m) => ({ default: m.LandingPage })))
const PracticePage = lazy(() => import('@/features/quiz/PracticePages').then((m) => ({ default: m.PracticePage })))
const ExamPage = lazy(() => import('@/features/quiz/PracticePages').then((m) => ({ default: m.ExamPage })))

function Splash() {
  return (
    <div className="scene grid min-h-dvh place-items-center" role="status" aria-label="Loading Howology">
      <Pip size={120} />
    </div>
  )
}

/** Shown for the moment a screen's code is still arriving. */
function RouteFallback() {
  return <div className="min-h-dvh" aria-busy="true" />
}

function Maintenance() {
  const message = useBoot((s) => s.config?.maintenance.message)
  const start = useBoot((s) => s.start)
  const [checking, setChecking] = useState(false)
  return (
    <div className="scene grid min-h-dvh place-items-center px-6">
      <div className="flex max-w-sm flex-col items-center gap-4 text-center">
        <Pip size={120} />
        <h1 className="text-h1">Back shortly</h1>
        <p className="text-ink-2">{message}</p>
        <Button loading={checking} onClick={async () => { setChecking(true); await start(); setChecking(false) }}>{checking ? 'Checking…' : 'Try again'}</Button>
      </div>
    </div>
  )
}

function Unreachable() {
  const start = useBoot((s) => s.start)
  return (
    <div className="scene grid min-h-dvh place-items-center">
      <EmptyState mood="sad" title="Can't reach Howology" message="Check your connection, then try again. Nothing you've done is lost." action="Try again" onAction={() => start()} />
    </div>
  )
}

/** New learners go through onboarding first; everyone else is kept out of it. */
function RequireOnboarded() {
  const onboarded = useGame((s) => s.onboarded)
  return onboarded ? <Outlet /> : <Navigate to="/welcome" replace />
}

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [pathname])
  return null
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/welcome" element={<LandingPage />} />
      <Route path="/start" element={<OnboardingPage />} />
      <Route path="/signin" element={<SignInPage />} />
      <Route element={<RequireOnboarded />}>
        <Route element={<Shell />}>
          <Route index element={<LearnPage />} />
          <Route path="course/:id" element={<CoursePage />} />
          <Route path="quizzes" element={<QuizzesPage />} />
          <Route path="ask" element={<AskPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="profile/stats" element={<StatsPage />} />
          <Route path="league" element={<LeaguePage />} />
          <Route path="shop" element={<ShopPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="settings/account" element={<AccountPage />} />
        </Route>
        <Route path="course/:id/session" element={<SessionPage />} />
        <Route path="course/:id/flashcards" element={<FlashcardsPage />} />
        <Route path="practice" element={<PracticePage />} />
        <Route path="exam" element={<ExamPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default function App() {
  useApplyTheme()
  const phase = useBoot((s) => s.phase)
  const start = useBoot((s) => s.start)
  const onboarded = useGame((s) => s.onboarded)

  useEffect(() => {
    void start()
  }, [start])

  // A returning learner sees their saved state at once while the session loads.
  if (phase === 'starting' && !onboarded) return <Splash />
  if (phase === 'maintenance') return <Maintenance />
  if (phase === 'unreachable') return <Unreachable />

  return (
    <BrowserRouter>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:rounded-full focus:bg-surface focus:px-4 focus:py-2 focus:font-extrabold focus:shadow-pop">
        Skip to content
      </a>
      <ScrollToTop />
      <Suspense fallback={<RouteFallback />}>
        <AppRoutes />
      </Suspense>
      <Overlays />
      <Toaster position="top-center" offset={76} mobileOffset={76} toastOptions={{ style: { fontFamily: 'var(--font-sans)', fontWeight: 700, borderRadius: 16, background: 'var(--c-surface)', color: 'var(--c-ink)', border: '1px solid var(--c-stroke)' } }} />
    </BrowserRouter>
  )
}
