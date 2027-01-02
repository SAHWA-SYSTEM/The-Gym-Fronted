/**
 * Fito llena formularios platicando: «crea una clase de yoga los lunes a las 7» abre la pantalla que toca (ordenesFito.ts)
 * y escribe los datos; en cualquier pantalla, «ayúdame a llenar» pregunta campo por campo y «pon el precio en 350» cambia uno.
 * Todo pasa en este dispositivo: lo dictado no viaja al servidor. Fito nunca guarda, solo señala el botón.
 */
import { tx } from '@/composables/useUiLang';
import { comoDias, comoHora, cualOpcion, enPiezas, FRASE_DIAS, limpiarNombre, llano, plano, separarNombre } from '@/utils/dictadoCampos';
import { botonesNuevo, botonesQue, botonFinal, buscarEnLista, esDe, leerCampos, llenarCampo, opcionesDe, renglones, senalar, vaciarCampo, hayVentana, ventanaAbierta, type Campo, type TipoCampo, type Tocable } from '@/utils/camposPantalla';
import { casillasDichas, horarioPorDia, opcionDicha, partirFrase, preparar, quitarOpcion, repartirOrden, type Parte } from '@/utils/repartirFrase';
import { leerOrden, ordenAjena, type Orden, type OrdenLeida } from '@/utils/ordenesFito';
import type { OpcionRespuesta, RespuestaAsistente } from '@/composables/useAsistente';

/** `leer`: lo que se dice en voz alta (sin los botones de ayuda). */
export type RespuestaFormulario = RespuestaAsistente & { leer: string };
interface Destino { existe: (ruta: string) => boolean; estaEn: (ruta: string) => boolean; ir: (ruta: string) => void; aLaVista: () => void; /** La dirección de la pantalla actual. */ camino?: () => string }

const CORTESIA = /^(?:(?:oye|hola|hey|ok|okay|fito|por favor|please|quiero que|quiero|quisiera|necesito que|necesito|me puedes|puedes|podrias|ayudame a|ayudame|vamos a|can you|i want to|help me)[\s,]+)+/;
const ALTA = /^(?:registr(?:a|ame|ar|arme|alo|ala|ale|es)|inscrib(?:e|eme|ir|irme|elo|ela)|(?:da|dame|dar|darme|dale|dalo|dala) de alta(?: a)?|agrega(?:me|r)?|anota(?:me|r)?|register|sign up|sign me up|enroll|add)(?![a-z])/;
const SOCIO = /\b(?:soci[oa]s?|clientes?|miembros?|usuari[oa]s?|personas?|alumn[oa]s?|members?|clients?)\b/;
const PERSONAL = /\b(?:personal|emplead[oa]s?|colaborador(?:a|es)?|entrenador(?:a|es)?|coach(?:es)?|recepcionistas?|gerentes?|staff|employees?|trainers?)\b/;
const RETOCA = /^(?:(?:no|y|mejor|ahora|tambien|que sea|que sean|cambialo|cambiala|ponlo|ponla|ponle|pon|es|son)[\s,]+)+(?=(?:de|a|el|los|las|la|con|en|entre|todos)\s)/;
const PUESTOS: [RegExp, RegExp][] = [[/recepcion/, /^recep|^front/], [/gerente|manager/, /^gerente|^manager/], [/entrenador|coach|trainer/, /^entrenador|^coach|^trainer/]];
const OTRA_COSA = /\b(?:pagos?|ventas?|productos?|entradas?|asistencias?|clases?|gastos?|cortes?|tareas?|promocion\w*|medidas?|eventos?|sucursal\w*|sedes?|reserva\w*|rutinas?|ejercicios?|notas?|metas?|huellas?|rostro|tarifas?|gimnasios?|payments?|sales?|products?|class(?:es)?|tasks?|check ?ins?)\b/;
const VERBO = /^(?:pon(?:le|me|er|erle|gas|ga)?|cambia(?:le|r|me)?|escribe(?:le|me)?|escribir|llena(?:r|le)?|anota(?:r|le)?|agrega(?:le|r)?|corrige|corregir|coloca(?:r|le)?|selecciona(?:r)?|elige|elegir|marca(?:r)?|set|put|change|write|fill|select|choose)(?![a-z])/;
const AYUDA = /^(?:(?:llena(?:r|me|lo|la)?|completa(?:r)?|rellena(?:r)?|fill|fill in|fill out|complete)(?: (?:el|la|los|las|este|esta|esto|estos|un|the|this|it|formulario|form|campos|fields|datos|pantalla|registro|screen|conmigo|todo))*|(?:con )?(?:el |este |the |this )?(?:formulario|form)|(?:con )?(?:esta|esto|this)(?: pantalla| screen)?|me ayudas (?:a llenar|con (?:esto|esta pantalla|el formulario))(?: \w+){0,2})$/;
const SALTA = /^(?:salta(?:lo|la|r|telo)?|sigue|siguiente|omite(?:lo)?|omitir|despues|no (?:lo |la )?(?:tengo|se|tiene|sabe)|paso|ninguno|skip(?: it)?|next|i don t know)(?: ese| esa| este| esta| campo| por favor)*$/;
const FALTA = /^(?:que (?:mas )?(?:me )?(?:falta|sigue)(?: por llenar)?|cuales faltan|what s (?:left|missing|next))$/;
const LISTO = /^(?:listo|ya|ya quedo|ya esta|es todo|eso es todo|seria todo|termina(?:r|mos|ste)?|ya no|no gracias|cancela(?:r)?|dejalo(?: asi)?|para|detente|done|that s (?:all|it)|stop|cancel)(?: gracias| por favor| fito)*$/;
const GUARDA = /^(?:guarda(?:r|lo|la|me)?|registra(?:r|lo|la)?(?: ya)?|envia(?:r|lo)?|confirma(?:r)?|save(?: it)?|submit)(?: (?:los )?(?:cambios|datos)| changes| ya| por favor)*$/;
const TODO = /^(?:(?:borra|elimina|quita|limpia|vacia)(?:r|lo|los|me|le)*(?: (?:los|lo|las|la|el))? (?:tod[oa]s?|que (?:pusiste|escribiste)|campos|datos|formulario)\b.*|(?:empieza|empezar|empecemos|vuelve a empezar|volver a empezar|comienza)(?: (?:de nuevo|otra vez|desde cero|de cero))?|(?:clear|delete|erase) (?:all|everything).*|start over)$/;
const MAL = /^(?:no )?(?:esta(?:n)? mal|(?:lo |los |la )?(?:pusiste|escribiste|pones|hiciste) mal|te equivocaste|me equivoque|asi no(?: es| era)?|no (?:es|era) asi|that s wrong|wrong)(?: fito)?$/;
const BORRA = /^(?:borra(?:le|r)?|elimina(?:le|r)?|limpia(?:r)?|quita(?:le|r)?|vacia(?:r)?|clear|erase)(?![a-z])/;
const PREGUNTA = /[¿?]|^(?:cuant|cuand|donde|quien|como |cual|que |por que|busca|muestra|ensena|dime|abre|llevame|ve a|how |what |who |when |where |show |open |take me)/;
export { partirFrase };
const quitar = (texto: string, r: RegExp) => { const m = r.exec(llano(texto.normalize('NFC'))); return m ? texto.normalize('NFC').slice(m[0].length).trim() : texto; };
const limpiar = (texto: string) => quitar(texto.replace(/^[¡!¿\s]+/, ''), CORTESIA);

export function useLlenarFormulario(destino: Destino) {
  let guiando = false;
  let preguntado = '';
  const saltados = new Set<string>();
  /** Campos que Fito llenó: «borra todo» quita solo estos. */
  const escritos = new Set<string>();
  /** Último campo que llenó: su formulario dice cuál es el botón de guardar. */
  let reciente: HTMLElement | null = null;
  /** Fito preguntó a quién o cuál: la siguiente frase es la respuesta. */
  /** Se corrige algo ya guardado: se cambia lo que pidió y no se pregunta por lo demás. */
  let soloPedido = false;
  /** La orden que abrió este formulario: «mejor de 7 a 8» la retoca. */
  let activa: Orden | null = null;
  let espera: { leida: OrdenLeida; opciones: Tocable[] } | null = null;
  function detener() { guiando = false; preguntado = ''; espera = null; soloPedido = false; activa = null; saltados.clear(); }

  const decir = (texto: string, resto: Partial<RespuestaFormulario> = {}): RespuestaFormulario => ({ texto, leer: texto, ...resto });
  const ayudas = (): OpcionRespuesta[] => [{ texto: tx('Saltar', 'Skip'), mensaje: tx('Salta', 'Skip') }, { texto: tx('Terminar', 'Finish'), mensaje: tx('Listo', 'Done') }];
  const nombreDe = (c: Campo) => (/^[A-ZÁÉÍÓÚÑ]{2,}/.test(c.etiqueta) ? c.etiqueta : c.etiqueta.toLowerCase());
  const enLista = (t: string[]) => (t.length > 1 ? `${t.slice(0, -1).join(', ')} ${tx('y', 'and')} ${t[t.length - 1]}` : t[0] ?? '');

  function pregunta(c: Campo): string {
    switch (c.es) {
      case 'nombres': return tx('¿Cómo se llama?', "What's the name?");
      case 'paterno': return tx('¿Cuál es su apellido paterno?', "What's the last name?");
      case 'materno': return tx('¿Y el apellido materno?', "And the second last name?");
      case 'nacimiento': return tx('¿Qué día nació? Dime día, mes y año.', 'What is the birth date? Say day, month and year.');
      case 'celular': return tx('¿Cuál es el celular?', "What's the phone number?");
      case 'correo': return tx('¿Cuál es el correo?', "What's the email?");
      case 'curp': return tx('¿Cuál es la CURP? Si es más fácil, escríbela en su campo y di «sigue».', "What's the CURP? If it's easier, type it in its field and say “next”.");
      default: if (c.tipo === 'persona') return tx('¿De quién se trata? Dime su nombre.', 'Who is it? Tell me the name.');
        if (c.tipo === 'dias') return tx('¿Qué días?', 'Which days?');
        return c.tipo === 'opcion' || c.tipo === 'lista' ? tx(`¿Qué eliges en ${nombreDe(c)}?`, `What do you choose for ${nombreDe(c)}?`) : tx(`¿Qué pongo en ${nombreDe(c)}?`, `What should I put in ${nombreDe(c)}?`);
    }
  }
  const problema = (c: Campo, tipo: TipoCampo): string => ({
    telefono: tx('No entendí completo el celular. Dímelo otra vez, dígito por dígito.', "I didn't get the whole phone number. Say it again, digit by digit."),
    correo: tx('Ese correo no me quedó claro. Dilo así: «ana arroba gmail punto com».', 'I didn\'t get that email. Say it like: “ana at gmail dot com”.'),
    fecha: c.es === 'nacimiento' ? tx('Necesito día, mes y año, como «15 de marzo de 1998».', 'I need day, month and year, like “March 15 1998”.') : tx('No entendí la fecha. Dila así: «3 de enero».', 'I didn\'t get the date. Say it like “January 3”.'),
    hora: tx('No entendí la hora. Dila así: «6 y media de la tarde».', 'I didn\'t get the time. Say it like “6:30 pm”.'),
    curp: tx('Eso no parece una CURP: lleva 18 letras y números. Para cambiar otro dato, dime cuál, como «el nombre es Ana».', 'That doesn\'t look like a CURP: it has 18 letters and numbers. To change something else, tell me which, like “the name is Ana”.'),
    numero: tx(`En ${nombreDe(c)} va un número.`, `${c.etiqueta} needs a number.`),
    opcion: tx(`No encontré esa opción en ${nombreDe(c)}.`, `I couldn't find that option in ${nombreDe(c)}.`),
    lista: tx(`No encontré esa opción en ${nombreDe(c)}.`, `I couldn't find that option in ${nombreDe(c)}.`),
    casilla: tx('No te entendí.', "I didn't get that."),
    dias: tx('No entendí los días. Dilos así: «lunes y miércoles».', 'I didn\'t get the days. Say it like “Monday and Wednesday”.'),
    persona: tx('No encontré a una sola persona con ese nombre. Dime nombre y apellido.', "I couldn't find just one person with that name. Tell me first and last name."),
    nombre: tx('No entendí el nombre.', "I didn't get the name."),
    texto: tx('No te entendí.', "I didn't get that."),
  }[tipo]);

  /** Lo que falta: primero lo obligatorio; si el formulario no marca nada, todo lo vacío. */
  function faltantes(campos = leerCampos()): Campo[] {
    const suyo = reciente?.isConnected ? reciente.closest('form') : null; // con dos formularios juntos, solo se pregunta por el que está llenando
    const vacios = campos.filter((c) => c.vacio && !saltados.has(c.clave) && (!suyo || !c.el.closest('form') || suyo.contains(c.el)));
    return campos.some((c) => c.requerido) ? vacios.filter((c) => c.requerido) : vacios;
  }
  async function preguntar(c: Campo, antes: string): Promise<RespuestaFormulario> {
    guiando = true;
    preguntado = c.clave;
    destino.aLaVista();
    senalar(c.el);
    const opciones = c.tipo === 'opcion' || c.tipo === 'lista' || c.tipo === 'persona' ? await opcionesDe(c) : [];
    if ((c.tipo === 'opcion' || c.tipo === 'lista') && !opciones.length) { saltados.add(c.clave); return seguir(antes); }
    const texto = [antes, pregunta(c)].filter(Boolean).join(' ');
    const elegibles = opciones.slice(0, 5);
    return decir(texto, { leer: elegibles.length ? `${texto} ${enLista(elegibles)}.` : texto, opciones: [...elegibles.map((o) => ({ texto: o, mensaje: o })), ...ayudas()] });
  }
  async function seguir(antes = ''): Promise<RespuestaFormulario> {
    const falta = soloPedido ? undefined : faltantes()[0];
    return falta ? preguntar(falta, antes) : cerrar(antes);
  }
  function cerrar(antes = ''): RespuestaFormulario {
    const campos = leerCampos();
    const pendientes = campos.filter((c) => c.vacio && c.requerido).map(nombreDe);
    const orden = activa;
    detener();
    activa = orden; // ya está lleno, pero todavía se puede corregir
    destino.aLaVista();
    const boton = botonFinal(reciente);
    if (boton) senalar(boton);
    const toca = boton ? tx(`Revisa los datos y toca «${boton.textContent!.trim()}».`, `Check the details and tap “${boton.textContent!.trim()}”.`) : tx('Revisa los datos antes de guardar.', 'Check the details before saving.');
    return decir([antes, pendientes.length ? tx(`Aún falta ${enLista(pendientes)}.`, `Still missing: ${enLista(pendientes)}.`) : tx('Eso es todo lo necesario.', "That's everything needed."), toca].filter(Boolean).join(' '), { gesto: pendientes.length ? undefined : 'feliz' });
  }

  async function enOtroCampo(menos: Campo, valor: string): Promise<string | null> {
    for (const c of leerCampos()) {
      if (!c.vacio || c.clave === menos.clave || c.tipo === menos.tipo || !['correo', 'fecha', 'curp', 'telefono'].includes(c.tipo)) continue;
      const r = await llenarCampo(c, valor);
      if (!r.problema) { escritos.add(c.clave); return `${nombreDe(c)}: ${r.valor}`; }
    }
    return null;
  }

  /** Escribe lo dicho y cuenta qué quedó y qué no. */
  async function llenar(antes: string, partes: Parte[], previos: string[] = []): Promise<RespuestaFormulario> {
    const campos = leerCampos();
    const tareas: Parte[] = partes.filter((p) => p.valor);
    const asignado = (es: Campo['es']) => partes.some((p) => p.campo.es === es);
    // «Ana Pérez López» de corrido: se reparte si hay campos de apellido y no los dijo aparte.
    const repartir = ({ campo: c, valor, literal, apellidos }: Parte): Parte[] => {
      const [paterno, materno] = [campos.find((x) => x.es === 'paterno'), campos.find((x) => x.es === 'materno')];
      const limpio = c.tipo === 'nombre' && !literal ? limpiarNombre(valor, c.es === 'nombres') : null;
      if (!limpio) return [{ campo: c, valor }];
      if (c.es === 'nombres' && paterno && !asignado('paterno') && (paterno.vacio || enPiezas(limpio).length > 2)) {
        const [n, p, m] = separarNombre(limpio);
        return [{ campo: c, valor: n }, ...(p ? [{ campo: paterno, valor: p }] : []), ...(m && materno && !asignado('materno') ? [{ campo: materno, valor: m }] : [])];
      }
      // «Apellidos Guadalupe Gutiérrez», o los dos de corrido cuando preguntó el paterno.
      const piezas = enPiezas(limpio);
      if (c.es === 'paterno' && materno && piezas.length === 2 && !asignado('materno') && (apellidos || !partes.length)) return [{ campo: c, valor: piezas[0]! }, { campo: materno, valor: piezas[1]! }];
      return [{ campo: c, valor: limpio }];
    };
    const anterior = campos.find((c) => c.clave === preguntado);
    if (antes && anterior && !partes.some((p) => p.campo.clave === anterior.clave)) tareas.unshift({ campo: anterior, valor: antes });
    const hechos: string[] = [...previos];
    const fallas: { campo: Campo; tipo: TipoCampo }[] = [];
    let ultimo: Campo | null = null;
    const puestos = tareas.flatMap(repartir);
    for (const t of puestos) {
      const campo = leerCampos().find((c) => c.clave === t.campo.clave) ?? t.campo; // elegir algo pudo redibujar la pantalla
      const r = await llenarCampo(campo, t.valor);
      if (r.problema && !partes.length) {
        // Pidió la CURP y le dijeron la fecha: si el dato solo puede ser de otro campo vacío, va ahí.
        const otro = await enOtroCampo(campo, t.valor);
        if (otro) { hechos.push(otro); continue; }
      }
      if (r.problema) fallas.push({ campo, tipo: r.problema });
      else { hechos.push(`${nombreDe(campo)}: ${r.valor}`); saltados.delete(campo.clave); escritos.add(campo.clave); ultimo = campo; reciente = campo.el; }
    }
    // Un segundo nombre que había quedado como apellido: al decir el nombre completo, se quita de ahí.
    const nombre = puestos.find((x) => x.campo.es === 'nombres');
    const apellido = leerCampos().find((c) => c.es === 'paterno' && !c.vacio);
    if (nombre && apellido && !puestos.some((x) => x.campo.es === 'paterno') && escritos.has(apellido.clave) && plano(nombre.valor).split(' ').includes(plano((apellido.el as HTMLInputElement).value))) vaciarCampo(apellido);
    destino.aLaVista();
    const listo = hechos.length ? tx(`Puse ${enLista(hechos)}.`, `I set ${enLista(hechos)}.`) : '';
    const falla = fallas[0];
    if (falla) return preguntarDeNuevo(falla.campo, [listo, problema(falla.campo, falla.tipo)].filter(Boolean).join(' '));
    const sinValor = partes.find((p) => !p.valor); // «cambia el correo», sin decir cuál
    if (sinValor) return preguntar(sinValor.campo, listo);
    if (guiando) return seguir(listo);
    if (ultimo) senalar(ultimo.el);
    return decir(listo, { gesto: 'feliz' });
  }
  async function preguntarDeNuevo(c: Campo, texto: string): Promise<RespuestaFormulario> {
    const r = await preguntar(c, texto);
    const leer = r.leer.slice(r.texto.length);
    return { ...r, texto, leer: texto + leer };
  }

  async function esperarFormulario(ruta: string): Promise<boolean> {
    for (let n = 0; n < 80; n++) {
      if (destino.estaEn(ruta) && leerCampos().length >= 3) return true;
      await new Promise((r) => { window.setTimeout(r, 100); });
    }
    return false;
  }
  function borrarEscrito(): boolean {
    const mios = leerCampos().filter((c) => escritos.has(c.clave) && !c.vacio && vaciarCampo(c));
    escritos.clear();
    return mios.length > 0;
  }
  async function registrar(resto: string, ruta: string): Promise<RespuestaFormulario> {
    if (!destino.estaEn(ruta)) destino.ir(ruta);
    detener();
    borrarEscrito();
    if (!(await esperarFormulario(ruta))) return decir(tx('La pantalla de registro tardó en abrir. Cuando la veas, dime «ayúdame a llenar».', 'The sign-up screen is taking a while. When you see it, say “help me fill this”.'));
    guiando = true;
    const puesto = ruta === 'register-staff' ? PUESTOS.find(([r]) => r.test(plano(resto).split(' ').slice(0, 4).join(' '))) : undefined;
    const rol = puesto && leerCampos().find((c) => c.tipo === 'opcion' && /^(?:rol|puesto|system role|role)\b/.test(plano(c.etiqueta)));
    if (rol) { const n = (await opcionesDe(rol)).find((x) => puesto[1].test(plano(x))); if (n) { await llenarCampo(rol, n); await pausa(150); } }
    const campos = leerCampos();
    const { antes, partes } = partirFrase(resto, campos, true);
    const nombres = campos.find((c) => c.es === 'nombres');
    if (antes && nombres && !partes.some((p) => p.campo === nombres)) partes.unshift({ campo: nombres, valor: antes });
    return partes.length ? llenar('', partes) : seguir(tx('Vamos a llenarlo juntos.', "Let's fill it in together."));
  }

  /* ── Órdenes: ir a la pantalla, abrir el formulario y llenarlo ── */
  const pausa = (ms: number) => new Promise<void>((r) => { window.setTimeout(r, ms); });
  async function hasta<T>(leer: () => T | null | undefined | false, ms = 8000): Promise<T | null> {
    for (let n = 0; n <= ms / 100; n++) {
      const v = leer();
      if (v) return v;
      await pausa(100);
    }
    return null;
  }
  /** Espera a que la pantalla deje de dibujarse: si se toca antes, al terminar de cargar cierra lo que se abrió. */
  function calma(quieta = 450, tope = 3500): Promise<void> {
    return new Promise((r) => {
      let reloj = window.setTimeout(fin, quieta);
      const limite = window.setTimeout(fin, tope);
      const ojo = new MutationObserver(() => { window.clearTimeout(reloj); reloj = window.setTimeout(fin, quieta); });
      ojo.observe(document.querySelector('main') ?? document.body, { childList: true, subtree: true });
      function fin() { window.clearTimeout(reloj); window.clearTimeout(limite); ojo.disconnect(); r(); }
    });
  }
  const esPersona = (o: Orden) => o.busca === 'persona';
  const preguntaQuien = (o: Orden) => (esPersona(o) ? tx('¿De quién? Dime su nombre.', 'Who for? Tell me the name.') : tx('¿Cuál? Dime el nombre.', 'Which one? Tell me the name.'));
  const DIA_PESTANA = ['lun|mon', 'mar|tue', 'mie|wed', 'jue|thu', 'vie|fri', 'sab|sat', 'dom|sun'];

  /** Los renglones de la lista que se llaman así. Usa el buscador de la pantalla si lo hay. */
  async function hallar(o: Orden, nombre: string): Promise<Tocable[]> {
    await hasta(() => botonesQue(o.fila!).length || null);
    const parecidos = () => { const r = renglones(o.fila!).filter((x) => esDe(nombre, x.nombre)); const iguales = r.filter((x) => plano(x.nombre) === plano(nombre)); return iguales.length ? iguales : r; };
    // Lo que ya se ve puede no ser todo (hay páginas): siempre se busca.
    for (const intento of [nombre.split(' ')[0]!, nombre.slice(0, 3)]) {
      if (!buscarEnLista(intento)) return parecidos();
      await pausa(450);
      const r = await hasta(() => { const x = parecidos(); return x.length ? x : null; }, 1500);
      if (r) return r;
    }
    buscarEnLista('');
    return [];
  }
  async function ejecutar(leida: OrdenLeida, elegido?: Tocable, otraVez = false): Promise<RespuestaFormulario> {
    const { orden: o, nombre, resto } = leida;
    const [ruta = '', consulta] = o.ruta.split('?');
    detener();
    escritos.clear();
    reciente = null;
    const dentro = Boolean(o.dentro?.test(destino.camino?.() ?? '')) && !nombre;
    if (!elegido && !dentro) {
      const abierta = destino.estaEn(ruta) && ventanaAbierta();
      if (abierta) {
        if (!abierta.querySelector('[role="tablist"]')) return decir(tx('Primero guarda o cierra la ventana que está abierta y me lo vuelves a pedir.', 'First save or close the open window, then ask me again.'));
        [...abierta.querySelectorAll<HTMLElement>('button')].find((b) => /^(?:cerrar|close)$/.test(plano(b.getAttribute('aria-label') ?? '')))?.click(); // el expediente de otro socio: no tiene nada a medias
        await pausa(300);
      }
      if (!destino.estaEn(ruta) || consulta) destino.ir(o.ruta);
      if (!(await hasta(() => destino.estaEn(ruta)))) return decir(tx('La pantalla tardó en abrir. Inténtalo otra vez.', 'The screen is taking a while. Try again.'));
      destino.aLaVista();
      await hasta(() => document.querySelector('main')?.childElementCount, 3000);
      await calma();
    }
    if (o.busca && !dentro) {
      let fila = elegido;
      if (!fila) {
        if (o.porDia) {
          const dia = comoDias(resto)[0];
          const pestana = dia === undefined ? null : await hasta(() => botonesQue(new RegExp(`^(?:${DIA_PESTANA[dia]})[a-z]* ?\\d`))[0], 4000);
          if (pestana) { pestana.click(); await pausa(200); }
        }
        if (!nombre) { espera = { leida, opciones: [] }; return decir(preguntaQuien(o)); }
        let hallados = await hallar(o, nombre);
        if (!hallados.length && o.porDia && comoDias(resto)[0] === undefined) {
          // Sin decir el día: se busca en los demás de la semana.
          for (const dia of DIA_PESTANA) {
            botonesQue(new RegExp(`^(?:${dia})[a-z]* ?\\d`))[0]?.click();
            await pausa(120);
            hallados = renglones(o.fila!).filter((x) => esDe(nombre, x.nombre));
            if (hallados.length) break;
          }
        }
        if (!hallados.length) {
          espera = { leida, opciones: [] };
          return decir(tx(`No encontré «${nombre}» en esta lista. Dime el nombre otra vez.`, `I couldn't find “${nombre}” in this list. Tell me the name again.`), { gesto: 'triste' });
        }
        if (hallados.length > 1) {
          espera = { leida, opciones: hallados };
          const nombres = hallados.slice(0, 5).map((x) => x.nombre);
          return decir(tx('Encontré varias opciones. ¿Cuál es?', 'I found several. Which one?'), { leer: tx(`Encontré varias: ${enLista(nombres)}. ¿Cuál es?`, `I found several: ${enLista(nombres)}. Which one?`), opciones: nombres.map((n) => ({ texto: n, mensaje: n })) });
        }
        fila = hallados[0]!;
      }
      fila.el.click();
      await pausa(150);
      await calma();
    }
    let previa: HTMLElement | undefined;
    for (const [n, dice] of (o.abre ?? []).entries()) {
      const zona = () => ventanaAbierta() ?? undefined;
      let yaAbrio = false;
      const boton = await hasta(() => {
        const b = botonesQue(dice, zona())[0] ?? (n ? null : botonesQue(dice)[0]);
        yaAbrio = !b && n > 0 && Boolean(previa) && zona() !== previa && leerCampos().length > 0; // la pestaña ya abrió su ventana
        return b ?? (yaAbrio || null);
      }, n ? 4000 : 7000);
      if (yaAbrio) break;
      previa = zona();
      if (!(boton instanceof HTMLElement)) {
        // Ya estaba abierto (el botón cambia a «Ocultar»), o este puesto no lo tiene.
        if (o.titulo && leerCampos().some((c) => o.titulo!.test(plano(c.etiqueta)))) break;
        return decir(tx('Te dejé en la pantalla, pero no encontré cómo abrirlo. Puede que tu puesto no tenga ese permiso.', "I took you to the screen but couldn't open it. Your role may not have that permission."));
      }
      if (boton.getAttribute('aria-selected') !== 'true' && boton.getAttribute('aria-expanded') !== 'true') boton.click();
      await pausa(200);
    }
    if (o.abre) await hasta(() => !hayVentana() || ventanaAbierta()); // la ventana aún trae su lista
    if (!(await hasta(() => leerCampos().length || null))) return sinFormulario();
    if (o.cargado) await hasta(() => leerCampos().some((c) => !c.vacio && c.tipo !== 'casilla' && c.tipo !== 'opcion') || null, 5000);
    // Hay ventanas que piden sus datos al abrir: se espera a que dejen de salir campos.
    for (let n = 0, antes = -1, igual = 0; n < 25 && igual < (o.cargado ? 4 : 2); n++) {
      const ahora = leerCampos().length;
      igual = ahora === antes ? igual + 1 : 0;
      antes = ahora;
      await pausa(100);
    }
    if (o.suelto) await hasta(() => leerCampos().some((c) => o.suelto!.test(plano(c.etiqueta))) || null, 3000);
    const ventana = hayVentana();
    const r = await completar(leida);
    // La pantalla volvió a cargar y se llevó la ventana: se abre otra vez.
    if (ventana && !otraVez) { await pausa(500); if (!hayVentana()) return ejecutar(leida, undefined, true); }
    return r;
  }
  /** Llena todo lo que dijo: primero lo que se elige (puede mostrar más campos), luego lo que se escribe. */
  async function completar({ orden: o, resto, fijos }: OrdenLeida): Promise<RespuestaFormulario> {
    guiando = true;
    activa = o;
    const hechos: string[] = [];
    const puestos = new Set<string>();
    const anotar = (c: Campo, valor: string) => { hechos.push(`${nombreDe(c)}: ${valor}`); puestos.add(c.clave); escritos.add(c.clave); reciente = c.el; };
    let dicho = resto;
    let mensaje = '';
    if (o.libre) {
      const m = /(?:^|[\s,])(?:y )?(?:que (?:diga|dice)|diciendo(?:le)?(?: que)?|con (?:el )?mensaje|mensaje|saying)[\s:]+|:\s*/.exec(llano(dicho));
      if (m) { mensaje = dicho.slice(m.index + m[0].length).trim(); dicho = dicho.slice(0, m.index); }
    }
    dicho = preparar(dicho, o.id === 'record');
    const fallas: string[] = [];
    if (o.id === 'horario') {
      for (const h of horarioPorDia(dicho)) {
        const de = (tipo: TipoCampo, n = 0) => leerCampos().filter((c) => c.tipo === tipo && comoDias(c.etiqueta)[0] === h.dia)[n];
        const abierto = de('casilla');
        if (abierto) anotar(abierto, (await llenarCampo(abierto, h.abre ? 'si' : 'no')).valor ?? '');
        for (const [n, v] of [h.abre, h.cierra].entries()) { const c = v ? de('hora', n) : undefined; if (c) { const r = await llenarCampo(c, v); if (r.valor) anotar(c, r.valor); } }
      }
      return hechos.length ? cerrar(tx('Puse el horario que me dijiste.', 'I set the hours you told me.')) : decir(tx('Dime los días y las horas, como «lunes a viernes de 6 a 22 y domingo cerrado».', 'Tell me days and hours, like “Monday to Friday from 6 to 22, Sunday closed”.'));
    }
    for (const [cual, valor] of fijos) {
      const c = await hasta(() => leerCampos().find((x) => cual.test(plano(x.etiqueta)) && !puestos.has(x.clave)), 3000);
      if (!c) continue;
      const r = await llenarCampo(c, valor);
      if (r.valor) anotar(c, r.valor); else fallas.push(problema(c, r.problema!));
      await pausa(80);
    }
    for (let vuelta = 0; vuelta < 3; vuelta++) {
      const antes = puestos.size;
      for (const c of leerCampos().filter((x) => ['opcion', 'lista', 'dias', 'casilla'].includes(x.tipo) && !puestos.has(x.clave))) {
        if (!/[a-z]/.test(llano(dicho))) break;
        if (c.tipo === 'casilla') {
          const m = casillasDichas(dicho, [c])[0];
          if (m) { anotar(c, (await llenarCampo(c, m.valor)).valor ?? ''); dicho = `${dicho.slice(0, m.desde)} ¦ ${dicho.slice(m.hasta)}`; }
          continue;
        }
        if (c.tipo === 'dias') {
          const m = [...llano(dicho).matchAll(new RegExp(FRASE_DIAS, 'g'))].find((x) => comoDias(x[0]).length);
          if (m) { const r = await llenarCampo(c, m[0]); if (r.valor) { anotar(c, r.valor); dicho = `${dicho.slice(0, m.index)} ¦ ${dicho.slice(m.index + m[0].length)}`; } }
          continue;
        }
        const opciones = await opcionesDe(c);
        const nombrada = partirFrase(dicho, leerCampos()).partes.find((p) => p.campo.clave === c.clave && p.valor);
        let n = nombrada ? cualOpcion(nombrada.valor.split(/[¦,]/)[0]!, opciones) : -1;
        const dentro = opcionDicha(dicho, opciones);
        if (n < 0 && dentro) n = dentro.n;
        if (n < 0) continue;
        const r = await llenarCampo(c, opciones[n]!);
        if (!r.valor) continue;
        anotar(c, r.valor);
        if (dentro) dicho = quitarOpcion(dicho, dentro.desde, dentro.hasta);
        await pausa(60);
      }
      if (puestos.size === antes) break;
    }
    const campos = leerCampos().filter((c) => !puestos.has(c.clave));
    const horas = campos.filter((c) => c.tipo === 'hora');
    const partes: Parte[] = [];
    const paraMensaje = mensaje && campos.find((c) => o.libre!.test(plano(c.etiqueta)));
    if (paraMensaje) partes.push({ campo: paraMensaje, valor: mensaje, literal: true });
    const personas = campos.some((c) => c.es === 'nombres');
    const reparto = repartirOrden(dicho, campos.filter((c) => c !== paraMensaje), personas ? { ...o, titulo: undefined } : o);
    partes.push(...reparto.partes.filter((p) => p.valor));
    // Solo dijo a qué hora empieza: si el fin quedó antes, se pone una hora después.
    const empieza = partes.find((p) => p.campo === horas[0]);
    if (empieza && horas.length === 2 && !partes.some((p) => p.campo === horas[1])) {
      const h = comoHora(empieza.valor);
      const fin = horas[1]!.el;
      if (h && horas[1]!.el.dataset.fito !== 'hora' && (fin as HTMLInputElement).value <= h && h < '23') partes.push({ campo: horas[1]!, valor: `${String(Number(h.slice(0, 2)) + 1).padStart(2, '0')}${h.slice(2)}`, literal: true });
    }
    const inicio = [hechos.length && !partes.length ? tx(`Puse ${enLista(hechos)}.`, `I set ${enLista(hechos)}.`) : '', ...fallas].filter(Boolean).join(' ');
    soloPedido = Boolean(o.sinPreguntas || (partes.length + hechos.length && (o.cargado || !leerCampos().some((c) => c.requerido))));
    if (o.sinPreguntas && !reciente) reciente = campos[0]?.el ?? null;
    if (partes.length) return llenar('', partes, hechos);
    if (o.sinPreguntas && !hechos.length) return decir(tx('Aquí están tus datos. Dime qué cambio, por ejemplo «objetivo bajar de peso», y después guárdalo.', 'Here is your information. Tell me what to change, then save it.'));
    return seguir(inicio || tx('Ya está abierto. Dime los datos o te voy preguntando.', 'It\'s open. Tell me the details or I\'ll ask one by one.'));
  }
  /** La respuesta a «¿de quién?» o «¿cuál?». */
  async function contestar(dicho: string): Promise<RespuestaFormulario | null> {
    const { leida, opciones } = espera!;
    const t = plano(dicho);
    if (LISTO.test(t) || SALTA.test(t)) { detener(); return decir(tx('Está bien, lo dejamos.', 'All right, never mind.')); }
    if (PREGUNTA.test(t)) return null;
    const nombre = dicho.replace(/^\s*(?:(?:a|al|de|del|la|el|es|para|con)\s+)+/i, '').replace(/[.,;¿?¡!]+/g, ' ').trim();
    const suyas = opciones.filter((x) => x.el.isConnected && esDe(nombre, x.nombre));
    const exacta = suyas.find((x) => plano(x.nombre) === t) ?? (suyas.length === 1 ? suyas[0] : undefined);
    return ejecutar({ ...leida, nombre }, exacta);
  }

  /** Lo que se puede vender se pone en la venta actual; cobrar lo toca la persona. */
  const VENDE = /^(?:vende(?:r|le|me)?|venta de|registra(?:r)? (?:una |la )?venta(?: de)?|cobra(?:r|me)?(?= \d+ [a-z])|sell)(?![a-z])/;
  async function vender(resto: string): Promise<RespuestaFormulario> {
    detener();
    if (ventanaAbierta()) return decir(tx('Primero cierra la ventana que está abierta y me lo vuelves a pedir.', 'First close the open window, then ask me again.'));
    if (!destino.estaEn('pos')) destino.ir('pos');
    destino.aLaVista();
    const pestana = await hasta(() => destino.estaEn('pos') && botonesQue(/^(?:vender|sell)$/)[0]);
    pestana?.click();
    const UNO = /^(?:agregar|add) (?!un[oa] |one )/;
    await hasta(() => botonesQue(UNO).length || null);
    const quien = /\s(?:a|para)\s+(?!un|una|el|la|\d)([^\d,]+?)(?=\s+(?:con|en|y|paga)\b|$)/i.exec(resto);
    const lista = preparar(quien ? resto.replace(quien[0], ' ') : resto).replace(/\s(?:en|con|pag\w+(?: con| en)?)\s+(?:efectivo|tarjeta|transferencia|terminal).*$/i, '');
    const puestos: string[] = [];
    const faltan: string[] = [];
    for (const trozo of lista.split(/\s*(?:,|\sy\s|\se\s|\sand\s)\s*/i).map((x) => x.trim()).filter(Boolean)) {
      const m = /^(?:(\d+)|una?|el|la|los|las)?\s*(?:piezas? de |unidades? de )?(.+)$/i.exec(trozo)!;
      const cosas = renglones(UNO).filter((x) => esDe(m[2]!, x.nombre.replace(/^(?:agregar|add)\s+/i, '')));
      const cosa = cosas.find((x) => plano(x.nombre).replace(UNO, '') === plano(m[2]!)) ?? (cosas.length === 1 ? cosas[0] : undefined);
      if (!cosa) { faltan.push(m[2]!); continue; }
      const cuantos = Math.min(Number(m[1] ?? 1), 50);
      let n = 0;
      for (; n < cuantos; n++) { const b = botonesQue(UNO).find((x) => x === cosa.el); if (!b) break; b.click(); await pausa(20); }
      puestos.push(`${n} ${cosa.nombre.replace(/^(?:agregar|add)\s+/i, '')}`);
      if (n < cuantos) faltan.push(tx(`${cuantos - n} de ${m[2]} (no hay más existencia)`, `${cuantos - n} of ${m[2]} (out of stock)`));
    }
    const dichos = puestos.length ? [tx(`Puse en la venta ${enLista(puestos)}.`, `Added to the sale: ${enLista(puestos)}.`)] : [];
    if (faltan.length) dichos.push(tx(`No pude poner ${enLista(faltan)}; revisa el nombre exacto.`, `I couldn't add ${enLista(faltan)}; check the exact name.`));
    if (puestos.length) {
      for (const c of leerCampos()) {
        if (c.tipo === 'persona' && quien) { const r = await llenarCampo(c, quien[1]!); dichos.push(r.valor ? tx(`Socio: ${r.valor}.`, `Member: ${r.valor}.`) : problema(c, 'persona')); }
        if (c.tipo === 'opcion' && /^metodo de pago|^payment method/.test(plano(c.etiqueta))) { const o = opcionDicha(resto, await opcionesDe(c)); if (o) dichos.push(`${c.etiqueta}: ${(await llenarCampo(c, (await opcionesDe(c))[o.n]!)).valor}.`); }
      }
      const cobrar = botonesQue(/^(?:cobrar|charge)\b/)[0];
      if (cobrar) senalar(cobrar);
      dichos.push(tx('Revisa y toca «Cobrar».', 'Check it and tap “Charge”.'));
    }
    return decir(dichos.join(' '), { gesto: puestos.length ? 'feliz' : 'triste' });
  }
  /** «Agrega sentadilla 4 series de 12 con 60 kilos», con una rutina abierta en sus días. */
  const EJERCICIO = /^(?:agrega(?:r|le)?|pon(?:er|le)?|anade|mete(?:r)?|add)(?: (?:el|un|otro|the|an))?(?: ejercicio(?: de)?| exercise)?\s+(?=.*(?:\bseries\b|\breps\b|repeticiones|\d ?x ?\d|\bsets\b))/;
  async function ponerEjercicio(resto: string): Promise<RespuestaFormulario | null> {
    const ultima = () => [...document.querySelectorAll<HTMLElement>('[data-fito-renglon="ejercicio"]')].pop();
    if (!ultima()) {
      const paso = botonesQue(/^2? ?(?:dias y ejercicios|days and exercises)/, document)[0];
      if (!paso) return null;
      paso.click();
      if (!(await hasta(ultima, 2000))) return cerrar(tx('Antes falta algo de este paso.', 'Something is missing in this step first.'));
    }
    if (!leerCampos(ultima()!)[0]?.vacio) { botonesQue(/^(?:escribir otro|write another|type another)$/, document)[0]?.click(); await pausa(120); }
    const fila = ultima()!;
    const campos = leerCampos(fila);
    const { partes } = repartirOrden(preparar(resto, true), campos, { titulo: /^(?:ejercicio|exercise)/ });
    const hechos: string[] = [];
    for (const p of partes) { const r = await llenarCampo(p.campo, /^(?:carga|load)/.test(plano(p.campo.etiqueta)) ? `${p.valor} kg` : p.valor); if (r.valor) hechos.push(`${nombreDe(p.campo)}: ${r.valor}`); }
    senalar(fila);
    return decir(hechos.length ? tx(`Puse ${enLista(hechos)}. Dime otro ejercicio o revisa y guarda.`, `I set ${enLista(hechos)}. Tell me another exercise, or check and save.`) : tx('No entendí el ejercicio.', "I didn't get the exercise."));
  }

  async function ayudarALlenar(): Promise<RespuestaFormulario | null> {
    saltados.clear();
    if (leerCampos().length) {
      guiando = true;
      const r = await seguir(tx('Claro, vamos uno por uno.', "Sure, let's go one by one."));
      return guiando ? r : decir(tx('Todo está lleno. Dime qué cambio, por ejemplo «cambia el correo».', 'Everything is filled in. Tell me what to change, like “change the email”.'));
    }
    const botones = botonesNuevo();
    if (botones.length === 1) return abrir(botones[0]!);
    if (botones.length > 1) {
      const nombres = botones.slice(0, 5).map((b) => b.textContent!.trim());
      return decir(tx('¿Qué quieres llenar?', 'What do you want to fill in?'), { leer: tx(`¿Qué quieres llenar? ${enLista(nombres)}.`, `What do you want to fill in? ${enLista(nombres)}.`), opciones: nombres.map((n) => ({ texto: n, mensaje: n })) });
    }
    return sinFormulario();
  }
  async function abrir(boton: HTMLButtonElement): Promise<RespuestaFormulario> {
    detener();
    destino.aLaVista();
    boton.click();
    for (let n = 0; n < 20 && !leerCampos().length; n++) await new Promise((r) => { window.setTimeout(r, 100); });
    if (!leerCampos().length) return sinFormulario();
    guiando = true;
    return seguir(tx('Lo abrí. Vamos uno por uno.', "I opened it. Let's go one by one."));
  }
  function sinFormulario(): RespuestaFormulario {
    return decir(tx('Aquí no hay un formulario abierto. Ábrelo y dime «ayúdame a llenar».', 'There is no open form here. Open one and say “help me fill this”.'));
  }

  /** Respuesta de Fito si el mensaje era para llenar algo; null = que lo conteste el servidor. */
  async function atender(mensaje: string): Promise<RespuestaFormulario | null> {
    const dicho = limpiar(mensaje);
    const t = plano(dicho);
    const crudo = llano(dicho);

    // «Agregar tarifa», tal cual el botón que ve en pantalla: ese.
    const visto = !espera && !leerCampos().length ? botonesNuevo().find((b) => plano(b.textContent ?? '') === t) : undefined;
    if (visto) return abrir(visto);
    const otraOrden = leerOrden(dicho, destino.existe);
    if (espera && !otraOrden) { const r = await contestar(dicho); if (r) return r; }
    if (EJERCICIO.test(crudo)) { const r = await ponerEjercicio(dicho.normalize('NFC').slice(EJERCICIO.exec(crudo)![0].length)); if (r) return r; }
    if (VENDE.test(crudo) && !guiando && destino.existe('pos')) return vender(dicho.normalize('NFC').slice(VENDE.exec(crudo)![0].length).trim());
    // Con un formulario abierto, «cambia el correo a…» es para él.
    if (otraOrden && !(otraOrden.orden.suave && leerCampos().length && (guiando || !otraOrden.orden.busca) && partirFrase(dicho, leerCampos()).partes.length)) return ejecutar(otraOrden);

    if (!guiando && ordenAjena(dicho, destino.existe) && !leerOrden(dicho, destino.existe)) return decir(tx('Eso no le toca a tu puesto: no tienes esa pantalla. Pídeselo a gerencia o al dueño.', "Your role doesn't have that screen. Ask management or the owner."));

    const alta = ALTA.exec(crudo);
    if (alta) {
      const resto = dicho.normalize('NFC').slice(alta[0].length).trim();
      const r = plano(resto);
      const inicio = r.split(' ').slice(0, 4).join(' ');
      const ruta = PERSONAL.test(inicio) ? 'register-staff' : 'register-clients';
      const nuevo = PERSONAL.test(inicio) || SOCIO.test(inicio) || /^(?:con|a) (?:el |mi )?nombre\b|\bse llama\b|^llamad[oa]\b|^(?:me )?con (?:los |estos )?(?:datos|siguientes)|^named\b|^with (?:the )?name\b/.test(r)
        || (/^(?:registra|inscrib|da|register|enroll)/.test(alta[0]) && (/^a [a-z]/.test(r) || (/(?:me|rme)$/.test(alta[0]) && !r)));
      // «Registra un pago de Ana» o «inscríbeme a la clase» son otra cosa: las atiende el servidor.
      if (nuevo && !OTRA_COSA.test(inicio) && destino.existe(ruta)) return registrar(resto, ruta);
    }

    if (AYUDA.test(t) || /^(?:llenar|fill)$/.test(t)) return ayudarALlenar();
    const campos = leerCampos();
    if (!campos.length) { detener(); return null; }

    if (TODO.test(t) && (guiando || escritos.size)) {
      const habia = borrarEscrito();
      detener();
      guiando = true;
      return seguir(habia ? tx('Listo, borré lo que puse. Empezamos de nuevo.', "Done, I cleared what I wrote. Let's start over.") : tx('Aún no he escrito nada.', "I haven't written anything yet."));
    }
    if (guiando) {
      if (MAL.test(t)) return decir(tx('Perdón. Dime cuál corrijo, por ejemplo «el nombre es Silvestre Jesús».', 'Sorry. Tell me which one to fix, like “the name is Ana”.'));
      if (SALTA.test(t)) {
        const actual = campos.find((c) => c.clave === preguntado);
        if (actual?.vacio) saltados.add(preguntado);
        return seguir();
      }
      if (LISTO.test(t)) return cerrar();
      if (FALTA.test(t)) {
        const f = faltantes(campos);
        return f[0] ? preguntar(f[0], tx(`Falta ${enLista(f.map(nombreDe))}.`, `Missing: ${enLista(f.map(nombreDe))}.`)) : cerrar();
      }
      if (GUARDA.test(t)) return cerrar(tx('Guardar te toca a ti, para que lo revises antes.', 'Saving is up to you, so you can check it first.'));
    }
    const borra = BORRA.exec(crudo);
    if (borra) {
      const { partes, antes } = partirFrase(dicho.slice(borra[0].length), campos);
      const c = partes.length === 1 && !partes[0]!.valor && !antes ? partes[0]!.campo : null;
      if (c && vaciarCampo(c)) { destino.aLaVista(); senalar(c.el); return decir(tx(`Borré ${nombreDe(c)}.`, `I cleared ${nombreDe(c)}.`)); }
      return null;
    }

    // «Mejor de 7 a 8 y el cupo en 25»: retoca lo que la orden ya puso.
    const retoque = activa && !PREGUNTA.test(crudo) ? RETOCA.exec(crudo) : null;
    if (activa && retoque && (/\d/.test(preparar(dicho)) || comoDias(dicho).length)) return completar({ orden: { ...activa, titulo: undefined, libre: undefined, suelto: undefined, cargado: true }, nombre: '', resto: dicho.normalize('NFC').slice(retoque[0].length), fijos: [] });

    const verbo = VERBO.exec(crudo);
    const { antes, partes } = partirFrase(verbo ? dicho.normalize('NFC').slice(verbo[0].length) : dicho, campos, guiando);
    if (guiando) {
      // El micrófono a veces pone «¿…?» a lo que no es pregunta: cuenta cómo empieza la frase, no los signos.
      const pregunta = PREGUNTA.test(crudo.replace(/[¿?]/g, '')) || (/[¿?]/.test(mensaje) && !partes.length && t.split(' ').length > 4);
      if (partes.length && !pregunta) return llenar(antes, partes);
      if (pregunta || !antes) return null; // pregunta otra cosa a medio llenar: contesta el servidor y luego se sigue
      // La respuesta tal cual: aquí «de la Cruz» es apellido, no relleno.
      return llenar(/^(?:de|del|la|los|las)\s/.test(crudo) ? dicho : antes, []);
    }
    // Sin estar llenando, solo cuenta si es claro: «pon el precio en 350», no «el precio de la mensualidad».
    if (PREGUNTA.test(crudo) || /[¿?]/.test(mensaje) || !partes.length) return null;
    const ajeno = partes.some((p) => /^(?:de|del|of)\s/.test(llano(p.valor)));
    if (ajeno || (antes && verbo)) return null;
    return (verbo && partes.every((p) => p.valor || partes.length === 1)) || (partes.length > 1 && partes.every((p) => p.valor) && !antes) || (escritos.size > 0 && partes.every((p) => p.valor) && !antes && /(?:^|\s)(?:es|son|sea|va)\s/.test(crudo)) ? llenar('', partes) : null;
  }

  return { atender, detener, guiando: () => guiando, hayFormulario: () => leerCampos().filter((c) => c.vacio).length > 1 };
}
