import type { MembershipPlan, SpecialOffer } from './types'

export type JoinLocation = {
  name: string
  slug: string
  streetAddress: string
  cityStateZip: string
  phoneDisplay: string
  phoneTel: string
  specialOffer?: SpecialOffer
  plans: MembershipPlan[]
}

export type JoinData = {
  locations: JoinLocation[]
  settings: { militaryDiscountPercent: number }
}

/** What a plan and term cost, in cents, with any live special and discount. */
export function quote(loc: JoinLocation, tier: string, months: number, militaryPercent = 0) {
  const plan = loc.plans.find((p) => p.tier === tier)
  const term = plan?.terms.find((t) => t.months === months)
  if (!plan || !term) return null
  const offer = loc.specialOffer
  const live =
    offer?.isActive && (!offer.endDate || new Date(offer.endDate) >= new Date())
  const special = !live
    ? undefined
    : tier === 'single'
      ? offer.singlePrice
      : tier === 'couple'
        ? offer.couplePrice
        : undefined
  const cents = Math.round((special ?? term.monthlyPrice) * 100)
  return {
    plan,
    monthlyCents: Math.round((cents * (100 - militaryPercent)) / 100),
    joiningFeeCents: Math.round(plan.joiningFee * 100),
  }
}

/** "2026-12-30" in Central time. */
export function todayCentral(): string {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Chicago' })
}
