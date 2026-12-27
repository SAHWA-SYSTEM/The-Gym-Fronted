/**
 * Entrega /api desde la misma dirección que la página y lo reenvía al servidor.
 *
 * Con la página en workers.dev y el servidor en railway.app, los iPhone (y otros navegadores) tiran la cookie de
 * la sesión: la persona entraba y volvía a la pantalla de inicio. Así el navegador ve un solo sitio.
 * Todo lo que no es /api son archivos y Cloudflare los entrega sin pasar por aquí (wrangler.jsonc).
 */
export default {
  async fetch(req, env) {
    const url = new URL(req.url)
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(req)

    const headers = new Headers(req.headers)
    // Lo que mande el navegador aquí no cuenta: solo Cloudflare sabe la IP real.
    headers.delete('x-reenvio-ip')
    const ip = req.headers.get('cf-connecting-ip')
    if (ip) headers.set('x-reenvio-ip', ip)
    try {
      return await fetch(new URL(url.pathname + url.search, env.SERVIDOR), { method: req.method, headers, body: req.body, redirect: 'manual' })
    } catch {
      return Response.json({ message: 'El servidor no responde. Intenta de nuevo en un momento.', codigo: 'SERVIDOR_NO_RESPONDE' }, { status: 502, headers: { 'Cache-Control': 'no-store' } })
    }
  },
}
