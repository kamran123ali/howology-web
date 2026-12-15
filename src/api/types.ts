// Mirrors the iOS models (Models/ContentModels.swift, Services/SyncDTOs.swift)
// and the live /v1 responses. Hand-written: the backend's OpenAPI document
// carries no schemas.

export type Level = 1 | 2 | 3 | 4

export interface RemoteMediaFields {
  imageUrl?: string
  thumbUrl?: string
  attribution?: string
  license?: string
  sourceUrl?: string
}

export interface GalleryImage extends RemoteMediaFields {
  /** Older enriched courses stored the address under `url`. */
  url?: string
  alt?: string
}

export interface KeyTerm {
  term: string
  def: string
}

export type CalloutTone = 'tip' | 'warn' | 'fact'

export type Block =
  | ({ kind: 'text'; id?: string; markdown?: string })
  | ({ kind: 'image'; id?: string; diagramPrompt?: string; alt?: string } & RemoteMediaFields)
  | { kind: 'keyTerms'; id?: string; terms: KeyTerm[] }
  | { kind: 'example'; id?: string; markdown?: string }
  | { kind: 'callout'; id?: string; tone?: CalloutTone; markdown?: string }
  | { kind: 'sim'; id?: string; simType?: string; params?: Record<string, unknown> }
  | { kind: 'gallery'; id?: string; images?: GalleryImage[] }
  | { kind: 'source'; id?: string; links?: { title: string; url: string }[] }

export interface Lesson {
  id: string
  title: string
  blocks: Block[]
}

export type QuestionType =
  | 'mcq' | 'trueFalse' | 'match' | 'order' | 'fill' | 'equation' | 'label' | 'image' | 'sim'

export interface MatchPair {
  left: string
  right: string
}

export type AnswerKey = number | number[] | boolean | string | string[] | MatchPair[]

export interface QuestionMedia extends RemoteMediaFields {
  diagramPrompt?: string
  alt?: string
}

export interface Question {
  id: string
  type: QuestionType
  prompt: string
  media?: QuestionMedia | null
  options?: string[] | null
  pairs?: MatchPair[] | null
  blanks?: string[] | null
  answer: AnswerKey
  explanation?: string
  difficulty?: number
  skillTag?: string
  /**
   * One entry per option (`[true, false]` for trueFalse): null at the correct
   * index, the misconception behind each wrong option otherwise. Older content
   * has none.
   */
  misconceptions?: (string | null)[] | null
}

/** One mix-up the learner has shown in quiz answers (`GET /v1/me/misconceptions`). */
export interface MisconceptionItem {
  id: string
  label: string
  topic: string | null
  skillTag: string | null
  count: number
  firstSeenAt: string
  lastSeenAt: string
  resolvedAt: string | null
  resolvedBy: string | null
}

export interface MisconceptionsResponse {
  /** Whether the tutor is told about these. */
  enabled: boolean
  items: MisconceptionItem[]
}

export interface Flashcard {
  id: string
  front: string
  back: string
  skillTag?: string
}

export interface Course {
  id: string
  domain: string
  title: string
  level: Level
  summary: string
  estMinutes: number
  source: 'authored' | 'ai'
  iconName?: string | null
  skillTags: string[]
  openCount?: number
  completionCount?: number
  playCount?: number
  topicId?: string | null
  /** Catalog rows carry counts but no content; fetch /courses/:id to play. */
  lessons?: Lesson[]
  quiz?: Question[]
  flashcards?: Flashcard[]
  lessonCount?: number
  quizCount?: number
  flashcardCount?: number
}

export interface Domain {
  id: string
  name: string
  blurb: string
  courseIDs: string[]
}

export interface CatalogPage {
  domains: Domain[]
  courses: Course[]
  nextCursor?: string | null
}

// ── Session and account ────────────────────────────────────────────────────

export interface SessionTokens {
  userId: string
  accessToken: string
  refreshToken: string
  isGuest: boolean
  email: string | null
  displayName: string | null
  merged?: MergeSummary | null
}

export interface MergeSummary {
  attempts: number
  xpEvents: number
  gemsAdded: number
  lessons: number
  progress: number
  achievements: number
  collectibles: number
  items: number
  srsCards: number
  askedCourses: number
  streakAdopted: number
  skills: number
}

export interface AccountMe {
  userId: string
  isGuest: boolean
  email: string | null
  emailVerified: boolean
  displayName: string
  providers: string[]
  deletionScheduledAt?: string | null
  canSendEmail?: boolean
  hasPassword?: boolean
}

export interface Entitlement {
  isPremium: boolean
  tier: string
  entitlements: string[]
  productId: string | null
  status: string
  expiresAt: string | null
  autoRenew: boolean
  isTrial: boolean
  environment: string | null
}

export interface RemoteConfig {
  minAppVersion: Record<string, string>
  latestAppVersion: Record<string, string>
  maintenance: { active: boolean; message: string }
  legal: {
    termsUrl: string
    privacyUrl: string
    supportUrl: string
    termsVersion: string
    privacyVersion: string
    aiDisclosureVersion: string
  }
  features: {
    ads: boolean
    duels: boolean
    narration: boolean
    googleSignIn: boolean
    appleSignIn: boolean
    passwordReset: boolean
  }
}

export interface PushPrefs {
  streak: boolean
  league: boolean
  quests: boolean
  digest: boolean
}

export interface Preferences {
  displayName: string
  avatar: string
  level: number
  dailyGoalXp: number
  goals: string[]
  interests: string[]
  customInterests: string[]
  preferredDomains: string[]
  soundEnabled: boolean
  hapticsEnabled: boolean
  timezone: string | null
  ageBracket: string
  analyticsConsent?: boolean
  onboarded?: boolean
  theme?: string | null
  reminderEnabled?: boolean | null
  reminderMinutes?: number | null
  language?: string | null
  hasSeenEnergyIntro?: boolean | null
  hasSeenTrialOffer?: boolean | null
  lastLoginPromptAt?: string | null
  dailyChallengeCompletedKey?: string | null
  push: PushPrefs
}

export interface AchievementDef {
  id: string
  title: string
  detail: string
  metric: string
  goal: number
  unlocked?: boolean
}

export interface CollectibleDef {
  id: string
  name: string
  category: string
  fact: string
  unlocked?: boolean
}

export interface MeState {
  stateVersion: number
  serverTime?: string
  account: {
    userId: string
    isGuest: boolean
    email: string | null
    emailVerified: boolean
    providers: string[]
    deletionScheduledAt?: string | null
  }
  preferences: Preferences
  progress: {
    totalXP: number
    completedLessons: string[]
    courseProgress: Record<string, number>
    courseLessonsDone?: Record<string, number>
    lessons: { courseId: string; lessonId: string; status: string; score: number; completedAt?: string | null }[]
    skillMastery: Record<string, number>
    skillAttempts: Record<string, number>
    perfectLessons: number
    srsCardCount: number
  }
  streak: { current: number; longest: number; freezes: number; lastDate: string | null; autoRepairsUsed: number }
  economy: {
    gems: number
    cosmetics: string[]
    equippedCosmetic: string | null
    xpBoostActive: boolean
    consumables: Record<string, number>
  }
  energy: { value: number | null; tickAt: string | null; unlimitedUntil: string | null }
  unlocks: {
    achievements: string[]
    collectibles: string[]
    achievementCatalog?: AchievementDef[]
    collectibleCatalog?: CollectibleDef[]
  }
  askedCourseIds: string[]
  entitlement?: Entitlement | null
}

// ── Path ───────────────────────────────────────────────────────────────────

export interface PathNodeDTO {
  id: string
  kind: 'course' | 'planned' | string
  title: string
  domain: string
  domainId?: string | null
  level: number
  iconName?: string | null
  interestId?: string | null
  topic?: string | null
  courseId?: string | null
  estMinutes?: number | null
  summary?: string | null
}

export interface PathPlanDTO {
  version: string
  level: number
  nodes: PathNodeDTO[]
  order?: string[]
  courses?: Course[]
  generating?: unknown
}

export interface TopicLevels {
  topicId: string
  topicTitle: string
  currentLevel: number
  levels: {
    level: number
    title: string
    status: 'ready' | 'building' | 'missing' | 'failed' | string
    courseId: string | null
    estMinutes?: number | null
    openCount?: number
    playCount?: number
    completionCount?: number
  }[]
}

// ── Gamification ───────────────────────────────────────────────────────────

export interface Quest {
  id: string
  title: string
  detail: string
  metric: string
  goal: number
  cadence: 'daily' | 'weekly'
  rewardGems: number
  rewardXp: number
  progress: number
  complete: boolean
  claimed: boolean
  periodKey: string
}

export interface QuestsResponse {
  dayKey: string
  weekKey: string
  daily: Quest[]
  weekly: Quest[]
}

export interface LeagueMember {
  userId?: string
  displayName: string
  avatar?: string
  score: number
  rank: number
  isYou?: boolean
}

export interface LeagueResponse {
  week: string
  tier: number
  tierName: string
  promoteCount: number
  relegateCount: number
  filling: boolean
  minCohort: number
  yourRank: number | null
  yourScore: number
  members: LeagueMember[]
}

export interface ShopItemDTO {
  id: string
  name: string
  priceGems: number
  kind: 'energyRefill' | 'energyBoost' | 'streakFreeze' | 'xpBoost' | 'cosmetic' | string
}

export interface Inventory {
  cosmetics: string[]
  equippedCosmetic: string | null
  streakFreezes: number
  xpBoostActive: boolean
}

// ── AI ─────────────────────────────────────────────────────────────────────

export interface QuotaBucket {
  limit: number
  used: number
  remaining: number
}

export type AiQuota = Record<
  'topic' | 'tutor' | 'grade' | 'explain' | 'quiz' | 'narrate' | 'pathBuild' | 'levelBackfill',
  QuotaBucket
>

export interface TopicMatch {
  id: string
  title: string
  summary: string
  domain: string
  level: number
  estMinutes: number
  iconName?: string | null
  openCount?: number
  score?: number
}

export interface TopSearches {
  trending: { query: string; domain: string; count: number }[]
  forYou: { query: string; domain: string; count: number }[]
  appliedDomains: string[]
}

export interface WeakPractice {
  skills: { skillTag: string; mastery: number; attempts: number }[]
  questions: Question[]
  reason?: string
}

// ── Stats ──────────────────────────────────────────────────────────────────

export interface StatTotals {
  studyMs: number
  lessons: number
  quizzes: number
  attempts: number
  correct: number
  xp: number
  accuracy: number | null
  activeDays: number
}

export interface CourseStat {
  courseId: string
  title?: string | null
  lessonsDone: number
  lessonCount?: number | null
  quizzes: number
  bestScore?: number | null
  lastScore?: number | null
  averageScore?: number | null
  accuracy?: number | null
  studyMs: number
  lastActiveAt?: string | null
}

export interface SkillStat {
  skillTag: string
  mastery: number
  attempts: number
}

export interface RecentQuiz {
  courseId: string
  courseTitle?: string | null
  kind: string
  outcome: string
  score: number
  correct: number
  asked: number
  perfect: boolean
  xpEarned: number
  durationMs: number
  endedAt: string
}

export interface Mistake {
  questionId: string
  skillTag: string
  courseId?: string | null
  chosen?: string | null
  at: string
}

export interface StatsResponse {
  range: { days: number; from: string; to: string }
  totals: StatTotals
  lifetime: StatTotals
  series: { dayKey: string; studyMs: number; lessons: number; quizzes: number; attempts: number; correct: number; xp: number }[]
  courses: CourseStat[]
  skills: { strongest: SkillStat[]; weakest: SkillStat[] }
  recentQuizzes: RecentQuiz[]
  mistakes: Mistake[]
  streak: { current: number; longest: number }
}
