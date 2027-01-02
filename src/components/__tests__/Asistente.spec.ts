import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { reactive } from 'vue';
import AsistenteAjustes from '@/components/asistente/AsistenteAjustes.vue';
import AsistenteConfirmar from '@/components/asistente/AsistenteConfirmar.vue';
import AsistenteFlotante from '@/components/asistente/AsistenteFlotante.vue';
import AsistentePanel from '@/components/asistente/AsistentePanel.vue';
import { comoSeDice, elegirVozFito, enFrases, entonar, nombreVoz, opcionesDeVoz, ordenarVoces } from '@/composables/useVozAsistente';
import { asistente, asistenteApi, fito, regresarFito, type AccionAsistente, type EstadoAsistente } from '@/composables/useAsistente';

const ruta = reactive({ meta: { allowedRole: 'GYM_ACCOUNT' } });
vi.mock('vue-router', async (orig) => ({ ...(await orig<typeof import('vue-router')>()), useRoute: () => ruta, useRouter: () => router }));

const router = vi.hoisted(() => ({ push: vi.fn(), resolve: (p: string) => ({ fullPath: p, name: 'x', matched: p.includes('no-existe') ? [] : [{}] }) }));

const todo = (v: boolean) => ({ activo: v, voz: v, proactivos: v, whatsapp: v });
const estado = (cambios: Partial<EstadoAsistente> = {}): EstadoAsistente => ({
  rol: 'GYM_ACCOUNT', sede_id: 3, puede: todo(true), gimnasio: todo(true), mias: todo(true),
  whatsapp: { configurado: true, vinculado: false, terminacion: null }, ...cambios,
});
const accion = (cambios: Partial<AccionAsistente> = {}): AccionAsistente => ({
  id: 'abc', titulo: 'Crear tarea', resumen: 'Una tarea para ti', peligro: false,
  campos: [{ clave: 'titulo', etiqueta: 'Tarea', tipo: 'texto', valor: 'Llamar', requerido: true }], ...cambios,
});

interface Peticion { metodo: string; ruta: string; cuerpo: Record<string, unknown> | null; cabeceras: Record<string, string> }
let peticiones: Peticion[] = [];
let respuestas: Record<string, { status?: number; datos: unknown }> = {};
let montado: VueWrapper | null = null;
const hechas = (clave: string) => peticiones.filter((p) => `${p.metodo} ${p.ruta}` === clave);

beforeEach(() => {
  peticiones = [];
  respuestas = { 'GET /estado': { datos: estado() }, 'GET /avisos': { datos: { avisos: [] } } };
  sessionStorage.setItem('auth_token', 'tok');
  sessionStorage.setItem('user_role', 'GYM_ACCOUNT');
  asistente.estado = null;
  Object.assign(fito, { modo: null, oculto: false, quieto: false });
  regresarFito();
  vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit = {}) => {
    const metodo = init.method ?? 'GET';
    const r = url.split('/api/asistente')[1] ?? url;
    peticiones.push({ metodo, ruta: r, cuerpo: init.body ? JSON.parse(String(init.body)) : null, cabeceras: init.headers as Record<string, string> });
    const resp = respuestas[`${metodo} ${r}`] ?? { datos: {} };
    return new Response(JSON.stringify(resp.datos), { status: resp.status ?? 200, headers: { 'Content-Type': 'application/json' } });
  }));
});
afterEach(() => {
  montado?.unmount();
  montado = null;
  vi.unstubAllGlobals();
  sessionStorage.clear();
  localStorage.clear();
  document.body.innerHTML = '';
  delete (window as unknown as Record<string, unknown>).webkitSpeechRecognition;
  router.push.mockClear();
});

describe('Trato', () => {
  it('Fito actúa lo que contesta, y «cállate» no se manda al servidor', async () => {
    asistente.estado = estado();
    respuestas['POST /mensajes'] = { datos: { texto: '¡Bravo!', gesto: 'fuerza' } };
    const w = (montado = mount(AsistentePanel, { props: { avisos: [] }, attachTo: document.body }));
    const decir = async (t: string) => { await w.get('.asis-escribir input').setValue(t); await w.get('form').trigger('submit'); await flushPromises(); };
    await decir('levanté cien kilos');
    expect(w.get('.asis-cara .fito').classes()).toContain('es-fuerza');
    await decir('Cállate por favor');
    expect(hechas('POST /mensajes')).toHaveLength(1);
    expect(w.get('.asis-cara .fito').classes()).not.toContain('es-fuerza');
  });
});

describe('Voz del teléfono (app de Android)', () => {
  it('el dictado nativo entrega lo oído, y si se niega el micrófono avisa', async () => {
    const { ReconocedorNativo } = await import('@/native/vozNativa');
    const quitar = vi.fn();
    const oye = vi.fn().mockResolvedValueOnce({ texto: 'ventas de hoy' });
    const r = new ReconocedorNativo({ addListener: async () => ({ remove: quitar }), escuchar: oye, terminar: vi.fn(), descartar: vi.fn() });
    const oido: string[] = [];
    r.onresult = (e) => oido.push(e.results[0]![0]!.transcript);
    const fin = (r.onend = vi.fn());
    r.start();
    await flushPromises();
    expect(oido).toEqual(['ventas de hoy']);
    expect(fin).toHaveBeenCalledTimes(1);
    oye.mockRejectedValueOnce(Object.assign(new Error('no'), { code: 'not-allowed' }));
    const error = (r.onerror = vi.fn());
    r.start();
    await flushPromises();
    expect(error).toHaveBeenCalledWith({ error: 'not-allowed' });
    expect(quitar).toHaveBeenCalledTimes(2);
  });
});

describe('Acceso flotante', () => {
  it('no aparece si está apagado, y aparece al encenderlo en otra sede', async () => {
    respuestas['GET /estado'] = { datos: estado({ puede: todo(false) }) };
    montado = mount(AsistenteFlotante, { attachTo: document.body });
    await flushPromises();
    expect(document.querySelector('.asis-boton')).toBeNull();
    expect(hechas('GET /avisos')).toHaveLength(0);

    respuestas['GET /estado'] = { datos: estado({ sede_id: 4 }) };
    respuestas['GET /avisos'] = { datos: { avisos: [{ texto: '2 vencen hoy', mensaje: 'por vencer' }] } };
    window.dispatchEvent(new CustomEvent('sahwa:branch-changed'));
    await flushPromises();
    expect(document.querySelector('.asis-boton')).not.toBeNull();
    expect(document.querySelector('.asis-punto')?.textContent).toBe('1');
  });

  it('sin avisos proactivos no los pide', async () => {
    respuestas['GET /estado'] = { datos: estado({ puede: { ...todo(true), proactivos: false } }) };
    montado = mount(AsistenteFlotante, { attachTo: document.body });
    await flushPromises();
    expect(document.querySelector('.asis-boton')).not.toBeNull();
    expect(hechas('GET /avisos')).toHaveLength(0);
  });

  it('si el servidor falla queda oculto', async () => {
    respuestas['GET /estado'] = { status: 500, datos: {} };
    montado = mount(AsistenteFlotante, { attachTo: document.body });
    await flushPromises();
    expect(document.querySelector('.asis-boton')).toBeNull();
  });
});

describe('Fito en pantalla', () => {
  it('la tacha lo quita, se puede deshacer y se recuerda', async () => {
    montado = mount(AsistenteFlotante, { attachTo: document.body });
    await flushPromises();
    const tocar = async (s: string) => { document.querySelector<HTMLElement>(s)!.click(); await flushPromises(); };
    await tocar('.asis-quitar');
    expect(document.querySelector('.asis-boton')).toBeNull();
    await tocar('.asis-oculto button');
    expect(document.querySelector('.asis-boton')).not.toBeNull();
    await tocar('.asis-quitar');
    expect(localStorage.getItem('ff-fito-oculto')).toBe('1');
    // Se vuelve a mostrar desde Configuración.
    respuestas['GET /configuracion'] = { datos: { roles: [] } };
    const ajustes = mount(AsistenteAjustes);
    await flushPromises();
    await ajustes.get('input[aria-label="Mostrar a Fito"]').trigger('change');
    expect(document.querySelector('.asis-boton')).not.toBeNull();
    await ajustes.findAll('[data-grupo="dispositivo"] button')[0]!.trigger('click');
    expect(localStorage.getItem('ff-fito-modo')).toBe('mini');
    ajustes.unmount();
  });
});

describe('Fito se mueve', () => {
  const puntero = (tipo: string, x: number, y: number) => Object.assign(new MouseEvent(tipo, { bubbles: true, button: 0, clientX: x, clientY: y }), { pointerId: 1, pointerType: 'mouse' });
  it('se arrastra sin abrirse, se recuerda y desde Configuración regresa a su esquina', async () => {
    montado = mount(AsistenteFlotante, { attachTo: document.body });
    await flushPromises();
    const boton = document.querySelector<HTMLElement>('.asis-boton')!;
    boton.dispatchEvent(puntero('pointerdown', 10, 10));
    boton.dispatchEvent(puntero('pointermove', 210, 160));
    await flushPromises();
    expect(boton.querySelector('.fito')!.classList.contains('solo-vuela')).toBe(true);
    boton.dispatchEvent(puntero('pointerup', 210, 160));
    boton.click();
    await flushPromises();
    expect(document.querySelector('.asm, .asis')).toBeNull();
    expect(JSON.parse(localStorage.getItem('ff-fito-lugar')!)).toEqual({ x: 200, y: 150 });
    respuestas['GET /configuracion'] = { datos: { roles: [] } };
    const ajustes = mount(AsistenteAjustes);
    await flushPromises();
    await ajustes.get('.asa-enlace').trigger('click');
    expect(document.querySelector<HTMLElement>('.asis-flota')!.style.left).toBe('');
    expect(localStorage.getItem('ff-fito-lugar')).toBeNull();
    ajustes.unmount();
  });

  it('si nadie le habla se entretiene solo; quieto, no', async () => {
    vi.useFakeTimers();
    const azar = vi.spyOn(Math, 'random').mockReturnValue(0.9);
    try {
      montado = mount(AsistenteFlotante, { attachTo: document.body });
      await vi.advanceTimersByTimeAsync(0);
      const hace = () => [...document.querySelector('.asis-boton .fito')!.classList].filter((c) => c.startsWith('solo-'));
      await vi.advanceTimersByTimeAsync(16_500);
      expect(hace()).toHaveLength(1);
      await vi.advanceTimersByTimeAsync(150_000);
      expect(hace()).toEqual(['solo-duerme']);
      window.dispatchEvent(new Event('pointerdown'));
      await vi.advanceTimersByTimeAsync(0);
      expect(hace()).toEqual(['solo-despierta']);
      fito.quieto = true;
      await vi.advanceTimersByTimeAsync(60_000);
      expect(hace()).toEqual([]);
    } finally { vi.useRealTimers(); azar.mockRestore(); }
  });
});

describe('Sede enviada al servidor', () => {
  it('cada rol manda la sede de su propio panel', async () => {
    localStorage.setItem('member_sede_id', '7');
    sessionStorage.setItem('coach_sede_id', '8');
    sessionStorage.setItem('user_role', 'Member');
    await asistenteApi('/estado');
    sessionStorage.setItem('user_role', 'GYM_COACH');
    await asistenteApi('/estado');
    expect(peticiones.map((p) => p.cabeceras['X-Sede-Id'])).toEqual(['7', '8']);
    expect(peticiones[0]!.cabeceras.Authorization).toBe('Bearer tok');
  });
});

describe('Chat', () => {
  const abrir = () => { asistente.estado = estado(); return (montado = mount(AsistentePanel, { props: { avisos: [] }, attachTo: document.body })); };
  const escribir = async (w: VueWrapper, t: string) => {
    await w.get('.asis-escribir input').setValue(t);
    await w.get('form.asis-pie').trigger('submit');
    await flushPromises();
  };

  it('muestra la respuesta como texto, nunca como HTML', async () => {
    respuestas['POST /mensajes'] = { datos: { texto: '<img src=x onerror=alert(1)>', lista: [{ titulo: 'Ana', detalle: 'Vence hoy' }] } };
    const w = abrir();
    await escribir(w, 'por vencer');
    expect(hechas('POST /mensajes')[0]!.cuerpo).toMatchObject({ mensaje: 'por vencer', origen: 'texto', idioma: 'es' });
    expect(w.find('.asis-turno img').exists()).toBe(false);
    expect(w.text()).toContain('Vence hoy');
  });

  it('un cambio solo se ejecuta tras confirmarlo en el diálogo', async () => {
    respuestas['POST /mensajes'] = { datos: { texto: 'Revísalo', accion: accion() } };
    respuestas['POST /acciones/abc/confirmar'] = { datos: { ok: true, texto: 'Tarea creada' } };
    const w = abrir();
    await escribir(w, 'crear tarea llamar');
    expect(document.querySelector('.ff-ui-dialogo')).not.toBeNull();
    expect(hechas('POST /acciones/abc/confirmar')).toHaveLength(0);
    document.querySelector('#asis-confirmar')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await flushPromises();
    expect(hechas('POST /acciones/abc/confirmar')[0]!.cuerpo).toMatchObject({ confirmado: true, valores: { titulo: 'Llamar' } });
    expect(w.text()).toContain('Tarea creada');
    expect(document.querySelector('.ff-ui-dialogo')).toBeNull();
  });

  it('si lo apagan con el chat abierto vuelve a leer el estado', async () => {
    respuestas['POST /mensajes'] = { status: 403, datos: { message: 'El asistente está apagado.' } };
    const w = abrir();
    await escribir(w, 'hola');
    expect(w.get('.es-error').text()).toContain('apagado');
    expect(hechas('GET /estado')).toHaveLength(1);
  });

  it('sin permiso de voz no hay micrófono; sin soporte del navegador avisa y se puede escribir', async () => {
    const w = abrir();
    await w.get('[aria-label="Hablar con Fito"]').trigger('click');
    expect(w.get('.asis-nota').text()).toContain('Escribe tu mensaje');
    asistente.estado = estado({ puede: { ...todo(true), voz: false } });
    await flushPromises();
    expect(w.find('[aria-label="Hablar con Fito"]').exists()).toBe(false);
  });

  describe('Conversación por voz', () => {
    interface Oido { onresult: (e: unknown) => void; onend: () => void }
    let oidos: Oido[];
    let dichos: { text: string; onend?: () => void }[];
    const cancelar = vi.fn();
    beforeEach(() => {
      oidos = [];
      dichos = [];
      cancelar.mockClear();
      (window as unknown as Record<string, unknown>).webkitSpeechRecognition = class {
        onresult = () => undefined; onend = () => undefined;
        constructor() { oidos.push(this as never); }
        start() { /* prueba */ } stop() { /* prueba */ } abort() { /* prueba */ }
      };
      vi.stubGlobal('SpeechSynthesisUtterance', class { constructor(public text: string) {} });
      vi.stubGlobal('speechSynthesis', { getVoices: () => [], cancel: cancelar, speak: (u: { text: string }) => { if (u.text.trim()) dichos.push(u); } });
    });
    const decir = async (w: VueWrapper, t: string) => {
      if (!oidos.length) await w.get('[aria-label="Hablar con Fito"]').trigger('click');
      const o = oidos[oidos.length - 1]!;
      if (t) o.onresult({ results: [[{ transcript: t }]] });
      o.onend();
      await flushPromises();
    };

    it('escucha, contesta hablando y vuelve a escuchar hasta que la persona calla', async () => {
      respuestas['POST /mensajes'] = { datos: { texto: 'Así va hoy:', lista: [{ titulo: 'Entradas', detalle: '12' }] } };
      const w = abrir();
      await decir(w, 'resumen de hoy');
      expect(hechas('POST /mensajes')[0]!.cuerpo).toMatchObject({ mensaje: 'resumen de hoy', origen: 'voz' });
      expect(dichos.map((d) => d.text)).toEqual(['Así va hoy:', 'Entradas, 12.']);
      expect(oidos).toHaveLength(1);
      dichos[dichos.length - 1]!.onend!();
      await flushPromises();
      expect(oidos).toHaveLength(2);
      await decir(w, '');
      expect(w.find('.asis-voz').exists()).toBe(false);
      expect(hechas('POST /mensajes')).toHaveLength(1);
    });

    it('en pequeño escucha al abrirse, dicta el teléfono por pares y sigue escuchando', async () => {
      respuestas['POST /mensajes'] = { datos: { texto: 'El teléfono de Ana es 81 1000 0501.', socio } };
      asistente.estado = estado();
      const w = (montado = mount(AsistentePanel, { props: { avisos: [], mini: true }, attachTo: document.body }));
      await flushPromises();
      expect(oidos).toHaveLength(1);
      await decir(w, 'teléfono de Ana');
      expect(dichos.map((d) => d.text)).toEqual(['El teléfono de Ana es 81, 10, 00, 05, 01.']);
      expect(w.get('.asm-cuerpo').text()).toContain('81\u00a01000\u00a00501');
      expect(w.find('.asm-escribir').exists()).toBe(false);
      dichos[0]!.onend!();
      await flushPromises();
      expect(oidos).toHaveLength(2);
    });

    it('un borrador detiene la escucha: se confirma con un toque, no de palabra', async () => {
      respuestas['POST /mensajes'] = { datos: { texto: 'Lo dejé listo.', accion: accion() } };
      const w = abrir();
      await decir(w, 'crear tarea llamar');
      dichos[dichos.length - 1]!.onend!();
      await flushPromises();
      expect(oidos).toHaveLength(1);
      expect(document.querySelector('.ff-ui-dialogo')).not.toBeNull();
      expect(hechas('POST /acciones/abc/confirmar')).toHaveLength(0);
    });

    it('en silencio responde solo por escrito, y al cerrar se calla', async () => {
      respuestas['POST /mensajes'] = { datos: { texto: 'Hola' } };
      const w = abrir();
      await w.get('[aria-label="Silenciar a Fito"]').trigger('click');
      await decir(w, 'hola');
      expect(dichos).toHaveLength(0);
      expect(w.text()).toContain('Hola');
      cancelar.mockClear();
      w.unmount();
      montado = null;
      expect(cancelar).toHaveBeenCalled();
    });
  });

  const socio = { nombre: 'Ana Pérez', telefono: '8110000501', correo: null, ficha: 'editar-usuario/5', pago: 'pay/9?sede_id=3' };
  it('recuerda de quién se habla y ofrece contactarlo', async () => {
    respuestas['POST /mensajes'] = { datos: { texto: 'El teléfono es 81 1000 0501.', socio, contexto: { socio: 9 } } };
    const w = abrir();
    await escribir(w, 'teléfono de Ana');
    expect(w.findAll('.asc a').map((a) => a.attributes('href'))).toEqual(['tel:8110000501', 'https://wa.me/528110000501']);
    await escribir(w, 'y su correo');
    expect(hechas('POST /mensajes')[1]!.cuerpo).toMatchObject({ contexto: { socio: 9 } });
    await w.findAll('.asc button')[1]!.trigger('click');
    expect(router.push).toHaveBeenCalledWith('/GYM_ACCOUNT/pay/9?sede_id=3');
  });

  it('«el segundo» o el nombre eligen entre las opciones que dio', async () => {
    respuestas['POST /mensajes'] = { datos: { texto: '¿Cuál es?', opciones: [{ texto: 'Ana Pérez', mensaje: 'busca a #1' }, { texto: 'Ana López', mensaje: 'busca a #2' }] } };
    const w = abrir();
    for (const t of ['ana', 'El segundo.', 'Ana Perez', 'resumen']) await escribir(w, t);
    expect(hechas('POST /mensajes').map((p) => p.cuerpo!.mensaje)).toEqual(['ana', 'busca a #2', 'busca a #1', 'resumen']);
  });

  it('en pequeño sin micrófono se escribe, y pasar al chat completo conserva la plática', async () => {
    respuestas['POST /mensajes'] = { datos: { texto: 'Hola, soy Fito', lista: [{ titulo: 'Ana', detalle: 'hoy', mensaje: 'busca a #1' }] } };
    asistente.estado = estado();
    const w = (montado = mount(AsistentePanel, { props: { avisos: [], mini: true }, attachTo: document.body }));
    await w.get('.asm-escribir input').setValue('hola');
    await w.get('form.asm-escribir').trigger('submit');
    await flushPromises();
    expect(w.get('.asm-cuerpo').text()).toContain('Hola, soy Fito');
    await w.get('.asm li button').trigger('click');
    await flushPromises();
    expect(hechas('POST /mensajes')[1]!.cuerpo!.mensaje).toBe('busca a #1');
    await w.get('[aria-label="Abrir el chat completo"]').trigger('click');
    expect(w.emitted('modo')![0]).toEqual(['panel', true]);
    await w.setProps({ mini: false });
    expect(w.findAll('.asis-turno')).toHaveLength(4);
  });

  it('un teléfono con dos voces ofrece seis: cada una también aguda y grave', () => {
    const v = (id: string) => ({ id, name: id, lang: 'es-MX' });
    expect(opcionesDeVoz([v('a'), v('b')]).map((o) => `${o.voz.id}-${o.timbre}`)).toEqual(['a-normal', 'b-normal', 'a-aguda', 'b-aguda', 'a-grave', 'b-grave']);
    expect(opcionesDeVoz(['a', 'b', 'c', 'd', 'e', 'f', 'g'].map(v)).map((o) => o.timbre)).toEqual(Array(6).fill('normal'));
    const normal = entonar('Hola').tono;
    elegirVozFito('a', 'grave');
    expect(entonar('Hola').tono).toBeLessThan(normal);
    elegirVozFito('', 'normal');
    expect(entonar('Hola').tono).toBe(normal);
  });

  it('elige la voz más natural del idioma y lee por frases', () => {
    const v = (name: string, lang: string) => ({ name, lang }) as SpeechSynthesisVoice;
    expect(ordenarVoces([v('Sabina', 'es-MX'), v('Alvaro Natural', 'es-ES'), v('Dalia Natural', 'es-MX'), v('Jenny Natural', 'en-US')], 'es').map((x) => x.name)).toEqual(['Dalia Natural', 'Alvaro Natural', 'Sabina']);
    expect(ordenarVoces([v('Jenny', 'en-US')], 'es')).toEqual([]);
    expect(nombreVoz({ name: 'Microsoft Dalia Online (Natural) - Spanish (Mexico)' }, 0)).toBe('Dalia');
    expect(nombreVoz({ name: 'Microsoft AndrewMultilingual Online (Natural) - English (United States)' }, 0)).toBe('Andrew');
    expect(nombreVoz({ name: 'es-us-x-sfb-local' }, 1)).toBe('Voz 2');
    expect(enFrases(comoSeDice('¡Hola! 💪 Cuesta $1,250.50 al mes.\nVence, lun 28 dic · $500.00'))).toEqual(['¡Hola!', 'Cuesta 1250 pesos con 50 centavos al mes.', 'Vence, lunes 28 de diciembre, 500 pesos']);
    expect(comoSeDice('El teléfono es 81 1000 0501.')).toBe('El teléfono es 81, 10, 00, 05, 01.');
    expect(entonar('¿Vamos?').tono).toBeGreaterThan(entonar('Vamos.').tono);
    expect(entonar('Lo siento.', 'triste').ritmo).toBeLessThan(entonar('Lo siento.').ritmo);
  });

  it('guía a la pantalla: con botón, o directo si se pidió; una ruta que no existe no se ofrece', async () => {
    const w = abrir();
    respuestas['POST /mensajes'] = { datos: { texto: 'Ahí se hace.', ir: { texto: 'Pagos', ruta: 'payments', directo: false } } };
    await escribir(w, 'pagos');
    expect(router.push).not.toHaveBeenCalled();
    await w.get('.asis-ir').trigger('click');
    expect(router.push).toHaveBeenCalledWith('/GYM_ACCOUNT/payments');
    respuestas['POST /mensajes'] = { datos: { texto: 'Vamos.', ir: { texto: 'X', ruta: 'no-existe', directo: true } } };
    await escribir(w, 'abre x');
    expect(w.findAll('.asis-ir')).toHaveLength(1);
    expect(router.push).toHaveBeenCalledTimes(1);
  });

  it('devuelve lo que Fito preguntó con la siguiente respuesta; un botón empieza de nuevo', async () => {
    const pendiente = { herramienta: 'crear_producto', falta: 'precio', args: { nombre: 'Agua' } };
    respuestas['POST /mensajes'] = { datos: { texto: '¿A qué precio?', pendiente, opciones: [{ texto: 'Resumen', mensaje: 'resumen de hoy' }] } };
    const w = abrir();
    await escribir(w, 'cambia el precio de agua');
    expect(hechas('POST /mensajes')[0]!.cuerpo).not.toHaveProperty('pendiente');
    await escribir(w, '25');
    expect(hechas('POST /mensajes')[1]!.cuerpo).toMatchObject({ mensaje: '25', pendiente });
    await w.get('.asis-turno .asis-opciones button').trigger('click');
    await flushPromises();
    expect(hechas('POST /mensajes')[2]!.cuerpo).not.toHaveProperty('pendiente');
  });

  it('«repite» vuelve a decir lo último sin preguntar al servidor', async () => {
    respuestas['POST /mensajes'] = { datos: { texto: 'Vence el lunes.' } };
    const w = abrir();
    await escribir(w, 'cuándo vence');
    await escribir(w, 'Repite.');
    expect(hechas('POST /mensajes')).toHaveLength(1);
    expect(w.text().match(/Vence el lunes/g)).toHaveLength(2);
  });
});

describe('Confirmación', () => {
  it('una acción delicada exige marcar "Entiendo"', async () => {
    respuestas['POST /acciones/abc/confirmar'] = { datos: { ok: true, texto: 'Eliminado' } };
    montado = mount(AsistenteConfirmar, { props: { accion: accion({ peligro: true, campos: [] }) }, attachTo: document.body });
    const form = document.querySelector('form')!;
    form.dispatchEvent(new Event('submit', { cancelable: true }));
    await flushPromises();
    expect(peticiones).toHaveLength(0);
    const casilla = document.querySelector<HTMLInputElement>('.asis-entiendo input')!;
    casilla.checked = true;
    casilla.dispatchEvent(new Event('change'));
    form.dispatchEvent(new Event('submit', { cancelable: true }));
    await flushPromises();
    expect(peticiones[0]!.cuerpo).toMatchObject({ confirmado: true, entiendo: true });
    expect(montado.emitted('hecho')).toEqual([['Eliminado']]);
  });

  it('un rechazo del servidor se señala en su campo y no cierra', async () => {
    respuestas['POST /acciones/abc/confirmar'] = { status: 422, datos: { message: 'Revisa', errors: { titulo: ['Muy corto.'] } } };
    montado = mount(AsistenteConfirmar, { props: { accion: accion() }, attachTo: document.body });
    document.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await flushPromises();
    expect(document.querySelector('.ff-ui-field__error')?.textContent).toContain('Muy corto');
    expect(montado.emitted('hecho')).toBeUndefined();
  });
});

describe('Configuración', () => {
  it('el dueño enciende un rol y se guarda al momento', async () => {
    respuestas['GET /configuracion'] = { datos: { roles: [{ rol: 'GYM_COACH', ...todo(false) }] } };
    respuestas['PUT /configuracion'] = { datos: { rol: 'GYM_COACH', ...todo(false), activo: true } };
    const w = (montado = mount(AsistenteAjustes));
    await flushPromises();
    const fila = w.get('[data-rol="GYM_COACH"]');
    expect(fila.findAll('.asa-marca').every((b) => (b.element as HTMLButtonElement).disabled)).toBe(true);
    await fila.get('input').trigger('change');
    await flushPromises();
    expect(hechas('PUT /configuracion')[0]!.cuerpo).toEqual({ rol: 'GYM_COACH', activo: true });
    expect(fila.findAll('.asa-marca').some((b) => (b.element as HTMLButtonElement).disabled)).toBe(false);
  });

  it('el dueño deja todas sus sedes iguales, confirmando antes; con una sola sede no aparece', async () => {
    respuestas['GET /configuracion'] = { datos: { roles: [{ rol: 'GYM_COACH', ...todo(false) }], otras_sedes: ['Lomas', 'Centro'] } };
    respuestas['POST /configuracion/todas-las-sedes'] = { datos: { sedes: 2 } };
    const w = (montado = mount(AsistenteAjustes));
    await flushPromises();
    await w.get('.asa-sedes button').trigger('click');
    expect(hechas('POST /configuracion/todas-las-sedes')).toHaveLength(0);
    const dialogo = document.querySelector('.ff-ui-dialogo')!;
    expect(dialogo.textContent).toContain('Lomas');
    [...dialogo.querySelectorAll('button')].find((b) => b.textContent!.includes('Aplicar a todas'))!.click();
    await flushPromises();
    expect(hechas('POST /configuracion/todas-las-sedes')).toHaveLength(1);
    expect(document.querySelector('.ff-ui-dialogo')).toBeNull();
    expect(w.get('.asa-sedes').text()).toContain('Listo');
    w.unmount();
    respuestas['GET /configuracion'] = { datos: { roles: [], otras_sedes: [] } };
    const una = (montado = mount(AsistenteAjustes));
    await flushPromises();
    expect(una.find('.asa-sedes').exists()).toBe(false);
  });

  it('si no se pudo guardar, el interruptor vuelve a su lugar', async () => {
    respuestas['GET /configuracion'] = { datos: { roles: [{ rol: 'MEMBER', ...todo(false) }] } };
    respuestas['PUT /configuracion'] = { status: 503, datos: { message: 'Falta actualizar el servidor.' } };
    const w = (montado = mount(AsistenteAjustes));
    await flushPromises();
    const casilla = w.get('[data-rol="MEMBER"] input');
    (casilla.element as HTMLInputElement).checked = true;
    await casilla.trigger('change');
    await flushPromises();
    expect((casilla.element as HTMLInputElement).checked).toBe(false);
    expect(w.find('[role="alert"]').exists()).toBe(true);
  });

  it('un socio no ve ni pide la configuración de los roles', async () => {
    respuestas['GET /estado'] = { datos: estado({ rol: 'MEMBER' }) };
    const w = (montado = mount(AsistenteAjustes));
    await flushPromises();
    expect(hechas('GET /configuracion')).toHaveLength(0);
    expect(w.find('.asa-tabla').exists()).toBe(false);
    expect(w.findAll('[data-rol="mia"] input')).toHaveLength(4);
  });

  it('si el gimnasio no lo activó, lo dice sin interruptores', async () => {
    respuestas['GET /estado'] = { datos: estado({ rol: 'MEMBER', puede: todo(false), gimnasio: todo(false) }) };
    const w = (montado = mount(AsistenteAjustes));
    await flushPromises();
    expect(w.find('input').exists()).toBe(false);
    expect(w.text()).toContain('aún no activa');
  });

  it('WhatsApp: entrega el código para enviarlo desde el teléfono', async () => {
    respuestas['GET /estado'] = { datos: estado({ rol: 'MEMBER' }) };
    respuestas['POST /whatsapp'] = { datos: { codigo: 'ABCD2345', vence_minutos: 10, enlace: 'https://wa.me/520000000000?text=VINCULAR' } };
    const w = (montado = mount(AsistenteAjustes));
    await flushPromises();
    await w.get('.asa-whats button').trigger('click');
    await flushPromises();
    expect(w.get('.asa-codigo').text()).toContain('ABCD2345');
    expect(w.get('.asa-codigo a').attributes('rel')).toContain('noopener');
  });
});
