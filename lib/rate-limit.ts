import { Ratelimit } from '@upstash/ratelimit'
import { Redis } from '@upstash/redis'

// Vercel's Upstash integration names these KV_REST_API_*. The UPSTASH_* pair
// exists in Vercel too but is empty.
const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL
const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN

/**
 * Submissions per hour per IP. Each form counts separately, so a few tries at
 * joining can't stop someone from sending a cancellation. Joining gets more
 * because backing out of the payment page and trying again is normal.
 */
const PER_HOUR = { contact: 5, join: 10 }
export type LimitedForm = keyof typeof PER_HOUR

/**
 * Serverless functions don't share memory, so this has to be backed by
 * Redis to mean anything. When Redis is missing or down, requests are allowed
 * through: a form that drops every message would be worse than one without
 * rate limiting, and the honeypot still applies. `configured` is reported so
 * the caller can log the gap rather than hide it.
 */
const limiters = (() => {
  if (!url || !token) return null
  // No retries: a dead database shouldn't hold up someone's form.
  const redis = new Redis({ url, token, retry: false })
  // Previews use the same database, so keep their counts apart from the live site's.
  const env = process.env.VERCEL_ENV ?? 'local'
  const make = (form: LimitedForm) =>
    new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(PER_HOUR[form], '1 h'),
      prefix: `${env}-${form}-form`,
      analytics: false,
      timeout: 2000,
    })
  return { contact: make('contact'), join: make('join') }
})()

export async function checkRateLimit(form: LimitedForm, identifier: string) {
  if (!limiters) return { allowed: true, configured: false }
  try {
    const { success, reason } = await limiters[form].limit(identifier)
    if (reason === 'timeout') console.error('[rate-limit] Redis timed out, letting it through.')
    return { allowed: success, configured: true }
  } catch (err) {
    console.error('[rate-limit] Redis failed, letting it through:', err)
    return { allowed: true, configured: true }
  }
}
