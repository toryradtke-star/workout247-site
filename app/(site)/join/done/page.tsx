import type { Metadata } from 'next'
import Link from 'next/link'
import { stripe } from '@/lib/stripe'

export const metadata: Metadata = {
  title: "You're signed up | Workout 24/7",
  robots: { index: false },
}

/** Where Stripe sends people after paying. Shows nothing personal. */
export default async function JoinDonePage({
  searchParams,
}: {
  searchParams: Promise<{ session_id?: string | string[] }>
}) {
  const { session_id: id } = await searchParams
  const session =
    process.env.STRIPE_SECRET_KEY && typeof id === 'string' && /^cs_\w+$/.test(id)
      ? await stripe().checkout.sessions.retrieve(id).catch(() => null)
      : null
  const done = session?.status === 'complete' && session.metadata?.kind === 'membership'

  return (
    <main className="mx-auto max-w-site px-section-x py-[clamp(36px,6vw,76px)] font-sans text-ink">
      <div className="flex max-w-[640px] flex-col gap-4 border-[3px] border-orange bg-orange-tint p-[26px] text-[17px] leading-[1.6] text-ink-mid">
        {done ? (
          <>
            <h1 className="text-[clamp(28px,6vw,42px)] leading-[1.05] tracking-[-0.03em] text-ink">
              You&apos;re signed up.
            </h1>
            <p>
              We&apos;ll call you to set a time to pick up your key at the{' '}
              {session.metadata?.gym} gym, {session.metadata?.gymAddress}. Bring your ID
              {session.metadata?.military === 'yes' && ' and your military ID'}.
            </p>
            {session.payment_status === 'unpaid' && (
              <p>Your bank payment can take about four business days to clear.</p>
            )}
            <p>We&apos;re emailing you a copy of the agreement you signed.</p>
            <a href={`tel:${session.metadata?.gymPhone}`} className="font-mono text-[15px] font-semibold text-ink">
              Questions? Call {session.metadata?.gymPhone}
            </a>
          </>
        ) : (
          <>
            <h1 className="text-[clamp(28px,6vw,42px)] leading-[1.05] tracking-[-0.03em] text-ink">
              We couldn&apos;t find that signup.
            </h1>
            <p>
              If you just paid, check your email for your agreement or{' '}
              <Link href="/contact" className="text-ink">call the gym</Link> before
              trying again. If you haven&apos;t paid,{' '}
              <Link href="/join" className="text-ink">start here</Link>.
            </p>
          </>
        )}
      </div>
    </main>
  )
}
