import { assertEquals } from 'jsr:@std/assert@1'
import { isBlockedHost, sniffImage } from './safeFetch.ts'

Deno.test('blocks private, loopback, link-local and internal hosts', () => {
  for (const h of [
    'localhost', 'api.localhost', 'printer.local', 'db.internal', 'intranet',
    '127.0.0.1', '10.1.2.3', '172.16.0.1', '172.31.255.255', '192.168.1.1', '169.254.169.254',
    '100.64.0.1', '0.0.0.0', '::1', '[::1]', 'fd00::1', 'fe80::1', '::ffff:10.0.0.1',
  ]) {
    assertEquals(isBlockedHost(h), true, h)
  }
})

Deno.test('allows public hosts and addresses', () => {
  for (const h of ['www.quince.com', 'shop.example.co.uk', '8.8.8.8', '172.32.0.1', '2606:4700::1111']) {
    assertEquals(isBlockedHost(h), false, h)
  }
})

Deno.test('sniffImage recognizes JPEG, PNG, WebP and rejects others', () => {
  assertEquals(sniffImage(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))?.ext, 'jpg')
  assertEquals(sniffImage(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d]))?.ext, 'png')
  const webp = new TextEncoder().encode('RIFF\0\0\0\0WEBPVP8 ')
  assertEquals(sniffImage(webp)?.ext, 'webp')
  const avif = new Uint8Array([0, 0, 0, 0x1c, ...new TextEncoder().encode('ftypavif')])
  assertEquals(sniffImage(avif), null)
})
