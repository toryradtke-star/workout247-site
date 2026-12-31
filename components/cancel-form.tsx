'use client'

import { useState } from 'react'

const FIELD =
  'border-2 border-ink bg-white px-[14px] py-[13px] font-sans text-[17px] font-normal text-ink'
const LABEL = 'flex flex-col gap-[6px] text-[15px] font-bold'

/** Emails a cancellation notice to the gym through /api/contact. */
export function CancelForm({ towns }: { towns: string[] }) {
  const [status, setStatus] = useState<'idle' | 'pending' | 'sent'>('idle')
  const [error, setError] = useState<string | null>(null)
  const [sentAt, setSentAt] = useState('')

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = Object.fromEntries(new FormData(event.currentTarget))
    setStatus('pending')
    setError(null)
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...data,
          kind: 'cancel',
          message: 'I am giving notice that I want to cancel my Workout 24/7 membership.',
        }),
      })
      if (!res.ok) throw new Error((await res.json().catch(() => null))?.error)
      setSentAt(new Date().toLocaleString('en-US', { dateStyle: 'long', timeStyle: 'short' }))
      setStatus('sent')
    } catch (err) {
      setError((err instanceof Error && err.message) || 'That did not go through.')
      setStatus('idle')
    }
  }

  if (status === 'sent') {
    return (
      <div role="status" className="flex flex-col gap-3 border-[3px] border-orange bg-orange-tint p-[26px]">
        <h2 className="text-[26px] leading-[1.05] tracking-[-0.02em]">We got your notice.</h2>
        <p className="text-[17px] leading-[1.6] text-ink-mid">
          Sent {sentAt}. Take a screenshot for your records. We&apos;ll contact you to
          confirm the date your membership ends.
        </p>
      </div>
    )
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <label className={LABEL}>
        Name on the membership
        <input name="name" required maxLength={100} autoComplete="name" className={FIELD} />
      </label>
      <label className={LABEL}>
        Phone or email
        <input name="contact" required maxLength={200} className={FIELD} />
      </label>
      <label className={LABEL}>
        Which gym
        <select name="location" required defaultValue="" className={FIELD}>
          <option value="" disabled>Pick one</option>
          {towns.map((t) => <option key={t}>{t}</option>)}
        </select>
      </label>
      <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>
          Website
          <input type="text" name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      {error && (
        <p role="alert" className="border-l-[3px] border-orange bg-orange-tint px-[14px] py-3 text-[16px] leading-[1.5]">
          {error} Please try again, or call the gym in your town.
        </p>
      )}
      <button
        type="submit"
        disabled={status === 'pending'}
        className="cursor-pointer self-start bg-ink px-[22px] py-[17px] text-[17px] font-extrabold text-white hover:bg-orange hover:text-ink disabled:cursor-wait disabled:opacity-70"
      >
        {status === 'pending' ? 'Sending…' : 'Cancel my membership'}
      </button>
    </form>
  )
}
