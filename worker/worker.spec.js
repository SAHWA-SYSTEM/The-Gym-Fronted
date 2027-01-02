import { afterEach, expect, it, vi } from 'vitest'
import worker from './index.js'

const env = { SERVIDOR: 'https://servidor.test', ASSETS: { fetch: vi.fn(async () => new Response('pagina')) } }
afterEach(() => vi.unstubAllGlobals())

it('reenvía /api con sus datos y no deja fingir la IP', async () => {
  const f = vi.fn(async () => new Response('{}', { headers: { 'Set-Cookie': 'a=1; Path=/api' } }))
  vi.stubGlobal('fetch', f)
  await worker.fetch(new Request('https://pagina.test/api/auth/perfil?x=1', { headers: { Authorization: 'Bearer m', 'x-reenvio-ip': '6.6.6.6', 'cf-connecting-ip': '201.1.1.1' } }), env)
  const [url, op] = f.mock.calls[0]
  expect(String(url)).toBe('https://servidor.test/api/auth/perfil?x=1')
  expect(op.headers.get('x-reenvio-ip')).toBe('201.1.1.1')
  expect(op.headers.get('authorization')).toBe('Bearer m')
})

it('una ruta con doble barra no puede mandar la sesión a otro sitio', async () => {
  const f = vi.fn(async () => new Response('{}'))
  vi.stubGlobal('fetch', f)
  await worker.fetch(new Request('https://pagina.test/api//malo.test/x'), env)
  await worker.fetch(new Request('https://pagina.test//malo.test/api/x'), env)
  expect(f.mock.calls.every(([u]) => new URL(u).host === 'servidor.test')).toBe(true)
})

it('si el servidor no responde lo dice, y lo demás son archivos', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('caído') }))
  expect((await worker.fetch(new Request('https://pagina.test/api/salud'), env)).status).toBe(502)
  expect(await (await worker.fetch(new Request('https://pagina.test/login'), env)).text()).toBe('pagina')
})

it('un archivo de una versión anterior responde 404 sin guardarse, no la página', async () => {
  const con = (tipo) => ({ ...env, ASSETS: { fetch: async () => new Response('x', { headers: { 'content-type': tipo } }) } })
  const r = await worker.fetch(new Request('https://pagina.test/assets/viejo-abc.js'), con('text/html; charset=utf-8'))
  expect([r.status, r.headers.get('cache-control')]).toEqual([404, 'no-store'])
  expect((await worker.fetch(new Request('https://pagina.test/assets/a.js'), con('text/javascript'))).status).toBe(200)
})
