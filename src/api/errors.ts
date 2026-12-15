/** The backend's error envelope: `{ code, message, limit?, used?, resetsAt? }`. */
export class ApiError extends Error {
  status: number
  code: string
  limit?: number
  used?: number
  resetsAt?: string
  /** True when no response arrived at all (offline, DNS, timeout). */
  network: boolean

  constructor(init: {
    status: number
    code?: string
    message?: string
    limit?: number
    used?: number
    resetsAt?: string
    network?: boolean
  }) {
    super(init.message || fallbackMessage(init.status, init.network))
    this.name = 'ApiError'
    this.status = init.status
    this.code = init.code || (init.network ? 'network' : `http.${init.status}`)
    this.limit = init.limit
    this.used = init.used
    this.resetsAt = init.resetsAt
    this.network = !!init.network
  }

  /**
   * A per-learner daily allowance ran out. These open the paywall; the
   * service-wide `ai.budget_exhausted` does not, since paying wouldn't help.
   */
  get isLearnerLimit(): boolean {
    return /^ai\.[a-z_]+_limit$/.test(this.code)
  }

  get isBusy(): boolean {
    return this.code === 'ai.budget_exhausted' || this.code === 'ai.unavailable'
  }
}

function fallbackMessage(status: number, network?: boolean): string {
  if (network) return "Can't reach Howology. Check your connection and try again."
  if (status === 429) return 'Too many tries in a short time. Wait a moment and try again.'
  if (status >= 500) return 'Howology had a problem on its side. Try again in a moment.'
  return 'That request did not go through.'
}

export function parseErrorBody(status: number, text: string): ApiError {
  try {
    const body = JSON.parse(text) as Record<string, unknown>
    // Nest wraps validation failures as { message: string | string[], error, statusCode }.
    const rawMessage = body.message
    const message = Array.isArray(rawMessage) ? rawMessage.join('. ') : (rawMessage as string | undefined)
    return new ApiError({
      status,
      code: typeof body.code === 'string' ? body.code : undefined,
      message,
      limit: typeof body.limit === 'number' ? body.limit : undefined,
      used: typeof body.used === 'number' ? body.used : undefined,
      resetsAt: typeof body.resetsAt === 'string' ? body.resetsAt : undefined,
    })
  } catch {
    return new ApiError({ status })
  }
}

export function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message
  if (err instanceof Error) return err.message
  return 'Something went wrong.'
}
