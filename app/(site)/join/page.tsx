import type { Metadata } from 'next'
import { JoinForm } from '@/components/join-form'
import { type JoinData, todayCentral } from '@/lib/join'
import { signupConfig } from '@/lib/stripe'
import { sanityFetch } from '@/sanity/lib/fetch'
import { JOIN_QUERY } from '@/sanity/lib/queries'

export const metadata: Metadata = {
  title: 'Become a Member | Workout 24/7',
  description:
    'Sign up online for a 24-hour keycard membership at Workout 24/7 in Wells or Osakis, Minnesota. Sign, pay, then pick up your key at the gym.',
  alternates: { canonical: '/join' },
}

/**
 * Every "Become a member" button lands here. Links can fill in answers:
 * /join?gym=wells&plan=single&term=12
 */
export default async function JoinPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const [data, params] = await Promise.all([
    sanityFetch<JoinData>({
      query: JOIN_QUERY,
      tags: ['location', 'membershipPlan', 'siteSettings'],
    }),
    searchParams,
  ])
  // Only values that exist in the plan data are passed on.
  const plans = data.locations.flatMap((l) => l.plans)
  const initial = {
    gym: data.locations.find((l) => l.slug === params.gym)?.slug,
    plan: plans.find((p) => p.tier === params.plan)?.tier,
    term: plans.flatMap((p) => p.terms).find((t) => String(t.months) === params.term)?.months,
  }

  const config = signupConfig(data.locations.map((l) => l.slug))

  return (
    <main className="font-sans text-ink">
      <section className="on-dark bg-ink text-white">
        <div className="mx-auto flex max-w-site flex-col gap-5 px-section-x py-[clamp(32px,6vw,68px)]">
          <h1 className="text-[clamp(36px,8vw,64px)] leading-[0.92] tracking-[-0.035em]">
            Become a member<span className="text-orange">.</span>
          </h1>
          <p className="max-w-[48ch] text-lede leading-[1.5] text-ondark-100">
            {config
              ? "Fill this out, sign and pay. Then we'll call you to set a time to pick up your key."
              : "Online signup isn't open right now. Call your town's gym and we'll get you set up."}
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-site px-section-x py-[clamp(36px,6vw,76px)]">
        <div className="max-w-[640px]">
          {config && (
            <JoinForm
              {...data}
              today={todayCentral()}
              noticeEmail={config.noticeEmail}
              taxedGyms={data.locations.map((l) => l.slug).filter((s) => config.taxRate(s))}
              initial={initial}
            />
          )}
          <div className="mt-10 font-mono text-[14px] leading-[1.7] text-body-soft">
            {config ? 'Rather sign up by phone?' : 'Sign up by phone:'}{' '}
            {data.locations.map((loc, i) => (
              <span key={loc.slug}>
                {i > 0 && ' · '}
                <a
                  href={`tel:${loc.phoneTel}`}
                  className="whitespace-nowrap text-orange-dark no-underline hover:underline"
                >
                  {loc.name} {loc.phoneDisplay}
                </a>
              </span>
            ))}
          </div>
        </div>
      </section>
    </main>
  )
}
