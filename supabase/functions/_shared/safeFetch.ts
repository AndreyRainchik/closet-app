// Fetch a user-supplied URL from an edge function without letting it reach private networks
// (SSRF): http(s) only, no private / loopback / link-local hosts, redirects followed manually
// and re-checked at every hop, and capped size and time.

export class FetchError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message)
  }
}

function ipv4Private(ip: string): boolean {
  const p = ip.split('.').map(Number)
  if (p.length !== 4 || p.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return false
  const [a, b] = p as [number, number, number, number]
  return (
    a === 0 || a === 10 || a === 127 || a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) || // CGNAT
    (a === 169 && b === 254) || // link-local, cloud metadata
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 192 && b === 0) ||
    (a === 198 && (b === 18 || b === 19))
  )
}

function ipv6Private(ip: string): boolean {
  const s = ip.toLowerCase().replace(/^\[|\]$/g, '')
  if (s === '::' || s === '::1') return true
  const mapped = s.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/)
  if (mapped) return ipv4Private(mapped[1]!)
  return /^(fc|fd|fe8|fe9|fea|feb|ff)/.test(s)
}

/** True if the host is a literal private address or an internal-looking name. */
export function isBlockedHost(host: string): boolean {
  const h = host.toLowerCase().replace(/\.$/, '')
  if (!h || h === 'localhost' || /\.(localhost|local|internal|lan|home|corp)$/.test(h) || !h.includes('.') && !h.includes(':')) {
    return true
  }
  if (/^\d+\.\d+\.\d+\.\d+$/.test(h)) return ipv4Private(h)
  if (h.includes(':')) return ipv6Private(h)
  return false
}

async function assertPublic(url: URL): Promise<void> {
  if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new FetchError('Only http(s) links are supported')
  if (url.username || url.password) throw new FetchError('Links with credentials are not supported')
  if (isBlockedHost(url.hostname)) throw new FetchError('That address is not a public website')
  // Best effort: also check what the name resolves to, where the runtime allows DNS lookups.
  if (/^[\d.]+$/.test(url.hostname) || url.hostname.includes(':')) return
  for (const type of ['A', 'AAAA'] as const) {
    let ips: string[] = []
    try {
      ips = await Deno.resolveDns(url.hostname, type)
    } catch {
      continue
    }
    if (ips.some((ip) => (type === 'A' ? ipv4Private(ip) : ipv6Private(ip)))) {
      throw new FetchError('That address is not a public website')
    }
  }
}

type Options = { accept: string; maxBytes: number; timeoutMs?: number; maxRedirects?: number }

export type Fetched = { url: string; contentType: string; body: Uint8Array }

const UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'

export async function safeFetch(input: string, opts: Options): Promise<Fetched> {
  let url = new URL(input)
  const deadline = AbortSignal.timeout(opts.timeoutMs ?? 12_000)
  for (let hop = 0; hop <= (opts.maxRedirects ?? 5); hop++) {
    await assertPublic(url)
    const res = await fetch(url, {
      redirect: 'manual',
      signal: deadline,
      headers: { 'User-Agent': UA, Accept: opts.accept, 'Accept-Language': 'en-US,en;q=0.9' },
    }).catch((e) => {
      throw new FetchError(e instanceof Error && e.name === 'TimeoutError' ? 'The site took too long to respond' : 'Could not reach the site')
    })
    if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
      await res.body?.cancel()
      url = new URL(res.headers.get('location')!, url)
      continue
    }
    if (!res.ok) {
      await res.body?.cancel()
      throw new FetchError(
        res.status === 403 || res.status === 429 || res.status === 503
          ? 'This site blocks automated requests'
          : `The site answered ${res.status}`,
        res.status,
      )
    }
    const declared = Number(res.headers.get('content-length') ?? 0)
    if (declared > opts.maxBytes) throw new FetchError('The file is too large')
    const reader = res.body!.getReader()
    const chunks: Uint8Array[] = []
    let size = 0
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.length
      if (size > opts.maxBytes) {
        await reader.cancel()
        throw new FetchError('The file is too large')
      }
      chunks.push(value)
    }
    const body = new Uint8Array(size)
    let offset = 0
    for (const c of chunks) {
      body.set(c, offset)
      offset += c.length
    }
    return { url: url.href, contentType: res.headers.get('content-type') ?? '', body }
  }
  throw new FetchError('Too many redirects')
}

/** Identify JPEG / PNG / WebP by magic bytes (content-type headers are unreliable). */
export function sniffImage(b: Uint8Array): { ext: 'jpg' | 'png' | 'webp'; mediaType: 'image/jpeg' | 'image/png' | 'image/webp' } | null {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { ext: 'jpg', mediaType: 'image/jpeg' }
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return { ext: 'png', mediaType: 'image/png' }
  const ascii = (from: number, to: number) => String.fromCharCode(...b.subarray(from, to))
  if (b.length > 12 && ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return { ext: 'webp', mediaType: 'image/webp' }
  return null
}
