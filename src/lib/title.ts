import { useEffect } from 'react'
import { site } from '../data/site'

const NAME = site.profile.name

/**
 * "<page> · Aden Yadegar": the same titles scripts/route-pages.mjs writes
 * into each route's HTML for link previews, so a page keeps one name whether
 * it was opened directly or reached by clicking around.
 */
export function pageTitle(page?: string): string {
  return page ? `${page} · ${NAME}` : `${NAME} · Full-stack developer`
}

/**
 * The app is one page, so without this the browser tab (and the analytics)
 * would keep the title of whichever page the visitor opened first.
 */
export function useDocumentTitle(title: string) {
  useEffect(() => {
    document.title = title
  }, [title])
}
