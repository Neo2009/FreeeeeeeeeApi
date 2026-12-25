/**
 * Small stateful guards for the explicit LAN-admin deployment mode.
 *
 * The normal standalone console is loopback-only and needs neither rate
 * limiting nor a peer address check. fnOS's browser-entry deployment opens
 * that console on the LAN, so a failed login from another host must not be
 * allowed to hammer the high-entropy management key indefinitely.
 */

export function createLoginThrottle({
  maxFailures = 8,
  blockMs = 5 * 60_000,
  now = () => Date.now(),
  maxEntries = 1024,
} = {}) {
  if (!Number.isInteger(maxFailures) || maxFailures < 1) throw new TypeError('maxFailures must be a positive integer')
  if (!Number.isInteger(blockMs) || blockMs < 1) throw new TypeError('blockMs must be a positive integer')
  const records = new Map()

  return {
    /** Milliseconds remaining in a block, or 0 when the peer may try again. */
    blockedFor(peer) {
      const at = now()
      const row = records.get(peer)
      if (row === undefined) return 0
      if (row.blockedUntil > at) return row.blockedUntil - at
      if (row.blockedUntil !== 0) row.blockedUntil = 0
      return 0
    },
    /** Record a failed sign-in. Returns the remaining block in ms, or 0. */
    recordFailure(peer) {
      const at = now()
      let row = records.get(peer)
      if (row === undefined) {
        if (records.size >= maxEntries) {
          for (const [candidate, candidateRow] of records) {
            if (candidateRow.blockedUntil <= at) records.delete(candidate)
          }
          if (records.size >= maxEntries) records.delete(records.keys().next().value)
        }
        row = { failures: 0, blockedUntil: 0 }
        records.set(peer, row)
      }
      if (row.blockedUntil > at) return row.blockedUntil - at
      row.failures += 1
      if (row.failures >= maxFailures) {
        row.failures = 0
        row.blockedUntil = at + blockMs
        return blockMs
      }
      return 0
    },
    recordSuccess(peer) {
      records.delete(peer)
    },
  }
}
