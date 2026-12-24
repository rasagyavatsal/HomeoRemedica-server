// The web and Android apps keep their own copies of src/contracts.ts. When they are checked out
// beside this repository, these tests fail until a contract change reaches them too.
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { expect, it } from 'vitest'

const CONTRACTS = fileURLToPath(new URL('../src/contracts.ts', import.meta.url))
const WEB_CONTRACTS = fileURLToPath(new URL('../../homeoremedica-web/src/web/contracts.ts', import.meta.url))
const ANDROID_SOURCES = fileURLToPath(new URL('../../homeoremedica-android/app/src/main/java', import.meta.url))

function kotlinFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? kotlinFiles(join(dir, entry.name)) : entry.name.endsWith('.kt') ? [join(dir, entry.name)] : [],
  )
}

it.skipIf(!existsSync(WEB_CONTRACTS))(
  'homeoremedica-web has the same contracts; run `npm run contracts` there and commit it',
  () => {
    expect(readFileSync(WEB_CONTRACTS, 'utf8')).toBe(readFileSync(CONTRACTS, 'utf8'))
  },
)

it.skipIf(!existsSync(ANDROID_SOURCES))('homeoremedica-android has every value of each enum it mirrors', () => {
  const serialNames = new Set(
    kotlinFiles(ANDROID_SOURCES).flatMap((file) =>
      [...readFileSync(file, 'utf8').matchAll(/@SerialName\("([^"]+)"\)/g)].map((match) => match[1]),
    ),
  )
  const enums = [...readFileSync(CONTRACTS, 'utf8').matchAll(/z\.enum\(\[([^\]]*)\]/g)].map((match) =>
    [...(match[1] ?? '').matchAll(/'([^']+)'/g)].map((value) => value[1] ?? ''),
  )
  // An enum is mirrored when Android names any of its values.
  const missing = enums.filter((values) => values.some((value) => serialNames.has(value)))
    .flatMap((values) => values.filter((value) => !serialNames.has(value)))
  expect(missing, 'add these as @SerialName values in homeoremedica-android').toEqual([])
})
