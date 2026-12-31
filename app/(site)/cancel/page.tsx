import type { Metadata } from 'next'
import { CancelForm } from '@/components/cancel-form'
import type { SiteData } from '@/lib/types'
import { sanityFetch } from '@/sanity/lib/fetch'
import { SITE_QUERY } from '@/sanity/lib/queries'

export const metadata: Metadata = {
  title: 'Cancel a Membership | Workout 24/7',
  description: 'Cancel your Workout 24/7 membership in Wells or Osakis online or by phone.',
  alternates: { canonical: '/cancel' },
}

/**
 * Minnesota requires cancelling to be as easy as joining (325G.24, 325G.57).
 * Keep this short: no reason required, no offers to stay.
 */
export default async function CancelPage() {
  const { locations } = await sanityFetch<SiteData>({
    query: SITE_QUERY,
    tags: ['location', 'membershipPlan', 'siteSettings'],
  })
  return (
    <main className="font-sans text-ink">
      <section className="on-dark bg-ink text-white">
        <div className="mx-auto flex max-w-site flex-col gap-5 px-section-x py-[clamp(32px,6vw,68px)]">
          <h1 className="text-[clamp(36px,8vw,64px)] leading-[0.92] tracking-[-0.035em]">
            Cancel a membership<span className="text-orange">.</span>
          </h1>
          <p className="max-w-[52ch] text-lede leading-[1.5] text-ondark-100">
            You can cancel any time. There&apos;s no cancellation fee.
          </p>
        </div>
      </section>
      <section className="mx-auto max-w-site px-section-x py-[clamp(36px,6vw,76px)]">
        <div className="flex max-w-[640px] flex-col gap-6">
          <ul className="flex list-disc flex-col gap-2 pl-5 text-[17px] leading-[1.6] text-body">
            <li>
              <strong>Within three business days of signing:</strong> your membership
              ends and we refund everything you paid within ten days.
            </li>
            <li>
              <strong>After that:</strong> your membership and monthly payments run to
              the end of the term you&apos;re in, and it won&apos;t renew.
            </li>
            <li>
              <strong>Moved more than 60 miles away, or can&apos;t work out for a
              medical reason?</strong> Call us. With proof, we&apos;ll consider ending it sooner.
            </li>
          </ul>
          <CancelForm towns={locations.map((l) => l.name)} />
          <div className="font-mono text-[14px] leading-[1.7] text-body-soft">
            Or cancel by phone:{' '}
            {locations.map((loc, i) => (
              <span key={loc.slug}>
                {i > 0 && ' · '}
                <a href={`tel:${loc.phoneTel}`} className="whitespace-nowrap text-orange-dark no-underline hover:underline">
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
