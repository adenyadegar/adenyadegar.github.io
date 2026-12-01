import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'

/**
 * Privacy-friendly analytics with GoatCounter (https://www.goatcounter.com):
 * no cookies, no personal data, no consent banner needed.
 *
 * - Counts page views, keeping the hiring lens and filter in the path
 *   (/?for=backend), so opening a tailored link shows up as its own entry.
 * - Counts clicks on the links that matter: email, resume, GitHub, LinkedIn,
 *   and live sites.
 * - Counts a visit that came in through the site's old address as its own
 *   event, "visit: old link" (see ARRIVAL_KEY).
 * - Does nothing in development or tests, without a GoatCounter code, or for
 *   visitors who send Do Not Track or Global Privacy Control.
 */

type Count = { path: string; title?: string; event?: boolean }

declare global {
  interface Window {
    goatcounter?: { no_onload?: boolean; no_events?: boolean; count?: (vars: Count) => void }
  }
}

const SCRIPT = 'https://gc.zgo.at/count.js'

function optedOut(): boolean {
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean }
  return nav.doNotTrack === '1' || nav.globalPrivacyControl === true
}

let loading: Promise<void> | null = null

function load(code: string): Promise<void> {
  if (loading) return loading
  // Count only when told to: a single-page app has to send its own page views.
  window.goatcounter = { no_onload: true, no_events: true }
  loading = new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.async = true
    script.src = SCRIPT
    script.dataset.goatcounter = `https://${code}.goatcounter.com/count`
    script.onload = () => resolve()
    script.onerror = () => reject(new Error('GoatCounter did not load'))
    document.head.appendChild(script)
  })
  return loading
}

function send(vars: Count) {
  // The title is read once the script has loaded, a moment later, so a page
  // that sets its own title on navigation has already done so.
  loading?.then(() => window.goatcounter?.count?.({ ...vars, title: vars.title ?? document.title })).catch(() => {})
}

/**
 * Set by the redirect in index.html when a visitor followed the site's old
 * address (adenyadegar.github.io/personal-project-portfolio/...), which is on
 * resumes and job applications sent before the site moved.
 */
export const ARRIVAL_KEY = 'arrived-via'

/** Read and clear the note, so a visit through the old link counts once. */
export function takeArrival(storage: Pick<Storage, 'getItem' | 'removeItem'> | null): string | null {
  if (!storage) return null
  try {
    const via = storage.getItem(ARRIVAL_KEY)
    if (via) storage.removeItem(ARRIVAL_KEY)
    return via
  } catch {
    return null
  }
}

function sessionStore(): Storage | null {
  try {
    return window.sessionStorage
  } catch {
    return null
  }
}

/** Which kind of link was clicked, or null for ones not worth counting. */
export function clickName(href: string, host: string): string | null {
  if (href.startsWith('mailto:')) return 'click: email'
  if (/\.pdf($|\?)/.test(href)) return 'click: resume'
  if (!/^https?:\/\//.test(href)) return null
  const url = new URL(href)
  if (url.host === host) return null
  if (url.host === 'github.com') {
    // github.com/<user> is the profile; anything deeper is a repository.
    return url.pathname.split('/').filter(Boolean).length === 1 ? 'click: github profile' : 'click: github'
  }
  if (url.host.endsWith('linkedin.com')) return 'click: linkedin'
  return `click: ${url.host}`
}

/** The path to record: the route, plus the hiring lens and filter when present. */
export function viewPath(pathname: string, search: string): string {
  const params = new URLSearchParams(search)
  const kept = new URLSearchParams()
  for (const key of ['for', 'type']) {
    const value = params.get(key)
    if (value) kept.set(key, value)
  }
  const query = kept.toString()
  return query ? `${pathname}?${query}` : pathname
}

export function useAnalytics(code: string | null) {
  const { pathname, search } = useLocation()
  const enabled = Boolean(code) && import.meta.env.PROD && typeof window !== 'undefined' && !optedOut()

  useEffect(() => {
    if (!enabled || !code) return
    load(code)
    send({ path: viewPath(pathname, search) })
    if (takeArrival(sessionStore()) === 'old-link') {
      send({ path: 'visit: old link', title: 'Came in through the old /personal-project-portfolio/ address', event: true })
    }
  }, [enabled, code, pathname, search])

  useEffect(() => {
    if (!enabled) return
    const onClick = (event: MouseEvent) => {
      const link = (event.target as Element | null)?.closest?.('a')
      const href = link?.getAttribute('href')
      if (!link || !href) return
      const name = clickName(href, window.location.host)
      if (name) send({ path: name, title: link.textContent?.trim().slice(0, 80) || name, event: true })
    }
    document.addEventListener('click', onClick)
    return () => document.removeEventListener('click', onClick)
  }, [enabled])
}
