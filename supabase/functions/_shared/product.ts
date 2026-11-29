// Read product details from a product page's HTML: JSON-LD (schema.org Product) first,
// Open Graph / product meta tags as fallback. Pure and regex-based (no DOM in the edge runtime).

export type Product = {
  name: string | null
  brand: string | null
  description: string | null
  color: string | null
  material: string | null
  price: number | null
  currency: string | null
  /** Absolute image URLs, best first. */
  images: string[]
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }

export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === '#') {
      const code = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)
      return Number.isFinite(code) ? String.fromCodePoint(code) : m
    }
    return ENTITIES[e.toLowerCase()] ?? m
  })
}

const text = (v: unknown): string | null => {
  if (typeof v === 'string') {
    const t = decodeEntities(v).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
    return t || null
  }
  if (typeof v === 'number') return String(v)
  if (Array.isArray(v)) return text(v[0])
  if (v && typeof v === 'object' && 'name' in v) return text((v as { name: unknown }).name)
  return null
}

const num = (v: unknown): number | null => {
  const n = typeof v === 'number' ? v : typeof v === 'string' ? Number(v.replace(/[^0-9.]/g, '')) : NaN
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : null
}

function absolute(url: string, base: string): string | null {
  try {
    const u = new URL(decodeEntities(url.trim()), base)
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : null
  } catch {
    return null
  }
}

function imageUrls(v: unknown): string[] {
  if (typeof v === 'string') return [v]
  if (Array.isArray(v)) return v.flatMap(imageUrls)
  if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>
    return imageUrls(o.contentUrl ?? o.url)
  }
  return []
}

function hasType(node: Record<string, unknown>, type: string): boolean {
  const t = node['@type']
  return t === type || (Array.isArray(t) && t.includes(type))
}

/** Every object in a parsed JSON-LD document (walks arrays, @graph and nested values). */
function* walk(v: unknown): Generator<Record<string, unknown>> {
  if (Array.isArray(v)) for (const x of v) yield* walk(x)
  else if (v && typeof v === 'object') {
    yield v as Record<string, unknown>
    for (const x of Object.values(v)) if (x && typeof x === 'object') yield* walk(x)
  }
}

function priceOf(offers: unknown): { price: number | null; currency: string | null } {
  for (const o of walk(offers)) {
    const spec = o.priceSpecification as Record<string, unknown> | undefined
    const price = num(o.price ?? o.lowPrice ?? spec?.price)
    if (price) return { price, currency: text(o.priceCurrency ?? spec?.priceCurrency) }
  }
  return { price: null, currency: null }
}

function fromJsonLd(html: string): Partial<Product> & { images?: string[] } {
  const scripts = html.matchAll(/<script\b[^>]*type\s*=\s*["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi)
  for (const [, body] of scripts) {
    let doc: unknown
    try {
      doc = JSON.parse(body!.trim())
    } catch {
      continue
    }
    for (const node of walk(doc)) {
      if (!hasType(node, 'Product') && !hasType(node, 'ProductGroup')) continue
      // ProductGroup (e.g. Shopify variants): fall back to the first variant for offers/images.
      const variant = [...walk(node.hasVariant)].find((n) => hasType(n, 'Product'))
      const { price, currency } = priceOf(node.offers ?? variant?.offers)
      return {
        name: text(node.name),
        brand: text(node.brand),
        description: text(node.description),
        color: text(node.color ?? variant?.color),
        material: text(node.material ?? variant?.material),
        price,
        currency,
        images: imageUrls(node.image ?? variant?.image),
      }
    }
  }
  return {}
}

function metaTags(html: string): Map<string, string> {
  const map = new Map<string, string>()
  for (const [tag] of html.matchAll(/<meta\b[^>]*>/gi)) {
    const attrs: Record<string, string> = {}
    for (const m of tag.matchAll(/([a-zA-Z:_-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
      attrs[m[1]!.toLowerCase()] = m[2] ?? m[3] ?? ''
    }
    const key = (attrs.property ?? attrs.name ?? attrs.itemprop)?.toLowerCase()
    if (key && attrs.content && !map.has(key)) map.set(key, attrs.content)
  }
  return map
}

/** "Organic Crew | White | Everlane" → "Organic Crew | White" when the last part is the site name. */
export function stripSiteSuffix(title: string | null, siteName: string | null): string | null {
  if (!title) return null
  const parts = title.split(/\s+[|–—]\s+/)
  if (parts.length < 2) return title
  const last = parts.at(-1)!.toLowerCase()
  const site = siteName?.toLowerCase() ?? ''
  const looksLikeSite = (site && (last.includes(site) || site.includes(last))) || parts.length === 2
  return looksLikeSite ? parts.slice(0, -1).join(' | ') : title
}

export function extractProduct(html: string, pageUrl: string): Product {
  const ld = fromJsonLd(html)
  const meta = metaTags(html)
  const m = (...keys: string[]) => keys.map((k) => meta.get(k)).find(Boolean) ?? null
  const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? null

  const images = [
    ...(ld.images ?? []),
    ...[m('og:image:secure_url'), m('og:image'), m('twitter:image'), m('image')].filter((x): x is string => Boolean(x)),
  ]
    .map((u) => absolute(u, pageUrl))
    .filter((u): u is string => Boolean(u))

  return {
    // Page titles usually end with the shop name; JSON-LD names don't.
    name: ld.name ?? stripSiteSuffix(text(m('og:title', 'twitter:title')) ?? text(title), text(m('og:site_name'))),
    brand: ld.brand ?? text(m('product:brand', 'og:brand', 'brand', 'og:site_name')),
    description: ld.description ?? text(m('og:description', 'description')),
    color: ld.color ?? text(m('product:color')),
    material: ld.material ?? text(m('product:material')),
    price: ld.price ?? num(m('product:price:amount', 'og:price:amount')),
    currency: ld.currency ?? text(m('product:price:currency', 'og:price:currency')),
    images: [...new Set(images)],
  }
}
