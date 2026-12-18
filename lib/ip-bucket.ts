// lib/ip-bucket.ts

import { isIP } from 'node:net'

/** True for a literal IPv4 or IPv6 address (no brackets, ports or zone ids). */
export function isIpAddress(value: string): boolean {
  return isIP(value) !== 0
}

/**
 * Rate-limit bucket for a client address.
 *
 * An IPv6 subscriber is usually handed a whole /64 and can rotate through
 * billions of addresses in it, so per-address limits are meaningless there;
 * the /64 is what identifies one network. IPv4-mapped IPv6 (`::ffff:1.2.3.4`)
 * is the IPv4 client, so it shares that client's bucket. IPv4 and non-IP
 * placeholders such as 'local' or 'unknown' pass through unchanged.
 */
export function ipBucket(ip: string): string {
  const value = ip.trim().toLowerCase()
  if (isIP(value) !== 6) return value

  const mapped = /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/.exec(value)
  if (mapped && isIP(mapped[1]) === 4) return mapped[1]

  return `${expandIpv6(value).slice(0, 4).join(':')}::/64`
}

/** Eight 16-bit groups, without leading zeros, for a valid IPv6 literal. */
function expandIpv6(ip: string): string[] {
  let address = ip
  // A trailing dotted quad (e.g. ::1.2.3.4) stands for the last two groups.
  const dotted = /(\d{1,3}(?:\.\d{1,3}){3})$/.exec(address)
  if (dotted) {
    const [a, b, c, d] = dotted[1].split('.').map(Number)
    address = address.slice(0, -dotted[1].length) + `${((a << 8) | b).toString(16)}:${((c << 8) | d).toString(16)}`
  }

  const [head, tail] = address.split('::')
  const headGroups = head ? head.split(':') : []
  const tailGroups = tail ? tail.split(':') : []
  const fill = tail === undefined ? [] : Array(8 - headGroups.length - tailGroups.length).fill('0')
  return [...headGroups, ...fill, ...tailGroups].map((group) => parseInt(group, 16).toString(16))
}
