/**
 * Copies a submission to Webcraft's CRM (webcraft-mail's lead form
 * "contact") so it shows in the inbox and the pipeline. It is sent from the
 * browser, because the CRM limits submissions per visitor IP, and it's best
 * effort: the email to the gym is what makes sure nothing is lost.
 */
const CRM_LEAD = 'https://mail.webcraftmn.com/api/lead'

export type CrmLead = {
  first_name: string
  last_name: string
  email?: string
  phone?: string
  town: string
  message: string
  /** Honeypot value, passed through so the CRM can drop bots too. */
  website: string
}

export function sendToCrm({ town, website, ...lead }: CrmLead) {
  const anon = document.cookie.match(/(?:^|; )wm_id=([^;]*)/)?.[1]
  fetch(CRM_LEAD, {
    method: 'POST',
    // text/plain keeps it a simple CORS request, like wm.js.
    headers: { 'Content-Type': 'text/plain' },
    keepalive: true,
    body: JSON.stringify({
      site: 'workout247', form: 'contact', ...lead,
      'custom:town': town, company: website,
      url: window.location.href, referrer: document.referrer,
      ...(anon ? { anon_id: decodeURIComponent(anon) } : {}),
    }),
  }).catch(() => {})
}
