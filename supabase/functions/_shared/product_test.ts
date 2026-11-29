import { assertEquals } from 'jsr:@std/assert@1'
import { decodeEntities, extractProduct, stripSiteSuffix } from './product.ts'

const page = 'https://shop.example.com/products/chino?variant=1'

Deno.test('JSON-LD Product: brand object, offers array, image list', () => {
  const html = `<html><head>
    <script type="application/ld+json">{"@context":"https://schema.org","@type":"BreadcrumbList"}</script>
    <script type="application/ld+json">
      {"@context":"https://schema.org","@type":"Product","name":"Organic Cotton Chino &amp; Belt",
       "brand":{"@type":"Brand","name":"Quince"},"color":"Navy","material":"100% organic cotton",
       "description":"<p>Soft, <b>breathable</b> chino.</p>",
       "image":["/cdn/chino-1.jpg",{"@type":"ImageObject","url":"https://cdn.example.com/chino-2.jpg"}],
       "offers":[{"@type":"Offer","price":"49.90","priceCurrency":"USD"}]}
    </script></head></html>`
  const p = extractProduct(html, page)
  assertEquals(p.name, 'Organic Cotton Chino & Belt')
  assertEquals(p.brand, 'Quince')
  assertEquals(p.color, 'Navy')
  assertEquals(p.material, '100% organic cotton')
  assertEquals(p.description, 'Soft, breathable chino.')
  assertEquals(p.price, 49.9)
  assertEquals(p.currency, 'USD')
  assertEquals(p.images, ['https://shop.example.com/cdn/chino-1.jpg', 'https://cdn.example.com/chino-2.jpg'])
})

Deno.test('JSON-LD in @graph, and ProductGroup falls back to first variant', () => {
  const html = `<script type="application/ld+json">{"@graph":[{"@type":"WebPage"},
    {"@type":"ProductGroup","name":"Merino Crew","brand":"Uniqlo",
     "hasVariant":[{"@type":"Product","color":"Gray","image":"//img.example.com/crew.jpg",
       "offers":{"@type":"Offer","priceSpecification":{"price":39,"priceCurrency":"EUR"}}}]}]}</script>`
  const p = extractProduct(html, page)
  assertEquals(p.name, 'Merino Crew')
  assertEquals(p.brand, 'Uniqlo')
  assertEquals(p.color, 'Gray')
  assertEquals(p.price, 39)
  assertEquals(p.currency, 'EUR')
  assertEquals(p.images, ['https://img.example.com/crew.jpg'])
})

Deno.test('Open Graph fallback, attributes in any order, broken JSON-LD skipped', () => {
  const html = `<title>Rain Shell | Store</title>
    <script type="application/ld+json">{ not json </script>
    <meta content="https://cdn.example.com/shell.webp" property="og:image">
    <meta property='og:title' content='Packable Rain Shell'>
    <meta property="product:price:amount" content="$120.00">
    <meta property="product:price:currency" content="USD">
    <meta name="description" content="Waterproof &#x26; breathable.">`
  const p = extractProduct(html, page)
  assertEquals(p.name, 'Packable Rain Shell')
  assertEquals(p.description, 'Waterproof & breathable.')
  assertEquals(p.price, 120)
  assertEquals(p.images, ['https://cdn.example.com/shell.webp'])
})

Deno.test('no product data: title only, no images; non-http image URLs dropped', () => {
  const p = extractProduct('<title>Home</title><meta property="og:image" content="javascript:alert(1)">', page)
  assertEquals(p.name, 'Home')
  assertEquals(p.images, [])
  assertEquals(p.price, null)
})

Deno.test('decodeEntities', () => {
  assertEquals(decodeEntities('a &amp; b &#39;c&#39; &#x2014; &bogus;'), "a & b 'c' — &bogus;")
})

Deno.test('Open Graph title loses the shop suffix; site name is the brand fallback', () => {
  const html = `<meta property="og:title" content="Mens Easy Care Slim-Fit Shirt | UNIQLO US">
    <meta property="og:site_name" content="UNIQLO US"><meta property="og:image" content="https://i.example.com/a.jpg">`
  const p = extractProduct(html, page)
  assertEquals(p.name, 'Mens Easy Care Slim-Fit Shirt')
  assertEquals(p.brand, 'UNIQLO US')
})

Deno.test('stripSiteSuffix keeps meaningful parts', () => {
  assertEquals(stripSiteSuffix('The Organic Crew | White | Everlane', 'Everlane'), 'The Organic Crew | White')
  assertEquals(stripSiteSuffix('The Organic Crew | White | Sale', 'Everlane'), 'The Organic Crew | White | Sale')
  assertEquals(stripSiteSuffix('Rain Shell – Patagonia', null), 'Rain Shell')
  assertEquals(stripSiteSuffix('Plain title', 'Shop'), 'Plain title')
})
