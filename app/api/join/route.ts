import { type NextRequest, NextResponse } from 'next/server'
import { AGREEMENT_VERSION } from '@/lib/agreement'
import { asEmail, asText, clientIp } from '@/lib/form-input'
import { type JoinData, quote, todayCentral } from '@/lib/join'
import { checkRateLimit } from '@/lib/rate-limit'
import { signupConfig, stripe } from '@/lib/stripe'
import { sanityFetch } from '@/sanity/lib/fetch'
import { JOIN_QUERY } from '@/sanity/lib/queries'

const fail = (error: string, status: number) =>
  NextResponse.json({ error }, { status })

/**
 * Checks a signed membership application from /join and opens a Stripe
 * Checkout page for it. Card and bank details are only ever typed on
 * Stripe's page. The answers travel in the session's metadata, and
 * /api/stripe emails them, with the signed agreement, once it's paid.
 */
export async function POST(req: NextRequest) {
  let body: Record<string, unknown>
  try {
    body = await req.json()
  } catch {
    return fail('Malformed request.', 400)
  }
  if (!body || typeof body !== 'object') return fail('Malformed request.', 400)

  // Honeypot. A bot gets a refusal that says nothing useful.
  if (typeof body.website === 'string' && body.website.trim() !== '') {
    return fail('That did not go through.', 422)
  }

  const firstName = asText(body.firstName, 60)
  const lastName = asText(body.lastName, 60)
  const address = asText(body.address, 150)
  const city = asText(body.city, 80)
  const state = asText(body.state, 30)
  const zip = asText(body.zip, 10)
  const phone = asText(body.phone, 40)
  const emailText = asText(body.email, 200)
  const gym = asText(body.gym, 60)
  const tier = asText(body.plan, 20)
  const signature = asText(body.signature, 120)
  const initials = asText(body.initials, 8)

  if (
    !firstName || !lastName || !address || !city || !state || !zip || !phone ||
    !emailText || !gym || !tier || !signature || !initials
  ) {
    return fail('Please fill in every required field.', 422)
  }
  const email = asEmail(emailText)
  if (!email) return fail('Please check your email address.', 422)
  if (phone.replace(/\D/g, '').length < 10) {
    return fail('Please enter a phone number with its area code.', 422)
  }
  const others = tier === 'single' ? null : asText(body.otherMembers, 500)
  if (tier !== 'single' && !others) {
    return fail('Please name the other people on the membership.', 422)
  }
  if (body.ageOk !== 'on' || body.agree !== 'on') {
    return fail('Please check both boxes at the end.', 422)
  }
  if (body.agreementVersion !== AGREEMENT_VERSION) {
    return fail('The agreement was updated. Reload the page and sign again.', 409)
  }

  const { allowed, configured } = await checkRateLimit('join', clientIp(req))
  if (!allowed) return fail("That's a few tries in a short time.", 429)
  if (!configured) {
    console.warn('[join] Upstash is not configured — not rate limited.')
  }

  // Plan and price come from Sanity, never from the browser.
  const data = await sanityFetch<JoinData>({
    query: JOIN_QUERY,
    tags: ['location', 'membershipPlan', 'siteSettings'],
  })
  const config = signupConfig(data.locations.map((l) => l.slug))
  if (!config) return fail("Online signup isn't open right now.", 503)

  const loc = data.locations.find((l) => l.slug === gym)
  const months = Number(body.term)
  const military = body.military === 'on'
  const q = loc && quote(loc, tier, months, military ? data.settings.militaryDiscountPercent : 0)
  if (!loc || !q) return fail('Please pick a gym, membership and term.', 422)
  // Guards against the price changing between reading and signing.
  if (Number(body.monthlyCents) !== q.monthlyCents || Number(body.joiningFeeCents) !== q.joiningFeeCents) {
    return fail('The price was just updated. Reload the page to see it.', 409)
  }

  // The first term starts the day they sign and pay. Stripe can only delay the
  // first charge by calling it a free trial, which this isn't.
  const start = todayCentral()
  if (body.agreedStart !== start) {
    return fail('The date changed while you were signing. Reload the page and sign again.', 409)
  }
  const taxRate = config.taxRate(loc.slug)
  const tax = taxRate ? { tax_rates: [taxRate] } : {}
  const metadata = {
    kind: 'membership',
    gym: loc.name,
    gymAddress: `${loc.streetAddress}, ${loc.cityStateZip}`,
    gymPhone: loc.phoneDisplay,
    plan: q.plan.label,
    months: String(months),
    startDate: start,
    monthlyCents: String(q.monthlyCents),
    joiningFeeCents: String(q.joiningFeeCents),
    taxed: taxRate ? 'yes' : 'no',
    military: military ? 'yes' : 'no',
    name: `${firstName} ${lastName}`,
    phone,
    email,
    address,
    cityStateZip: `${city}, ${state} ${zip}`,
    ...(others ? { others } : {}),
    noticeEmail: config.noticeEmail,
    agreementVersion: AGREEMENT_VERSION,
    signature,
    initials,
    signedAt: new Date().toISOString(),
    signedIp: clientIp(req).slice(0, 60),
  }

  try {
    const session = await stripe().checkout.sessions.create({
      mode: 'subscription',
      allowed_payment_method_types: ['card', 'us_bank_account'],
      customer_email: email,
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: 'usd',
            unit_amount: q.monthlyCents,
            recurring: { interval: 'month' },
            product_data: { name: `${loc.name} ${q.plan.label} membership, ${months}-month term` },
          },
          ...tax,
        },
        {
          quantity: 1,
          price_data: {
            currency: 'usd',
            unit_amount: q.joiningFeeCents,
            product_data: { name: 'One-time joining fee' },
          },
          ...tax,
        },
      ],
      subscription_data: { metadata },
      metadata,
      success_url: `${req.nextUrl.origin}/join/done?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${req.nextUrl.origin}/join?gym=${loc.slug}&plan=${tier}&term=${months}`,
    })
    if (!session.url) throw new Error('Stripe returned no checkout URL.')
    return NextResponse.json({ url: session.url })
  } catch (err) {
    console.error('[join] Could not open checkout:', err)
    return fail("The payment page didn't open.", 502)
  }
}
