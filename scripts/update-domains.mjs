// scripts/update-domains.mjs
//
// Refreshes lib/data/disposable-domains.json from the disposable/disposable-email-domains
// project. Runs as `prebuild`, so every deploy picks up the latest list.
//
// Uses the generic list, NOT the "strict" one (which also lists outlook.com,
// hotmail.com and similar). A failed or suspicious download never breaks the
// build: the committed copy is kept and the script exits 0. It exits 1 only
// when there is no usable list at all.

import fs from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { validateDomainList } from './lib/validate-domain-list.mjs'

export const DOMAINS_URL = 'https://raw.githubusercontent.com/disposable/disposable-email-domains/master/domains.json'
const TIMEOUT_MS = 30_000

/**
 * @param {{ outputFile?: string, fetchImpl?: typeof fetch, log?: Pick<Console, 'log' | 'warn' | 'error'> }} [options]
 * @returns {Promise<number>} Process exit code.
 */
export async function updateDomains({
  outputFile = path.resolve('lib', 'data', 'disposable-domains.json'),
  fetchImpl = fetch,
  log = console,
} = {}) {
  const committedCount = await countCommitted(outputFile)

  try {
    const response = await fetchImpl(DOMAINS_URL, { signal: AbortSignal.timeout(TIMEOUT_MS) })
    if (!response.ok) throw new Error(`download failed with status ${response.status}`)

    const body = await response.text()
    const result = validateDomainList(JSON.parse(body), committedCount)
    if (!result.ok) throw new Error(result.error)

    // Keep upstream's bytes so the committed file diffs cleanly against it.
    // Write beside the target, then rename: a crash never leaves a half-written list.
    const tempFile = `${outputFile}.${process.pid}.tmp`
    await fs.mkdir(path.dirname(outputFile), { recursive: true })
    await fs.writeFile(tempFile, body, 'utf8')
    await fs.rename(tempFile, outputFile)
    log.log(`Disposable domains list updated (${result.domains.length} entries).`)
    return 0
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error)
    if (committedCount > 0) {
      log.warn(`Could not refresh the disposable domains list (${reason}); keeping the committed copy (${committedCount} entries).`)
      return 0
    }
    log.error(`Could not refresh the disposable domains list (${reason}) and no usable copy exists at ${outputFile}.`)
    return 1
  }
}

/**
 * Entries in the list on disk, or 0 when it is missing or unreadable.
 *
 * @param {string} file
 * @returns {Promise<number>}
 */
async function countCommitted(file) {
  try {
    const list = JSON.parse(await fs.readFile(file, 'utf8'))
    return Array.isArray(list) ? list.length : 0
  } catch {
    return 0
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await updateDomains()
}
