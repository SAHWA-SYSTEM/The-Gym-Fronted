/**
 * Las órdenes que Fito sabe empezar solo: a qué pantalla va, qué botón abre el formulario y qué dato es cada cosa de la
 * frase. Aquí solo hay botones que ABREN algo; guardar, cobrar o enviar siempre lo toca la persona.
 * Si el puesto no tiene la pantalla, la orden no existe para él (la ruta no resuelve).
 */
import { llano, plano, cifras } from './dictadoCampos';

export interface Orden {
  id: string;
  /** Pantalla, sin el puesto: `pricing`, `rutinas?nueva=1`. */
  ruta: string;
  /** Cómo se pide; se compara con la frase en minúsculas y sin acentos. Lo que sigue son los datos. */
  dice: RegExp;
  /** A quién o a qué: se busca en la lista de la pantalla y se toca el botón de su renglón (`fila`). */
  busca?: 'persona' | 'cosa';
  fila?: RegExp;
  /** La lista está repartida en pestañas de días. */
  porDia?: boolean;
  /** Botones que se tocan, en orden, para que aparezca el formulario. */
  abre?: RegExp[];
  /** Pantalla que se abre al tocar el renglón: se reconoce si ya está en ella. */
  dentro?: RegExp;
  /** Campo para lo que sobra de la frase: «una clase DE YOGA». */
  titulo?: RegExp;
  /** Campo para un número suelto: «cambia la tarifa mensual A 400». */
  suelto?: RegExp;
  /** Campo para lo que va después de «que diga», «diciendo» o dos puntos. */
  libre?: RegExp;
  /** Las fechas sin año son de aquí en adelante. */
  futuro?: boolean;
  /** Trae datos ya guardados: hay que esperar a que carguen. */
  cargado?: boolean;
  /** Ya trae valores sugeridos: solo se cambia lo que se diga. */
  sinPreguntas?: boolean;
  /** Si hay un formulario abierto con ese campo, la frase es para él. */
  suave?: boolean;
  /** Lo que la frase ya decide: campo y valor. */
  fija?: (t: string) => [RegExp, string][];
}

const CREA = '(?:crea(?:r|me|le)?|haz(?:me|le)?|hacer|agrega(?:r|me|le)?|anad(?:e|ir|ele)|registra(?:r|me|le)?|nuev[oa]|pon(?:er|me|le)?|da(?:r)? de alta|programa(?:r|me)?|arma(?:r|me|le)?|captura(?:r)?|mete(?:r)?|apunta(?:r|me|le)?|anota(?:r|me|le)?|genera(?:r|me)?|define|definir|definele|sube|create|add|new|make|register|schedule)';
const CAMBIA = '(?:cambia(?:r|le|me)?|edita(?:r|le)?|modifica(?:r|le)?|actualiza(?:r|le)?|corrige(?:le)?|corregir|ajusta(?:r|le)?|pon(?:er|le|me)?|sube(?:le)?|baja(?:le)?|change|edit|update)';
const MANDA = '(?:manda(?:r|le|me|les)?|envia(?:r|le|les)?|escribe(?:le|les)?|escribir|redacta(?:r|le)?|haz(?:le)?|publica(?:r)?|send|write)';
const ART = '(?:\\s+(?:un|una|unos|unas|el|la|los|las|otr[oa]|nuev[oa]s?|su|sus|mi|mis|a|an|the|new|my))*';
const FIN = '(?![a-z0-9])';
const orden = (verbo: string, cosa: string) => new RegExp(`^${verbo}${ART}\\s+(?:${cosa})${FIN}(?:\\s+(?:nuev[oa]s?|new))?`);
const DATO = 'datos?|ficha|celular|telefono|correo(?: electronico)?|direccion|nombres?|apellidos?(?: (?:paterno|materno))?|fecha de nacimiento|nacimiento|curp|altura|codigo postal|colonia|calle|ciudad|contacto(?: de emergencia)?|phone|email|address|name';
const PERSONAL = '(?:emplead[oa]|personal|entrenador(?:a)?|coach|recepcionista|gerente|trabajador(?:a)?|employee|staff)';

export const ORDENES: Orden[] = [
  /* ── Caja y productos ── */
  { id: 'producto', ruta: 'pos', dice: orden(CREA, 'productos?|articulos?|mercancia|products?'), abre: [/^inventario\b|^inventory\b/, /^(?:nuevo producto|agregar producto|new product|add product)$/], titulo: /^nombre|^name/, suelto: /^precio|^price/ },
  { id: 'corte-caja', ruta: 'pos', dice: /^(?:(?:haz|hacer|hazme|registra|registrar|quiero|abre|realiza|realizar|el|un)\s+)*(?:(?:un|el|mi)\s+)?(?:corte de (?:la )?caja|arqueo(?: de caja)?|cash (?:cut|close))(?![a-z])|^(?:cierra|cerrar|cierre de) (?:la )?caja(?![a-z])/, abre: [/^ventas de hoy\b|^today/, /^(?:corte de caja|cash cut)$/], suelto: /contado|counted/ },
  /* ── Tarifas, promociones y cortes ── */
  { id: 'cambio-tarifa', ruta: 'payments', dice: new RegExp(`^(?:cambia(?:r|le)?|pon(?:er|le)?|pasa(?:r|lo|la)?|change)${ART}\\s+(?:tarifa|plan|membresia|paquete|mensualidad|rate)\\s+(?=(?:a|al|de|del)\\s+\\S.*\\s(?:a|por|to)\\s+(?:la |el )?[a-z])`), busca: 'persona', fila: /^(?:cobrar|charge)\b/, dentro: /\/pay\/\d+$/, abre: [/^(?:cambiar tarifa|change rate)$/], cargado: true },
  { id: 'promocion', ruta: 'pricing', dice: orden(CREA, 'promo(?:cion)?(?:es)?|oferta|promotion'), abre: [/^(?:nueva promocion|new promotion)$/], titulo: /^nombre|^name/, suelto: /^precio|^price/ },
  { id: 'tarifa', ruta: 'pricing', dice: orden(CREA, 'tarifas?|mensualidad|precio de inscripcion|rate'), abre: [/^(?:agregar tarifa|add rate)$/], titulo: /^nombre|^name/, suelto: /^precio|^price/ },
  { id: 'editar-tarifa', ruta: 'pricing', dice: new RegExp(`^${CAMBIA}${ART}(?:\\s+precio (?:de|del|a)(?: la| el)?)?\\s+(?:tarifa|promocion|mensualidad|rate)(?: de(?: la| el)?)?${FIN}`), busca: 'cosa', fila: /^(?:editar|edit)\b/, suelto: /^precio|^price/, cargado: true },
  { id: 'corte', ruta: 'cutoff-dates', dice: new RegExp(`^${CREA}${ART}\\s+(?:(?:fechas?|periodo|regla|dia|configuracion) de corte|corte(?! de (?:la )?caja)|cutoff date)${FIN}`) },
  { id: 'multa', ruta: 'fees', dice: new RegExp(`^(?:${CREA}|${CAMBIA}|cobra(?:r)?)${ART}\\s+(?:multas?|recargos?|penalizacion|late fee)(?: (?:por|de) (?:atraso|retraso|pago tardio))?${FIN}`), suelto: /^multa al terminar|^fine when grace/, cargado: true },
  /* ── Clases, eventos y horario ── */
  { id: 'editar-clase', ruta: 'weekly-classes', dice: new RegExp(`^(?:cambia(?:r|le)?|edita(?:r)?|modifica(?:r)?|mueve|mover|change|edit)${ART}(?:\\s+(?:horario|hora|cupo|instructor) (?:de|a)(?: la)?)?\\s+clase${FIN}`), busca: 'cosa', fila: /^(?:editar clase|edit class)$/, porDia: true, cargado: true },
  { id: 'clase', ruta: 'weekly-classes', dice: orden(CREA, 'clases?|sesion(?:es)?|class(?:es)?'), abre: [/^(?:nueva clase|crear clase|new class|create class)$/], titulo: /^nombre|^name/ },
  { id: 'evento', ruta: 'gym-events', dice: orden(CREA, 'eventos?|actividad(?:es)?|torneo|taller|event'), abre: [/^(?:nuevo evento|new event)$/], titulo: /nombre|titulo|name|title/, futuro: true },
  { id: 'festivo', ruta: 'gym-hours', dice: orden(`(?:${CREA}|${CAMBIA})`, 'dias? (?:festivo|feriado|inhabil|especial)s?|festivo|feriado|fecha especial|cierre especial|horario especial|holiday'), abre: [/^(?:agregar fecha|add date)$/], titulo: /^motivo|^reason/, futuro: true },
  { id: 'bloque', ruta: 'gym-hours', dice: orden(CREA, 'bloques?|franja|block'), abre: [/^(?:horario semanal|weekly schedule)/, /^(?:anadir bloque|add block)$/], titulo: /titulo|title/ },
  { id: 'horario', ruta: 'gym-hours', dice: new RegExp(`^(?:${CAMBIA}|${CREA}|abre)${ART}\\s+(?:horarios?(?: (?:de|del) (?:apertura|gimnasio|gym|sucursal))?(?!\\s+(?:de|del|a|al)\\s+(?:la |el )?(?:${PERSONAL}|clase))|gimnasio|gym|hours)${FIN}|^(?:abrimos|cerramos|abre|cierra|cerrar|abrir)(?=\\s+(?:de |los |el |todos ))`), cargado: true },
  /* ── Rutinas y entrenador ── */
  { id: 'asignar', ruta: 'rutinas', dice: new RegExp(`^asigna(?:r|le)?${ART}\\s+(?:rutinas?|plan)(?: de)?${FIN}`), busca: 'cosa', fila: /^(?:asignar a socios|assign to members)$/ },
  { id: 'ejercicio-biblioteca', ruta: 'rutinas', dice: orden(CREA, 'ejercicios? (?:a|en|para) (?:la )?biblioteca'), abre: [/^(?:ejercicios|exercises)$/, /^(?:agregar ejercicio|add exercise)$/], titulo: /^nombre|^name/ },
  { id: 'rutina', ruta: 'rutinas?nueva=1', dice: orden(CREA, 'rutinas?|plantilla|workout|routine'), titulo: /^nombre de la rutina|^routine name/ },
  { id: 'aviso', ruta: 'avisos', dice: orden(`(?:${MANDA}|${CREA})`, 'avisos?|comunicado|notice'), libre: /^mensaje|^message/, titulo: /^titulo|^title/, fija: (t) => (/^\s*(?:a|para) (?:todos|todas|mis socios)/.test(t) ? [] : /^\s*(?:a|para) (?:los|las) (?:de|inscritos)/.test(t) ? [[/^destinatarios|^recipients/, 'clase']] : []) },
  { id: 'mensaje-socio', ruta: 'clientes', dice: orden(MANDA, 'mensajes?|message|recado'), busca: 'persona', fila: /^(?:enviar mensaje a|send (?:a )?message to)\b/, libre: /^mensaje|^message/, titulo: /^titulo|^title/ },
  { id: 'meta', ruta: 'clientes', dice: orden(CREA, 'metas?(?! de alimentacion)|goal'), busca: 'persona', fila: /^(?:expediente de|record of|file of|.* file$)/, abre: [/^(?:metas|goals)\b/, /^(?:nueva meta|new goal)$/], titulo: /^descripcion|^description/, suelto: /^meta|^visitas/, futuro: true, fija: (t) => (/\b(?:visitas|asistencias|veces)\b/.test(t) ? [[/^tipo de meta|^goal type/, 'visitas']] : []) },
  { id: 'record', ruta: 'clientes', dice: orden(CREA, 'records?|marca|rm|pr'), busca: 'persona', fila: /^(?:expediente de|record of|file of|.* file$)/, abre: [/^(?:progreso|progress)\b/], titulo: /^ejercicio|^exercise/ },
  { id: 'medicion', ruta: 'clientes', dice: orden(`(?:${CREA}|${CAMBIA})`, 'medicion(?:es)?|medidas?(?= (?:de|a|del) )|peso(?= (?:de|a|del) [a-z])|measurements?'), busca: 'persona', fila: /^(?:expediente de|record of|file of|.* file$)/, abre: [/^(?:progreso|progress)\b/], suelto: /^peso|^weight/ },
  { id: 'nota', ruta: 'clientes', dice: orden(CREA, 'notas?|note'), busca: 'persona', fila: /^(?:expediente de|record of|file of|.* file$)/, abre: [/^(?:notas|notes)\b/], libre: /^texto de la nota|^note text/, titulo: /^texto de la nota|^note text/ },
  { id: 'nutricion', ruta: 'clientes', dice: orden(`(?:${CREA}|${CAMBIA})`, '(?:metas|plan) de alimentacion|plan (?:nutricional|de nutricion)|dieta|nutricion|calorias|nutrition plan'), busca: 'persona', fila: /^(?:expediente de|record of|file of|.* file$)/, abre: [/^(?:alimentacion|nutrition|meals)\b/, /^(?:definir metas|ajustar|set goals|adjust)$/], suelto: /^calorias|^calories/ },
  { id: 'expediente', ruta: 'clientes', dice: orden(`(?:${CREA}|${CAMBIA}|llena(?:r)?|completa(?:r)?)`, 'expediente|lesion(?:es)?|objetivo|restriccion(?:es)?|condicion(?:es)? de salud|contacto de emergencia'), busca: 'persona', fila: /^(?:expediente de|record of|file of|.* file$)/, abre: [/^(?:expediente|record|file)$/, /^(?:completar expediente|editar|complete (?:record|file)|edit)$/], cargado: true },
  /* ── Socios y personal ── */
  { id: 'anotar', ruta: 'weekly-classes', dice: /^(?:anota(?:r)?|inscrib(?:e|ir)|apunta(?:r)?|agenda(?:r)?|mete(?:r)?|reserva(?:r|le)?(?: (?:un )?lugar)?|book)\s+(?=(?:a|para)\s+.+\s(?:en|a|para|de)\s+(?:la |una )?clase)/, busca: 'cosa', fila: /^(?:anotar|book)$/, porDia: true },
  { id: 'cobrar', ruta: 'payments', dice: new RegExp(`^(?:(?:cobra(?:r|le)?|renueva(?:le|r)?|charge)(?:${ART}\\s+(?:membresia|mensualidad|pago|renovacion)(?: (?:de|a))?)?|(?:${CREA}|recibe|recibir|haz)${ART}\\s+(?:pagos?|cobros?|abonos?|renovacion|payment))${FIN}`), busca: 'persona', fila: /^(?:cobrar|charge)\b/, dentro: /\/pay\/\d+$/, suelto: /^monto a cobrar|^amount to charge/, cargado: true },
  { id: 'congelar', ruta: 'payments', dice: /^(?:congela(?:r|le)?|pausa(?:r|le)?|suspende(?:r|le)?|freeze)(?:\s+(?:la|su))?(?:\s+(?:membresia|mensualidad|cuenta|membership))?(?![a-z])/, busca: 'persona', fila: /^(?:cobrar|charge)\b/, dentro: /\/pay\/\d+$/, abre: [/^(?:congelar membresia|freeze membership)$/], suelto: /^dias|^days/, titulo: /^motivo|^reason/, cargado: true },
  { id: 'editar-personal', ruta: 'view-staff', dice: new RegExp(`^${CAMBIA}${ART}\\s+(?=(?:${DATO}|horario|especialidad|puesto|sueldo)\\s+(?:de|del|a|al)\\s+(?:la |el )?${PERSONAL}\\b)`), busca: 'persona', fila: /^(?:ver ficha|open profile)\b/, cargado: true },
  { id: 'editar-socio', ruta: 'view-clients', dice: new RegExp(`^${CAMBIA}${ART}\\s+(?=(?:${DATO})\\s+(?:de|del|a|al)\\s+[a-z])`), busca: 'persona', fila: /^(?:ver ficha|open profile)\b/, cargado: true, suave: true },
  { id: 'correo-masivo', ruta: 'bulk-email', dice: new RegExp(`^${MANDA}${ART}\\s+(?:correos?|emails?|mail)(?: masivo)?(?=\\s*$|\\s+(?:masivo|a (?:todos|todas|los|las|mis)\\b|\\S*\\s*(?:con|sobre|que|diciendo)\\b))(?: masivo)?`), libre: /^mensaje|^message/, titulo: /^asunto|^subject/, fija: (t) => (/(?:^|\s)a (?:todos|todas)(?! (?:los|las) (?!clientes|socios|miembros))/.test(t) ? [[/^destinatarios|^recipients/, 'todos los clientes']] : []) },
  { id: 'correo', ruta: 'view-clients', dice: orden(MANDA, 'correos?|emails?|mail'), busca: 'persona', fila: /^(?:correo|email)\b/, libre: /^mensaje|^message/, titulo: /^asunto|^subject/ },
  { id: 'sucursal', ruta: 'dashboard', dice: orden(CREA, 'sucursal(?:es)?|sedes?|gimnasios?|branch'), abre: [/^(?:nueva sucursal|agregar sucursal|registrar sucursal|nueva sede|agregar sede|agregar gimnasio|nuevo gimnasio|new branch|add branch)\b/], titulo: /^nombre|^branch/ },
  /* ── Socio ── */
  { id: 'comida', ruta: 'nutrition-plan', dice: new RegExp(`^(?:me )?(?:comi|desayune|almorce|cene|merende)${FIN}|^${CREA}${ART}\\s+(?:comidas?|desayuno|almuerzo|cena|colacion|meal)${FIN}`), titulo: /comiste|did you eat/, fija: (t) => { const m = /\b(desayun|almorc|almuerzo|cen[ae]|colacion|merend)/.exec(t); return m ? [[/^tipo de comida|^meal type/, ({ desayun: 'Desayuno', almorc: 'Almuerzo', almuerzo: 'Almuerzo', cena: 'Cena', cene: 'Cena', colacion: 'Colación', merend: 'Colación' } as Record<string, string>)[m[1]!]!]] : []; } },
  { id: 'mis-medidas', ruta: 'body-calculator', dice: new RegExp(`^(?:${CREA}|${CAMBIA}|guarda(?:r)?)(?:\\s+(?:mi|mis|my))\\s+(?:(?:medidas?|progreso|registro)${FIN}|(?=(?:peso|altura|cintura|cadera|pecho|cuello|brazos?|piernas?|muneca|grasa|masa)${FIN}))|^(?=(?:peso|mido) \\d)`), suave: true },
  { id: 'mi-dieta', ruta: 'nutrition-plan', dice: new RegExp(`^(?:${CREA}|${CAMBIA})\\s+(?:mi|un|my)\\s+(?:plan (?:de alimentacion|nutricional|de nutricion)|dieta|alimentacion|nutrition plan)${FIN}`), sinPreguntas: true },
  { id: 'mi-semana', ruta: 'my-routines', dice: new RegExp(`^${CREA}\\s+(?:mi|my)\\s+(?:semana|rutinas?(?: semanal)?|week|routine)(?: de (?:entrenamiento|ejercicios?))?${FIN}`), abre: [/^(?:armar por mi|build it for me)$/] },
  { id: 'soporte', ruta: 'help', dice: new RegExp(`^${MANDA}${ART}\\s+(?:mensaje|reporte|queja|duda|solicitud|message)\\s+(?:a|al|de|para) (?:soporte|ayuda|gimnasio|recepcion|support)${FIN}`), libre: /^mensaje|^descri|^message/, titulo: /^asunto|^subject/ },
  { id: 'mi-perfil', ruta: 'profile', dice: new RegExp(`^${CAMBIA}\\s+(?:mi|mis|my)\\s+(?:perfil${FIN}|profile${FIN}|(?=(?:${DATO}|biografia|especialidades|experiencia)${FIN}))`), cargado: true, suave: true },
];

/** Palabras con las que se termina un nombre. */
const CORTA = /^(?:con|por|en|para|que|diciendo|dice|y|e|el|la|los|las|a|al|un|una|asunto|mensaje|monto|peso|cintura|cadera|pecho|altura|es|son|sea|hoy|manana|ayer|desde|hasta|durante|efectivo|transferencia|tarjeta|se|su|sobre|with|for|by|to|that|today|saying)$/;
const NO_NOMBRE = /^(?:todos?|todas?|pesos|dias?|meses|semanas?|clase|las?|los|mes|quincena|efectivo|transferencia|tarjeta|terminal|corte|caja|pago|biblioteca|sentadilla|press|lunes|martes|miercoles|jueves|viernes|sabado|domingo|peso|asistencia|alimentacion|record|all|everyone)$/;
const TITULO = /^(?:soci[oa]|client[ea]|cliente|miembro|alumn[oa]|senor(?:a|ita)?|don|dona|emplead[oa]|entrenador(?:a)?|coach|recepcionista|gerente|member|client|trainer)$/;

/** Palabras seguidas desde `i` que forman un nombre; «de la Cruz» sigue, «de peso» no. */
function nombreDesde(palabras: { p: string; i: number; f: number }[], n: number): number {
  let k = n;
  while (k < palabras.length && k - n < 6) {
    const { p } = palabras[k]!;
    if (/\d/.test(p) || /\d/.test(cifras(p))) break;
    if (/^(?:de|del)$/.test(p) && k > n) {
      const s = palabras.slice(k + 1).find((x) => !/^(?:la|las|los|el)$/.test(x.p));
      if (!s || /\d/.test(cifras(s.p)) || CORTA.test(s.p) || NO_NOMBRE.test(s.p)) break;
      k = palabras.indexOf(s);
      continue;
    }
    if (CORTA.test(p) || (k === n && NO_NOMBRE.test(p))) break;
    k++;
    if (palabras[k - 1]!.f !== (palabras[k]?.i ?? 0) - 1) break; // una coma o dos puntos cortan
  }
  return k;
}
const enPalabras = (texto: string) => [...llano(texto).matchAll(/[a-z0-9@._'-]*[a-z0-9]/g)].map((m) => ({ p: m[0], i: m.index, f: m.index + m[0].length }));
/** Saca de la frase a quién se refiere: «… a la socia Ana Pérez 500 en efectivo» → «Ana Pérez» y lo demás. */
export function sacarPersona(texto: string): { nombre: string; resto: string } {
  texto = texto.normalize('NFC');
  const w = enPalabras(texto);
  for (let n = 0; n < w.length; n++) {
    if (!/^(?:a|al|de|del|para|to|for|of)$/.test(w[n]!.p)) continue;
    let k = n + 1;
    if (/^(?:la|el|the)$/.test(w[k]?.p ?? '') && TITULO.test(w[k + 1]?.p ?? '')) k++;
    if (TITULO.test(w[k]?.p ?? '')) k++;
    const fin = nombreDesde(w, k);
    if (fin > k) return { nombre: texto.slice(w[k]!.i, w[fin - 1]!.f), resto: `${texto.slice(0, w[n]!.i)} ${texto.slice(w[fin - 1]!.f)}`.trim() };
  }
  return { nombre: '', resto: texto };
}
/** Saca el nombre de una tarifa, clase o rutina dicho al principio: «mensual estudiante a 400». */
export function sacarCosa(texto: string): { nombre: string; resto: string } {
  texto = texto.normalize('NFC').replace(/^\s*(?:(?:de|del|la|el|a|llamad[oa])\s+)+/i, '');
  const w = enPalabras(texto);
  let k = 0;
  while (k < w.length && k < 7 && !/\d/.test(cifras(w[k]!.p)) && !(k && /^(?:lunes|martes|miercoles|jueves|viernes|sabados?|domingos?|hoy|manana)$/.test(w[k]!.p)) && !/^(?:a|al|por|en|con|para|que|hoy|manana|del|to|with|for)$/.test(w[k]!.p)) {
    k++;
    if (w[k] && w[k - 1]!.f !== w[k]!.i - 1) break;
  }
  return k ? { nombre: texto.slice(0, w[k - 1]!.f), resto: texto.slice(w[k - 1]!.f).trim() } : { nombre: '', resto: texto };
}

export interface OrdenLeida { orden: Orden; nombre: string; resto: string; fijos: [RegExp, string][] }
/** La orden que se dijo, o null. `existe`: si el puesto tiene esa pantalla. */
export function leerOrden(dicho: string, existe: (ruta: string) => boolean): OrdenLeida | null {
  dicho = cifras(dicho).trim();
  const t = llano(dicho);
  for (const orden of ORDENES) {
    const m = orden.dice.exec(t);
    if (!m || !existe(orden.ruta.split('?')[0]!)) continue;
    let resto = (orden.id === 'horario' ? dicho : dicho.slice(m[0].length)).trim();
    let nombre = '';
    const fijos = orden.fija?.(orden.id === 'comida' ? t : llano(resto)) ?? [];
    if (orden.id === 'anotar') {
      const c = /\s(?:en|a|para|de)\s+(?:la |una )?clase(?:\s+de)?(?![a-z])/.exec(llano(resto))!;
      const quien = sacarPersona(resto.slice(0, c.index)).nombre;
      if (!quien) continue;
      fijos.push([/^persona|^person/, quien]);
      resto = resto.slice(c.index + c[0].length).trim();
    }
    // «… mensual el día 10»: sin decir el periodo, el número es el día de corte y el periodo es todo el mes.
    if (orden.id === 'corte' && !/\bcorte|\bcutoff|\d\s*(?:al?|hasta|to)\s+(?:el\s+)?\d/.test(llano(resto))) resto = resto.replace(/(?:\b(?:para|en|on)\s+)?\b(?:el|los|the)\s+(?:d[ií]as?\s+|day\s+)?(\d{1,2}(?:\s*(?:,|y|and)\s*(?:el\s+)?\d{1,2})*)/i, 'desde 1 hasta 31 corte $1');
    if (orden.id === 'asignar') {
      const c = /(?:^|\s)(?:a|para)\s+(?!todos)/.exec(llano(resto));
      const quien = c ? sacarPersona(resto.slice(c.index)) : null;
      if (quien?.nombre) { fijos.push([/^socios|^members/, quien.nombre]); resto = `${resto.slice(0, c!.index)} ${quien.resto}`.trim(); }
    }
    if (orden.id === 'aviso' && !fijos.length) {
      const antes = resto.split(/:|\bque diga\b|\bdiciendo\b/i)[0]!;
      const quien = /^\s*(?:a|para)\s/.test(llano(antes)) && !/^\s*(?:a|para)\s+(?:todos|todas|mis)/.test(llano(antes)) ? sacarPersona(antes) : null;
      if (quien?.nombre) { fijos.push([/^destinatarios|^recipients/, 'elegidos'], [/^socios|^members/, quien.nombre]); resto = resto.slice(resto.indexOf(quien.nombre) + quien.nombre.length); }
    }
    if (orden.id === 'aviso' && !fijos.length) resto = resto.replace(/^\s*(?:a|para)\s+(?:todos|todas|mis|los|las)(?:\s+(?:mis|los|las))?(?:\s+(?:soci[oa]s|clientes|alumn[oa]s|miembros))?/i, '').trim();
    if (orden.busca) {
      // El mensaje puede traer otros nombres: solo cuenta lo que va antes.
      const corte = orden.libre ? (/:|(?:^|\s)(?:que diga|que dice|diciendo|asunto)(?![a-z])/.exec(llano(resto))?.index ?? resto.length) : resto.length;
      const s = (orden.busca === 'persona' ? sacarPersona : sacarCosa)(resto.slice(0, corte));
      nombre = s.nombre;
      resto = `${s.resto} ${resto.slice(corte)}`.trim();
    }
    if (orden.suave && orden.busca && !nombre) continue;
    // «Manda un mensaje a todos» no es a una persona.
    if (orden.busca === 'persona' && !nombre && /^(?:a|para) (?:todos|todas|los|las|mis)\b/.test(plano(resto))) continue;
    return { orden, nombre, resto, fijos };
  }
  return null;
}

/** Lo que pidió existe, pero es de otro puesto: se le dice en vez de adivinar otra cosa. */
export function ordenAjena(dicho: string, existe: (ruta: string) => boolean): boolean {
  const t = llano(cifras(dicho).trim());
  return ORDENES.some((o) => /^(?:producto|corte-caja|promocion|tarifa|editar-tarifa|corte|multa|festivo|sucursal|correo-masivo|editar-personal|rutina|asignar|cobrar|congelar)$/.test(o.id) && o.dice.test(t) && !existe(o.ruta.split('?')[0]!));
}
