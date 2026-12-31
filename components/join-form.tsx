'use client'

import { useEffect, useRef, useState } from 'react'
import { AGREEMENT_VERSION, agreementBlocks } from '@/lib/agreement'
import { sendToCrm } from '@/lib/crm-lead'
import { money } from '@/lib/format'
import { type JoinData, quote } from '@/lib/join'

const FIELD =
  'w-full border-2 border-ink bg-white px-[14px] py-[13px] font-sans text-[17px] font-normal text-ink'
const LABEL = 'flex flex-col gap-[6px] text-[15px] font-bold'
const LEGEND = 'mb-[6px] text-[15px] font-bold'
const CHOICE =
  'flex cursor-pointer items-center gap-3 border-2 border-border-grey px-[14px] py-[13px] text-[16px] font-semibold has-checked:border-ink has-checked:bg-orange-tint has-focus-visible:outline-3 has-focus-visible:outline-orange'
const CHECK = 'flex cursor-pointer items-start gap-3 text-[16px] leading-[1.5]'
const BOX = 'mt-[3px] size-5 shrink-0 accent-ink'
const STEPS = ['Membership', 'About you', 'Review and sign']
const TIERS = ['single', 'couple', 'family']

type Props = JoinData & {
  today: string
  noticeEmail: string
  /** Town slugs where sales tax is added. */
  taxedGyms: string[]
  initial: { gym?: string; plan?: string; term?: number }
}

/**
 * The questions from the gym's paper membership agreement, then the
 * agreement itself. All steps stay in the DOM so one FormData holds every
 * answer. Payment happens on Stripe's page; never add card or bank fields.
 */
export function JoinForm({ locations, settings, today, noticeEmail, taxedGyms, initial }: Props) {
  const [step, setStep] = useState(0)
  const [gym, setGym] = useState(initial.gym ?? '')
  const [tier, setTier] = useState(initial.plan ?? 'single')
  const [months, setMonths] = useState(initial.term ?? 12)
  const [military, setMilitary] = useState(false)
  const [status, setStatus] = useState<'idle' | 'pending'>('idle')
  const [error, setError] = useState<string | null>(null)
  const top = useRef<HTMLDivElement>(null)

  const loc = locations.find((l) => l.slug === gym)
  // Prices show before a town is picked, from the first town.
  const priced = loc ?? locations[0]
  const plans = [...priced.plans].sort(
    (a, b) => TIERS.indexOf(a.tier) - TIERS.indexOf(b.tier),
  )
  const plan = plans.find((p) => p.tier === tier) ?? plans[0]
  const q = quote(priced, tier, months, military ? settings.militaryDiscountPercent : 0)
  const tax = taxedGyms.includes(priced.slug) ? ' plus sales tax' : ''

  // Coming back from Stripe with the Back button can restore the page as it
  // was left, with the button still disabled.
  useEffect(() => {
    const onShow = (e: PageTransitionEvent) => e.persisted && setStatus('idle')
    window.addEventListener('pageshow', onShow)
    return () => window.removeEventListener('pageshow', onShow)
  }, [])

  function goTo(next: number) {
    setStep(next)
    setError(null)
    requestAnimationFrame(() => {
      top.current?.focus({ preventScroll: true })
      top.current?.scrollIntoView({ block: 'start' })
    })
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (status === 'pending') return
    const fields = event.currentTarget.querySelectorAll<
      HTMLInputElement | HTMLTextAreaElement
    >(`[data-step="${step}"] :is(input, textarea)`)
    for (const el of fields) if (!el.reportValidity()) return
    if (step < STEPS.length - 1) return goTo(step + 1)

    const data = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>
    setStatus('pending')
    setError(null)
    try {
      const res = await fetch('/api/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      })
      const body = await res.json().catch(() => null)
      if (!res.ok || !body?.url) throw new Error(body?.error)
      // Contact details and the plan only, so the gym can follow up with
      // someone who doesn't finish paying.
      sendToCrm({
        first_name: data.firstName,
        last_name: data.lastName,
        phone: data.phone,
        email: data.email,
        town: loc?.name ?? '',
        message: `Started online signup: ${plan.label}, ${months} months. If they paid, a "New member" email follows.`,
        website: data.website,
      })
      window.location.assign(body.url)
    } catch (err) {
      setError((err instanceof Error && err.message) || 'That did not go through.')
      setStatus('idle')
    }
  }

  const stepProps = (i: number) => ({
    'data-step': i,
    hidden: step !== i,
    className: step === i ? 'flex flex-col gap-6' : undefined,
  })

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
      <div ref={top} tabIndex={-1} className="scroll-mt-28 outline-none">
        <p className="font-mono text-[14px] font-semibold text-muted">
          Step {step + 1} of {STEPS.length}
        </p>
        <h2 className="text-h3 leading-[1.05] tracking-[-0.03em]">{STEPS[step]}</h2>
        <div aria-hidden="true" className="mt-3 grid grid-cols-3 gap-[6px]">
          {STEPS.map((s, i) => (
            <span key={s} className={`h-[6px] ${i <= step ? 'bg-orange' : 'bg-border-grey'}`} />
          ))}
        </div>
      </div>

      {/* ------------------------ 1. Membership ----------------------- */}
      <div {...stepProps(0)}>
        <fieldset>
          <legend className={LEGEND}>Which gym?</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {locations.map((l) => (
              <label key={l.slug} className={CHOICE}>
                <input type="radio" name="gym" value={l.slug} required checked={gym === l.slug} onChange={() => setGym(l.slug)} className="size-5 accent-ink" />
                {l.name}
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className={LEGEND}>Which membership?</legend>
          <div className="flex flex-col gap-2">
            {plans.map((p) => {
              const r = quote(priced, p.tier, months)
              return (
                <label key={p.tier} className={CHOICE}>
                  <input type="radio" name="plan" value={p.tier} required checked={tier === p.tier} onChange={() => setTier(p.tier)} className="size-5 accent-ink" />
                  <span className="flex-1">{p.label}</span>
                  {r && <span className="font-mono text-[15px]">{money(r.monthlyCents / 100)}/mo</span>}
                </label>
              )
            })}
          </div>
        </fieldset>
        <fieldset>
          <legend className={LEGEND}>For how long?</legend>
          <div className="grid grid-cols-3 gap-2">
            {plan.terms.map((t) => (
              <label key={t.months} className={`${CHOICE} max-sm:gap-2 max-sm:px-[10px] max-sm:text-[15px]`}>
                <input type="radio" name="term" value={t.months} required checked={months === t.months} onChange={() => setMonths(t.months)} className="size-5 shrink-0 accent-ink" />
                {t.months} mo
              </label>
            ))}
          </div>
        </fieldset>
        <label className={CHECK}>
          <input type="checkbox" name="military" checked={military} onChange={(e) => setMilitary(e.target.checked)} className={BOX} />
          <span>
            I&apos;m active duty, National Guard, or a veteran (
            {settings.militaryDiscountPercent}% off the monthly rate)
          </span>
        </label>
      </div>

      {/* ------------------------- 2. About you ----------------------- */}
      <div {...stepProps(1)}>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={LABEL}>
            First name
            <input name="firstName" required maxLength={60} autoComplete="given-name" className={FIELD} />
          </label>
          <label className={LABEL}>
            Last name
            <input name="lastName" required maxLength={60} autoComplete="family-name" className={FIELD} />
          </label>
        </div>
        <label className={LABEL}>
          Phone
          <input type="tel" name="phone" required maxLength={40} pattern="(?:\D*\d){10,}\D*" title="Phone number with area code" autoComplete="tel" className={FIELD} />
        </label>
        <label className={LABEL}>
          Email
          <input type="email" name="email" required maxLength={200} pattern="[^\s@]+@[^\s@]+\.[^\s@]{2,}" title="name@example.com" autoComplete="email" className={FIELD} />
        </label>
        <label className={LABEL}>
          Street address
          <input name="address" required maxLength={150} autoComplete="street-address" className={FIELD} />
        </label>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-[2fr_1fr_1fr]">
          <label className={`${LABEL} max-sm:col-span-2`}>
            City
            <input name="city" required maxLength={80} autoComplete="address-level2" className={FIELD} />
          </label>
          <label className={LABEL}>
            State
            <input name="state" required maxLength={30} defaultValue="MN" autoComplete="address-level1" className={FIELD} />
          </label>
          <label className={LABEL}>
            ZIP
            <input name="zip" required maxLength={10} inputMode="numeric" autoComplete="postal-code" className={FIELD} />
          </label>
        </div>
        {tier !== 'single' && (
          <label className={LABEL}>
            {tier === 'couple' ? "Second person's full name" : 'Full names of everyone else on the membership'}
            <textarea name="otherMembers" required maxLength={500} rows={tier === 'couple' ? 1 : 3} className={`${FIELD} resize-y`} />
          </label>
        )}
      </div>

      {/* ------------------------- 3. Finish up ----------------------- */}
      <div {...stepProps(2)}>
        {q && loc && (
          <>
            <div className="border-[3px] border-ink p-5">
              <h3 className="font-sans text-[18px] font-bold">
                {plan.label}, {months} months, {loc.name}
              </h3>
              <ul className="mt-2 flex list-disc flex-col gap-1 pl-5 text-[16px] leading-[1.5]">
                <li>
                  <strong>Due today:</strong> {money(q.joiningFeeCents / 100)} joining fee and{' '}
                  {money(q.monthlyCents / 100)} for your first month
                  {tax && ',' + tax}
                </li>
                <li>
                  <strong>Then:</strong> {money(q.monthlyCents / 100)} a month{tax}
                  {military && ` (${settings.militaryDiscountPercent}% military discount taken off)`}
                </li>
                <li>
                  <strong>Renews automatically</strong> for another {months} months at the
                  end of each term, until you tell us to stop
                </li>
                <li>
                  <strong>To cancel:</strong> tell us any time online, by phone or in
                  writing. It ends when the term you&apos;re in is up, and monthly payments
                  run until then. Cancel within three business days of signing for a full refund.
                </li>
              </ul>
            </div>
            <section aria-label="Membership agreement" className="border-2 border-border-grey p-5 [overflow-wrap:anywhere]">
              {agreementBlocks({
                gym: loc.name,
                gymAddress: `${loc.streetAddress}, ${loc.cityStateZip}`,
                gymPhone: loc.phoneDisplay,
                noticeEmail,
                planLabel: plan.label,
                months,
                startDate: today,
                monthlyCents: q.monthlyCents,
                joiningFeeCents: q.joiningFeeCents,
                taxed: tax !== '',
              }).map((b) => (
                <div key={b.heading} className="not-first:mt-5">
                  <h3 className="mb-2 font-sans text-[19px] font-bold">{b.heading}</h3>
                  {b.paragraphs.map((p) => (
                    // 19px is just over 14 points, the size the law sets for notices.
                    <p key={p} className={`mb-2 leading-[1.5] ${b.notice ? 'text-[19px] font-bold' : 'text-[15px] text-body'}`}>
                      {p}
                    </p>
                  ))}
                </div>
              ))}
            </section>
            <input type="hidden" name="agreementVersion" value={AGREEMENT_VERSION} />
            <input type="hidden" name="monthlyCents" value={q.monthlyCents} />
            <input type="hidden" name="joiningFeeCents" value={q.joiningFeeCents} />
            <input type="hidden" name="agreedStart" value={today} />
          </>
        )}
        <label className={CHECK}>
          <input type="checkbox" name="ageOk" required className={BOX} />
          <span>I&apos;m 18 or older, and everyone on this membership is 16 or older.</span>
        </label>
        <label className={CHECK}>
          <input type="checkbox" name="agree" required className={BOX} />
          <span>
            I have read and agree to the full agreement above, including automatic renewal
            and monthly charges. Typing my name below is my signature.
          </span>
        </label>
        <div className="grid gap-4 sm:grid-cols-[3fr_1fr]">
          <label className={LABEL}>
            Type your full name to sign
            <input name="signature" required maxLength={120} autoComplete="off" className={FIELD} />
          </label>
          <label className={LABEL}>
            Initials
            <input name="initials" required maxLength={8} autoComplete="off" className={FIELD} />
          </label>
        </div>
        <p className="text-[15px] leading-[1.5] text-body-soft">
          Next you&apos;ll pay by card or bank account on Stripe&apos;s secure page. Your
          membership starts today, once you submit your payment.
        </p>
      </div>

      {/* Spam trap, same as the contact form. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>
          Website
          <input type="text" name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      {error && (
        <p role="alert" className="border-l-[3px] border-orange bg-orange-tint px-[14px] py-3 text-[16px] leading-[1.5] text-ink">
          {error} Please try again, or call the gym in your town.
        </p>
      )}

      <div className="flex flex-wrap gap-[10px]">
        <button
          type="submit"
          disabled={status === 'pending'}
          className="cursor-pointer bg-orange px-6 py-4 text-[17px] font-extrabold text-ink hover:bg-orange-hover disabled:cursor-wait disabled:opacity-70"
        >
          {step < STEPS.length - 1 ? 'Next' : status === 'pending' ? 'Opening payment…' : 'Sign and go to payment'}
        </button>
        {step > 0 && (
          <button
            type="button"
            onClick={() => goTo(step - 1)}
            className="cursor-pointer border-2 border-ink px-5 py-[14px] text-[16px] font-bold hover:bg-orange-tint"
          >
            Back
          </button>
        )}
      </div>
    </form>
  )
}
