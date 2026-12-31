import { type NextRequest, NextResponse } from 'next/server'
import { Resend } from 'resend'
import type Stripe from 'stripe'
import { agreementBlocks, type AgreementTerms, termEnd, usDate } from '@/lib/agreement'
import { money } from '@/lib/format'
import { noticeEmails, stripe } from '@/lib/stripe'
import { sanityFetch } from '@/sanity/lib/fetch'
import { CONTACT_RECIPIENT_QUERY } from '@/sanity/lib/queries'

const esc = (s: string) =>
  s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)

type Meta = Record<string, string>

function agreementHtml(m: Meta): string {
  const terms: AgreementTerms = {
    gym: m.gym,
    gymAddress: m.gymAddress,
    gymPhone: m.gymPhone,
    noticeEmail: m.noticeEmail,
    planLabel: m.plan,
    months: Number(m.months),
    startDate: m.startDate,
    monthlyCents: Number(m.monthlyCents),
    joiningFeeCents: Number(m.joiningFeeCents),
    taxed: m.taxed === 'yes',
  }
  const signed = new Date(m.signedAt).toLocaleString('en-US', {
    timeZone: 'America/Chicago',
    dateStyle: 'long',
    timeStyle: 'short',
  })
  const blocks = agreementBlocks(terms)
    .map((b) => {
      const style = b.notice ? 'font-size:14pt;font-weight:bold' : 'font-size:11pt'
      return (
        (b.heading ? `<h3 style="font-size:14pt;margin:20px 0 6px">${esc(b.heading)}</h3>` : '') +
        b.paragraphs.map((p) => `<p style="${style};margin:0 0 10px">${esc(p)}</p>`).join('')
      )
    })
    .join('')
  return `<div style="border:2px solid #111;padding:20px">${blocks}
<p style="font-size:11pt;margin-top:24px"><strong>Member:</strong> ${esc(m.name)}, ${esc(m.address)}, ${esc(m.cityStateZip)}, ${esc(m.phone)}<br>
<strong>Signed electronically by:</strong> ${esc(m.signature)} (initials ${esc(m.initials)})<br>
<strong>Date signed:</strong> ${esc(signed)} Central<br>
<span style="color:#555">Agreement version ${esc(m.agreementVersion)}, signed from IP ${esc(m.signedIp)}</span></p></div>`
}

const page = (inner: string) =>
  `<div style="font-family:Arial,sans-serif;max-width:680px;color:#111;line-height:1.5">${inner}</div>`

/**
 * Stripe calls this when a signup is paid. It emails the gym the
 * application and the member their signed copy. Any failure answers 500 so
 * Stripe retries; the idempotency keys stop a retry sending twice.
 */
export async function POST(req: NextRequest) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET
  const apiKey = process.env.RESEND_API_KEY
  const fromAddress = process.env.CONTACT_FROM_EMAIL
  if (!secret || !process.env.STRIPE_SECRET_KEY || !apiKey || !fromAddress) {
    console.error('[stripe] Webhook called but settings are missing.')
    return NextResponse.json({ error: 'Not configured.' }, { status: 503 })
  }

  let event: Stripe.Event
  try {
    event = await stripe().webhooks.constructEventAsync(
      await req.text(),
      req.headers.get('stripe-signature') ?? '',
      secret,
    )
  } catch {
    return NextResponse.json({ error: 'Bad signature.' }, { status: 400 })
  }

  if (
    event.type !== 'checkout.session.completed' &&
    event.type !== 'checkout.session.async_payment_succeeded' &&
    event.type !== 'checkout.session.async_payment_failed'
  ) {
    return NextResponse.json({ ok: true })
  }
  const session = event.data.object
  const m = (session.metadata ?? {}) as Meta
  if (m.kind !== 'membership') return NextResponse.json({ ok: true })

  const recipient = await sanityFetch<{ contactEmail?: string } | null>({
    query: CONTACT_RECIPIENT_QUERY,
    params: { town: m.gym },
    revalidate: 300,
  })
  const gymEmail = recipient?.contactEmail ?? process.env.CONTACT_FALLBACK_EMAIL
  if (!gymEmail) {
    console.error(`[stripe] No recipient for "${m.gym}".`)
    return NextResponse.json({ error: 'No recipient.' }, { status: 500 })
  }

  const resend = new Resend(apiKey)
  const from = `Workout 24/7 <${fromAddress}>`
  const send = async (
    key: string,
    mail: { to: string; replyTo: string | string[]; subject: string; html: string },
  ) => {
    const { error } = await resend.emails.send(
      { from, ...mail, subject: mail.subject.replace(/[\r\n]+/g, ' ') },
      { idempotencyKey: `${session.id}-${key}` },
    )
    if (error) throw new Error(`${key}: ${error.message}`)
  }

  try {
    if (event.type === 'checkout.session.async_payment_succeeded') {
      await send('cleared', {
        to: gymEmail,
        replyTo: m.email,
        subject: `[${m.gym}] Bank payment cleared: ${m.name}`,
        html: page(`<p>${esc(m.name)}'s first bank payment went through. If they don't have their key yet, call them at ${esc(m.phone)}.</p>`),
      })
      return NextResponse.json({ ok: true })
    }
    if (event.type === 'checkout.session.async_payment_failed') {
      await send('failed-gym', {
        to: gymEmail,
        replyTo: m.email,
        subject: `[${m.gym}] Bank payment FAILED: ${m.name}`,
        html: page(`<p>${esc(m.name)}'s first bank payment did not go through. Call them at ${esc(m.phone)}. Hold their key, or turn it off if they already have it.</p>`),
      })
      await send('failed-member', {
        to: m.email,
        replyTo: noticeEmails(),
        subject: "Your Workout 24/7 payment didn't go through",
        html: page(`<p>Hi ${esc(m.name)},</p><p>Your bank turned down the first payment for your ${esc(m.gym)} membership. Call us at ${esc(m.gymPhone)} and we'll sort it out.</p>`),
      })
      return NextResponse.json({ ok: true })
    }

    const pending = session.payment_status === 'unpaid'
    const tax = m.taxed === 'yes' ? ' plus sales tax' : ''
    const monthly = `${money(Number(m.monthlyCents) / 100)}${tax}`
    const rows: [string, string][] = [
      ['Payment', pending ? 'Bank payment started. It can take about 4 business days to clear.' : 'Paid'],
      [pending ? 'Amount' : 'Paid today', session.amount_total == null ? 'See Stripe' : money(session.amount_total / 100)],
      ['Membership', `${m.plan}, ${m.months} months`],
      ['First term', `${usDate(m.startDate)} to ${usDate(termEnd(m.startDate, Number(m.months)))}`],
      ['Monthly rate', monthly],
      ['Military discount', m.military === 'yes' ? 'Yes, already taken off. Check their ID.' : 'No'],
      ['Name', m.name],
      ['Address', `${m.address}, ${m.cityStateZip}`],
      ['Phone', m.phone],
      ['Email', m.email],
      ...(m.others ? [['Also on the membership', m.others] as [string, string]] : []),
    ]
    const copy = agreementHtml(m)
    await send('gym', {
      to: gymEmail,
      replyTo: m.email,
      subject: `[${m.gym}] New member${pending ? ' (payment pending)' : ''}: ${m.name}`,
      html: page(
        `<h2>New ${esc(m.gym)} member</h2><p>${pending ? "They signed online, but their bank payment hasn't cleared yet. We'll email you again when it clears or fails, usually within about 4 business days." : 'They signed and paid online. Call them to hand over their key.'}</p>
<table cellpadding="6">${rows.map(([k, v]) => `<tr><td valign="top"><strong>${esc(k)}</strong></td><td>${esc(v)}</td></tr>`).join('')}</table>
<h2>Signed agreement</h2>${copy}`,
      ),
    })
    await send('member', {
      to: m.email,
      replyTo: noticeEmails(),
      subject: 'Your Workout 24/7 membership agreement',
      html: page(
        `<p>Hi ${esc(m.name)},</p>
<p>Welcome to Workout 24/7 in ${esc(m.gym)}. We'll call you at ${esc(m.phone)} to set a time to pick up your key at ${esc(m.gymAddress)}. Bring your ID${m.military === 'yes' ? ' and your military ID' : ''}.</p>
<p><strong>What you agreed to:</strong> ${esc(m.plan)} membership, ${esc(m.months)}-month term starting ${usDate(m.startDate)}, ${esc(monthly)} a month. It renews for another ${esc(m.months)} months at the end of each term until you tell us to stop.</p>
<p><strong>To cancel:</strong> use <a href="https://workout247fitness.com/cancel">workout247fitness.com/cancel</a>, call ${esc(m.gymPhone)}, or reply to this email. Within three business days of signing you get everything back. After that, your membership ends when the term you're in is up.</p>
${pending ? '<p>Your bank payment can take about four business days to clear.</p>' : ''}
<p>Keep this email. Your signed agreement is below.</p>${copy}`,
      ),
    })
  } catch (err) {
    console.error('[stripe] Email failed, Stripe will retry:', err)
    return NextResponse.json({ error: 'Email failed.' }, { status: 500 })
  }
  return NextResponse.json({ ok: true })
}
