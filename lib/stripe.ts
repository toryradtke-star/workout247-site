import Stripe from 'stripe'

/**
 * Online signup is open only when every setting is in place. A missing one
 * closes the form (people are told to call) rather than charging wrongly.
 *
 * STRIPE_TAX_RATE_<TOWN> is a Stripe tax rate id (txr_...), or "none" if the
 * owner confirms no sales tax is due. It has no default on purpose.
 */
export type SignupConfig = {
  /** The address printed in the agreement: the first in the list. */
  noticeEmail: string
  /** Tax rate id for a town, or null when that town is set to "none". */
  taxRate: (slug: string) => string | null
}

/**
 * Who gets cancellation notices, from GYM_NOTICE_EMAIL (comma-separated).
 * Only the first is printed in the agreement, which anyone can read.
 */
export const noticeEmails = (): string[] =>
  (process.env.GYM_NOTICE_EMAIL ?? '').split(',').map((e) => e.trim()).filter(Boolean)

const taxVar = (slug: string) =>
  process.env[`STRIPE_TAX_RATE_${slug.toUpperCase().replace(/-/g, '_')}`]

export function signupConfig(slugs: string[]): SignupConfig | null {
  const [noticeEmail] = noticeEmails()
  const ready =
    process.env.STRIPE_SECRET_KEY &&
    process.env.STRIPE_WEBHOOK_SECRET &&
    process.env.RESEND_API_KEY &&
    process.env.CONTACT_FROM_EMAIL &&
    noticeEmail &&
    slugs.length > 0 &&
    slugs.every((s) => /^(txr_\w+|none)$/.test(taxVar(s) ?? ''))
  if (!ready) return null
  return {
    noticeEmail,
    taxRate: (slug) => {
      const v = taxVar(slug)
      return v && v !== 'none' ? v : null
    },
  }
}

export function stripe(): Stripe {
  return new Stripe(process.env.STRIPE_SECRET_KEY!)
}
