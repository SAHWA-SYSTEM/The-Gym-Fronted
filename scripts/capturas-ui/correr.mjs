#!/usr/bin/env node
/**
 * Prueba visual mínima (npm run ui:capturas).
 *
 * Levanta Vite con una API simulada (fixtures.mjs, solo datos de ejemplo), abre Chrome sin ventana por CDP y,
 * para cada pantalla de plan.json, guarda una captura en scripts/capturas-ui/salida/ y revisa:
 *   1. Errores de JavaScript en la página (excepciones y console.error).
 *   0. Que la pantalla cargue: espera el selector `listo` del plan (máx. 30 s); si no aparece, falla (así una
 *      pantalla en blanco o rota no pasa como "sin problemas").
 *   2. Elementos flotantes inesperados: todo lo visible con position: fixed debe pertenecer al shell o a las
 *      capas conocidas (FIJOS_PERMITIDOS). Así se detecta, por ejemplo, una etiqueta que choca con la
 *      utilidad .fixed de Tailwind y se sale del flujo (fallo de "Fijo" en Agenda).
 *   3. Desborde horizontal: la página no debe ser más ancha que la ventana, y ningún elemento visible puede salirse
 *      por la derecha salvo dentro de un contenedor con scroll interno (overflow-x auto/scroll/hidden).
 * Sale con 1 si alguna pantalla falla. Las capturas son para revisarlas a ojo antes de publicar.
 *
 * Opciones:  --solo <nombre>      una pantalla del plan (o varias separadas por comas)
 *            --barrido            además, todas las pantallas principales de cada rol a 390 px y 1280 px
 *                                 (solo comprueba carga, errores y desbordes; útil antes de publicar)
 *            --con-imagen         el barrido también guarda captura de cada pantalla
 *            --fondo              bitácoras, POS y Productos a 390, 768 y 1280 px: baja hasta el final y comprueba que el
 *                                 último elemento quede completo encima de la barra inferior (captura *-fondo-*.png)
 *            ORIGEN=http://…      usar un servidor ya levantado en lugar de iniciar Vite
 *            ESPERAR=4000         milisegundos de espera antes de capturar el barrido (animaciones largas)
 *            ALTO=2600            alto de la ventana en el barrido (para ver la pantalla completa en la captura)
 *            CHROME=/ruta/chrome  ruta de Chrome o Chromium si no está en la ubicación habitual
 */
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import fixtures from './fixtures.mjs';

const aqui = dirname(fileURLToPath(import.meta.url));
const raiz = join(aqui, '..', '..');
const PUERTO = 5199;
// PUERTO_CHROME permite dos corridas a la vez (con ORIGEN apuntando al mismo Vite).
const PUERTO_CHROME = Number(process.env.PUERTO_CHROME) || 9333;
const ORIGEN = process.env.ORIGEN || `http://localhost:${PUERTO}`;
const salida = join(aqui, 'salida');
const soloArg = process.argv.indexOf('--solo');
const solo = soloArg > 0 ? process.argv[soloArg + 1] : '';
const BARRIDO = {
  GYM_ACCOUNT: ['dashboard', 'weekly-classes', 'pos', 'register-clients', 'register-staff', 'view-clients', 'view-staff', 'attendance',
    'debtors', 'renewals', 'membership-changes', 'revenue', 'payments', 'earnings', 'cutoff-dates', 'cut', 'audit-log', 'cash-history',
    'membership-history', 'pricing', 'fees', 'settings', 'graph', 'bulk-email', 'promos', 'help', 'profile', 'gym-hours', 'gym-events',
    'editar-usuario/77', 'editar-staff/5', 'statistics/77'],
  GYM_ADMIN: ['dashboard', 'help', 'profile', 'settings', 'view-staff'],
  GYM_MANAGER: ['dashboard', 'help', 'profile', 'settings', 'cutoff-dates', 'debtors'],
  GYM_RECEPCIONIST: ['dashboard', 'view-clients', 'payments', 'profile', 'settings', 'help', 'register-clients'],
  GYM_COACH: ['dashboard', 'clientes', 'rutinas', 'agenda', 'avisos', 'profile', 'settings'],
  Member: ['dashboard', 'gyms', 'routines', 'my-routines', 'trainer-routines', 'body-calculator', 'nutrition-plan', 'classes', 'trainers',
    'statistics', 'membership', 'payments-history', 'profile', 'settings', 'help'],
};
const barrido = process.argv.includes('--barrido')
  ? Object.entries(BARRIDO).flatMap(([rol, rutas]) => rutas.flatMap((r) => [390, 1280].map((ancho) => ({
      nombre: `barrido-${rol}-${r.replace(/\W+/g, '_').replace(/_/g, '-')}-${ancho}`, ruta: `/${rol}/${r}`, rol, ancho, alto: Number(process.env.ALTO) || (ancho < 600 ? 844 : 860), captura: process.argv.includes('--con-imagen'), esperar: Number(process.env.ESPERAR) || undefined, listo: '.sh-main > *, .form-panel, .mail-panel, .gym-shell main, .app-wrapper main',
    }))))
  : [];
// Pantallas largas cuyo final no debe quedar tapado por la barra inferior (opción --fondo o "fondo": true en el plan).
const FONDO = [
  ['GYM_ACCOUNT', 'revenue'], ['GYM_ACCOUNT', 'debtors'], ['GYM_ACCOUNT', 'attendance'], ['GYM_ACCOUNT', 'membership-changes'],
  ['GYM_ACCOUNT', 'cash-history'], ['GYM_ACCOUNT', 'renewals'], ['GYM_ACCOUNT', 'audit-log'], ['GYM_ACCOUNT', 'membership-history'],
  ['GYM_ACCOUNT', 'pos'], ['GYM_RECEPCIONIST', 'pos'], ['GYM_ACCOUNT', 'statistics/77'], ['Member', 'store'], ['Member', 'statistics'],
];
const fondo = process.argv.includes('--fondo')
  ? FONDO.flatMap(([rol, r]) => [[390, 844], [768, 1024], [1280, 800]].map(([ancho, alto]) => ({
      nombre: `fondo-${rol}-${r.replace(/\W+/g, '_')}-${ancho}`, ruta: `/${rol}/${r}`, rol, ancho, alto, fondo: true, esperar: 1800,
      listo: '.sh-main > *',
    })))
  : [];
const plan = [...JSON.parse(readFileSync(join(aqui, 'plan.json'), 'utf8')), ...barrido, ...fondo].filter((p) => !solo || solo.split(',').includes(p.nombre))
  // PARTE=2/3 corre solo esa fracción (para repartir el recorrido en varias ventanas a la vez).
  .filter((_, i) => { const [a, b] = (process.env.PARTE || '1/1').split('/').map(Number); return i % b === a - 1; });

/** Capas que sí pueden estar fijas en pantalla (shell, avisos flotantes, recorrido, modales). */
const FIJOS_PERMITIDOS = [
  'sh-bar', 'sh-top', 'sh-bottom', 'sh-bottom-handle', 'sh-drawer', 'sh-sheet', 'sh-scrim', 'ns-stack', 'ff-push-prompt',
  'onb-dock', 'ff-layer', 'ff-ui-dialogo-capa', 'sh-modal', 'nav-wrapper', 'photo-bg', 'photo-overlay', 'overlay', 'gh-fab', 'help-fab', 'help-button', 'asis-flota', 'asis', 'asm', 'asis-oculto', 'notification-container', 'toast-container', 'pos__carrito', 'pos__barra-venta', 'pos__hoja-velo', 'mp__carrito', 'c-modal-wrap', 'c-overlay', 'cn-capa', 'notifications-panel', 'p3-escena', 'p3-nav', 'fondo-vivo', 'ti-barra',
];

const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
const esWindows = process.platform === 'win32';

function rutaChrome() {
  const candidatos = [
    process.env.CHROME,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  ].filter(Boolean);
  const r = candidatos.find((c) => existsSync(c));
  if (!r) throw new Error('No se encontró Chrome. Define CHROME=/ruta/al/ejecutable.');
  return r;
}

async function esperarHttp(url, ms) {
  const fin = Date.now() + ms;
  while (Date.now() < fin) {
    try { if ((await fetch(url)).ok) return; } catch { /* aún no */ }
    await dormir(400);
  }
  throw new Error(`El servidor no respondió en ${url}`);
}

let vite;
if (!process.env.ORIGEN) {
  vite = spawn(esWindows ? 'npx.cmd' : 'npx', ['vite', '--port', String(PUERTO), '--strictPort', '--bypass-lock'], {
    cwd: raiz, env: { ...process.env, VITE_API_URL: ORIGEN }, stdio: 'ignore', shell: esWindows,
  });
}
const perfil = join(tmpdir(), `ff-capturas-${process.pid}`);
let chrome;
const terminar = (codigo) => {
  try { chrome?.kill(); } catch { /* ya cerrado */ }
  if (vite) {
    if (esWindows) spawn('taskkill', ['/pid', String(vite.pid), '/T', '/F'], { stdio: 'ignore' });
    else vite.kill();
  }
  setTimeout(() => { try { rmSync(perfil, { recursive: true, force: true }); } catch { /* en uso */ } process.exit(codigo); }, 600);
};

try {
  await esperarHttp(ORIGEN + '/', 60000);
  mkdirSync(salida, { recursive: true });
  chrome = spawn(rutaChrome(), ['--headless=new', `--remote-debugging-port=${PUERTO_CHROME}`, `--user-data-dir=${perfil}`, '--disable-gpu',
    '--hide-scrollbars', '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--lang=es-MX', 'about:blank'], { stdio: 'ignore' });

  let lista = [];
  for (let i = 0; i < 150 && !lista.some((t) => t.type === 'page'); i++) {
    try { lista = await (await fetch(`http://127.0.0.1:${PUERTO_CHROME}/json/list`)).json(); } catch { /* aún no */ }
    await dormir(200);
  }
  const ws = new WebSocket(lista.find((t) => t.type === 'page').webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r, { once: true }));
  let id = 0;
  const pendientes = new Map();
  const errores = [];
  const cdp = (method, params = {}) => new Promise((r) => { const n = ++id; pendientes.set(n, r); ws.send(JSON.stringify({ id: n, method, params })); });
  const evaluar = async (expr) => (await cdp('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true })).result?.result?.value;

  ws.addEventListener('message', (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pendientes.has(m.id)) { pendientes.get(m.id)(m); pendientes.delete(m.id); return; }
    if (m.method === 'Fetch.requestPaused') {
      const { requestId, request } = m.params;
      const url = new URL(request.url);
      let cuerpo = fixtures(request.method, url.pathname, url.searchParams);
      const estado = cuerpo?.__status || 200;
      if (cuerpo?.__status) cuerpo = cuerpo.body ?? {};
      void cdp('Fetch.fulfillRequest', {
        requestId, responseCode: estado,
        responseHeaders: [{ name: 'Content-Type', value: 'application/json' }, { name: 'Access-Control-Allow-Origin', value: '*' }],
        body: Buffer.from(JSON.stringify(cuerpo ?? {})).toString('base64'),
      });
    }
    if (m.method === 'Runtime.exceptionThrown') errores.push(m.params.exceptionDetails?.exception?.description?.split('\n')[0] || m.params.exceptionDetails?.text);
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errores.push('console.error: ' + m.params.args.map((a) => a.value ?? a.description ?? '').join(' ').slice(0, 200));
  });

  await cdp('Page.enable');
  await cdp('Runtime.enable');
  await cdp('Fetch.enable', { patterns: [{ urlPattern: '*/api/*', requestStage: 'Request' }] });

  const fijosNoPermitidos = `(() => {
    const permitidos = ${JSON.stringify(FIJOS_PERMITIDOS)};
    const malos = [];
    for (const el of document.querySelectorAll('body *')) {
      if (getComputedStyle(el).position !== 'fixed') continue;
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height || getComputedStyle(el).visibility === 'hidden') continue;
      if ([...el.classList].some((c) => permitidos.includes(c)) || el.closest(permitidos.map((c) => '.' + c).join(','))) continue;
      malos.push((el.className && typeof el.className === 'string' ? el.className : el.tagName).trim().slice(0, 60));
    }
    return malos;
  })()`;

  // Texto ilegible: letra casi del mismo tono que su fondo (p. ej. blanco sobre un botón blanco).
  const ilegibles = `(() => {
    const lienzo = document.createElement('canvas'); lienzo.width = lienzo.height = 1;
    const g = lienzo.getContext('2d', { willReadFrequently: true });
    const rgba = (c) => { g.clearRect(0, 0, 1, 1); g.fillStyle = c; g.fillRect(0, 0, 1, 1); return [...g.getImageData(0, 0, 1, 1).data]; };
    const lum = ([r, v, b]) => { const f = (x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(v) + 0.0722 * f(b); };
    const malos = new Set();
    for (const el of document.querySelectorAll('body *')) {
      if (el.closest('svg, [aria-hidden="true"], [disabled], option')) continue;
      // Selector con pastilla deslizante: el fondo lo pinta un hermano, no un padre.
      if (el.closest('[role="tab"], [role="radio"]')?.parentElement?.querySelector(':scope > [class*="thumb"]')) continue;
      if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
      const r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
      if (!r.width || !r.height || cs.visibility === 'hidden' || cs.webkitTextFillColor === 'rgba(0, 0, 0, 0)' || cs.backgroundClip === 'text') continue;
      const letra = rgba(cs.color); if (letra[3] < 200) continue;
      let fondo = null;
      for (let a = el; a; a = a.parentElement) {
        const f = getComputedStyle(a); if (Number(f.opacity) < 0.6) break;
        const deg = f.backgroundImage.match(/(?:rgba?|color|oklab|oklch)\\([^()]*\\)/g);
        if (f.backgroundImage !== 'none') { if (deg && deg.map(rgba).every((c) => c[3] > 230)) fondo = deg.map(rgba); break; }
        const c = rgba(f.backgroundColor); if (c[3] > 230) { fondo = [c]; break; } if (c[3] > 60) break;
      }
      if (!fondo) continue;
      const peor = Math.min(...fondo.map((f) => { const a = lum(letra), b = lum(f); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); }));
      if (peor < 2) malos.add(el.tagName.toLowerCase() + '.' + String(el.className).trim().split(/\\s+/).slice(0, 2).join('.') + ' "' + el.textContent.trim().slice(0, 24) + '" ' + peor.toFixed(1));
    }
    return [...malos].slice(0, 8);
  })()`;

  // Desborde horizontal: ancho de la página y elementos que se salen por la derecha fuera de un scroll interno.
  const desbordes = `(() => {
    const ancho = window.innerWidth;
    const malos = [];
    if (document.documentElement.scrollWidth > ancho + 1) malos.push('página ' + document.documentElement.scrollWidth + 'px > ' + ancho + 'px');
    // Contenedor que limita al elemento: el primer ancestro con overflow-x distinto de visible.
    const limite = (el) => { for (let a = el.parentElement; a && a !== document.documentElement; a = a.parentElement) {
      const o = getComputedStyle(a).overflowX; if (o !== 'visible') return { a, o }; } return null; };
    const nombre = (el) => el.tagName.toLowerCase() + (typeof el.className === 'string' && el.className.trim() ? '.' + el.className.trim().split(/\\s+/).slice(0, 2).join('.') : '');
    for (const el of document.querySelectorAll('body *')) {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height || el.closest('[aria-hidden="true"], svg')) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden' || cs.position === 'fixed' || cs.position === 'absolute') continue;
      // Recortes intencionales: medios, animaciones (marquesinas) y texto con elipsis.
      if (/^(img|video|canvas|picture)$/i.test(el.tagName) || cs.animationName !== 'none' || cs.transform !== 'none') continue;
      const l = limite(el);
      let derecha = ancho;
      if (l) {
        if (l.o === 'auto' || l.o === 'scroll') continue; // scroll interno: correcto
        const rl = l.a.getBoundingClientRect();
        // Solo cuentan los recortes de contenedores de página (main, shell, columnas); los de tarjetas y botones
        // pequeños son diseño (fotos circulares, elipsis).
        if (rl.width < ancho * 0.6 || getComputedStyle(l.a).textOverflow === 'ellipsis' || cs.textOverflow === 'ellipsis') continue;
        if (l.a.closest('.marquee, [class*="marquee"], [class*="carousel"], [class*="carrusel"]')) continue;
        derecha = rl.right; // si el contenedor mismo se sale de la ventana, se reporta al revisar el contenedor
        if (r.left >= derecha) continue; // fuera del área visible a propósito (carrusel, etc.)
      }
      if (r.right <= derecha + 1) continue;
      malos.push(nombre(el) + ' → ' + Math.round(r.right) + 'px' + (l ? ' (cortado por ' + nombre(l.a) + ')' : ''));
      if (malos.length > 6) break;
    }
    return malos;
  })()`;

  // Baja hasta el final (ventana y contenedores con scroll propio) y mide si algo del contenido queda debajo del borde
  // superior de la barra inferior. Ignora lo fijo/sticky (la propia barra, carritos flotantes) y lo recortado por
  // contenedores con overflow (carruseles, tablas con scroll horizontal).
  const bajarAlFondo = `(() => {
    window.scrollTo(0, document.documentElement.scrollHeight);
    for (const el of document.querySelectorAll('.sh-main *')) {
      const o = getComputedStyle(el).overflowY;
      if ((o === 'auto' || o === 'scroll') && el.scrollHeight > el.clientHeight + 2) el.scrollTop = el.scrollHeight;
    }
  })()`;
  const tapadoPorBarra = `(() => {
    // Barra inferior del shell y barras flotantes del pie (resumen de venta, etc.) marcadas con data-pie-flotante.
    const barra = [...document.querySelectorAll('.sh-bottom, [data-pie-flotante]')].map((b) => b.getBoundingClientRect())
      .filter((r) => r.height > 0 && r.top < window.innerHeight);
    const tope = barra.length ? Math.min(...barra.map((r) => r.top)) : window.innerHeight;
    const flotante = (el) => { for (let a = el; a && a !== document.body; a = a.parentElement) {
      const p = getComputedStyle(a).position; if (p === 'fixed' || p === 'sticky') return true; } return false; };
    const recortado = (el, r) => { for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
      const cs = getComputedStyle(a); if (cs.overflowY !== 'visible' || cs.overflowX !== 'visible') {
        const ra = a.getBoundingClientRect(); if (r.top >= ra.bottom - 1 || r.bottom > ra.bottom + 1) return true; } } return false; };
    let peor = null;
    for (const el of document.querySelectorAll('.sh-main *')) {
      if (el.children.length && !/^(button|a|input|select|textarea)$/i.test(el.tagName)) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2 || el.closest('[aria-hidden="true"], svg')) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden' || cs.opacity === '0' || flotante(el) || recortado(el, r)) continue;
      if (r.bottom > tope + 1 && (!peor || r.bottom > peor.b)) {
        peor = { b: r.bottom, n: el.tagName.toLowerCase() + (typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\s+/)[0] : '') + ' «' + (el.textContent || '').trim().slice(0, 24) + '»' };
      }
    }
    return peor ? [peor.n + ' termina en ' + Math.round(peor.b) + 'px y la barra empieza en ' + Math.round(tope) + 'px'] : [];
  })()`;

  let fallos = 0;
  for (const p of plan) {
    errores.length = 0;
    const ancho = p.ancho || 1280;
    const alto = p.alto || 860;
    await cdp('Emulation.setDeviceMetricsOverride', { width: ancho, height: alto, deviceScaleFactor: Number(process.env.ESCALA) || 1, mobile: ancho < 600 });
    // La sesión se escribe desde un archivo suelto del mismo sitio: así la app no está corriendo y no la borra.
    await cdp('Page.navigate', { url: ORIGEN + '/version.json' });
    for (let i = 0; i < 60; i++) {
      if (await evaluar(`document.readyState === 'complete' && location.href === ${JSON.stringify(ORIGEN + '/version.json')}`).catch(() => false)) break;
      await dormir(80);
    }
    // Sesión de ejemplo: cuenta 1 con dos sedes; sin recorrido inicial ni aviso de notificaciones.
    const sesion = {
      auth_token: 'tok-demo', user_role: p.rol, selected_sede_id: '1',
      gym_account: { id: 1, sede_id: 1, sedes: [{ ID_Sede: 1, Sede_Colonia: 'Centro' }, { ID_Sede: 2, Sede_Colonia: 'Norte' }] },
    };
    const local = {
      selected_sede_id: '1', [`ff_onboarding_done_${p.rol}_1`]: 'done',
      'ff-push-prompt-dismissed-gym': '1', 'ff-push-prompt-dismissed-member': '1', 'ff-push-prompt-dismissed-coach': '1', ...(p.local || {}),
    };
    await evaluar(`(() => { sessionStorage.clear(); localStorage.clear(); localStorage.setItem('sahwa-idioma', '${process.env.IDIOMA || 'es'}');
      for (const [k, v] of Object.entries(${JSON.stringify(sesion)})) sessionStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));
      for (const [k, v] of Object.entries(${JSON.stringify(local)})) v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); })()`);
    await cdp('Page.navigate', { url: ORIGEN + p.ruta });
    // Espera a que la pantalla tenga su contenido (la primera carga de Vite compila bajo demanda y tarda).
    const selector = p.listo || '.gym-shell main, .app-wrapper main';
    let cargo = false;
    // La primera pantalla espera más: Vite compila bajo demanda en la primera visita.
    for (const fin = Date.now() + (p === plan[0] ? 90000 : 30000); Date.now() < fin && !cargo;) {
      cargo = !!(await evaluar(`!!document.querySelector(${JSON.stringify(selector)})`));
      if (!cargo) await dormir(300);
    }
    await dormir(p.esperar || 1200);
    if (p.accion) { await evaluar(p.accion); await dormir(p.esperarAccion || 900); }
    if (p.scroll != null) { await evaluar(`window.scrollTo(0, ${p.scroll})`); await dormir(600); }
    if (p.fondo) { await evaluar(bajarAlFondo); await dormir(700); await evaluar(bajarAlFondo); await dormir(500); }

    if (p.captura !== false) {
      const shot = await cdp('Page.captureScreenshot', { format: 'png' });
      writeFileSync(join(salida, `${p.nombre}.png`), Buffer.from(shot.result.data, 'base64'));
    }
    const flotantes = await evaluar(fijosNoPermitidos);
    const anchos = p.sinDesborde === false ? [] : await evaluar(desbordes);
    const tapados = p.fondo ? await evaluar(tapadoPorBarra) : [];
    const borrosos = await evaluar(ilegibles);
    const problemas = [
      ...(tapados || []).map((c) => `tapado por la barra inferior: ${c}`),
      ...(cargo ? [] : [`no cargó: no apareció "${selector}" a tiempo`]),
      ...[...new Set(errores)].map((e) => `error JS: ${e}`),
      ...(flotantes || []).map((c) => `flotante inesperado (position: fixed): "${c}"`),
      ...(borrosos || []).map((c) => `texto ilegible: ${c}`),
      ...(anchos || []).map((c) => `desborde horizontal: ${c}`),
    ];
    console.log(`${problemas.length ? '✗' : '✓'} ${p.nombre} (${ancho}×${alto}) ${p.ruta}`);
    for (const x of problemas) console.log(`    ${x}`);
    if (problemas.length) fallos++;
  }
  ws.close();
  console.log(`\n${plan.length - fallos}/${plan.length} pantallas sin problemas. Capturas en scripts/capturas-ui/salida/`);
  terminar(fallos ? 1 : 0);
} catch (e) {
  console.error(e instanceof Error ? e.message : e);
  terminar(1);
}
