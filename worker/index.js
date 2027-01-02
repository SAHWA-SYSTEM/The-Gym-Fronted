/**
 * Entrega /api desde la misma dirección que la página y lo reenvía al servidor.
 *
 * Con la página en workers.dev y el servidor en railway.app, los iPhone (y otros navegadores) tiran la cookie de
 * la sesión: la persona entraba y volvía a la pantalla de inicio. Así el navegador ve un solo sitio.
 * Lo demás son archivos y Cloudflare los entrega sin pasar por aquí, menos /assets (wrangler.jsonc).
 */
export default {
  async fetch(req, env) {
    const url = new URL(req.url)
    if (!url.pathname.startsWith('/api/')) {
      const r = await env.ASSETS.fetch(req)
      // Un archivo de una versión anterior caería en la página con la caché de un año de public/_headers: 404 sin guardar.
      const falta = url.pathname.startsWith('/assets/') && (r.headers.get('content-type') || '').includes('text/html')
      return falta ? new Response('', { status: 404, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } }) : r
    }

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
