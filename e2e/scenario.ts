/** What the end-to-end server and the tests that drive it agree on. */

export const E2E_PORT = 8100
export const E2E_URL = `http://127.0.0.1:${E2E_PORT}`
/** Where the web app's end-to-end tests serve the page that calls the e2e server. */
export const WEB_E2E_PORT = 8102
export const WEB_E2E_URL = `http://127.0.0.1:${WEB_E2E_PORT}`

// A `demo-` project runs only in the emulators and needs no Firebase project.
export const PROJECT_ID = 'demo-homeoremedica'
export const API_KEY = 'e2e-api-key'
export const AUTH_EMULATOR = '127.0.0.1:9099'
export const FIRESTORE_EMULATOR = '127.0.0.1:8086'

/** Questions each test client may ask a minute; tests ask from their own address. */
export const CHAT_LIMIT = 5

/** A question containing this streams its answer slowly enough to be stopped. */
export const SLOW = '[slow]'
/** A question containing this fails the first time it is asked and is answered after that. */
export const FAIL_ONCE = '[fail once]'
/** A compacted chat's summary begins with this, then lists the questions it condensed. */
export const SUMMARY_PREFIX = 'Earlier, the user asked:'

/** HomoeoLM-1 answers name books in prose and return no passage sources. */
export const SOURCES = [] as const

export function answerTo(question: string, previousQuestion: string | undefined, mode: 'fast' | 'deep' = 'fast'): string {
  const lead = previousQuestion ? `Following on from “${previousQuestion}”, the books` : 'The books'
  const modeNote = mode === 'deep' ? ' (deep review)' : ''
  const answer =
    `${lead}${modeNote} answer “${question}”: Kent's Repertory lists irritability under Nux vomica, ` +
    "and Boericke's Materia Medica notes Bryonia is worse from every motion."
  return question.includes(SLOW) ? `${answer} ${"Kent's Repertory goes on at length. ".repeat(40)}` : answer
}
