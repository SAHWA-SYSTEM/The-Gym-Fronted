import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { leerOrden, ORDENES } from '@/utils/ordenesFito';
import { comoDias } from '@/utils/dictadoCampos';
import { horarioPorDia, opcionDicha, repartirOrden, preparar } from '@/utils/repartirFrase';
import { botonFinal, botonesNuevo, leerCampos, llenarCampo } from '@/utils/camposPantalla';
import { useLlenarFormulario } from '@/composables/useLlenarFormulario';

const GERENCIA = ['pos', 'payments', 'pricing', 'cutoff-dates', 'fees', 'weekly-classes', 'gym-events', 'gym-hours', 'view-clients', 'view-staff', 'bulk-email', 'dashboard', 'profile', 'register-clients', 'register-staff'];
const COACH = ['dashboard', 'clientes', 'rutinas', 'agenda', 'avisos', 'profile'];
const SOCIO = ['nutrition-plan', 'body-calculator', 'my-routines', 'help', 'profile', 'dashboard'];
const de = (pantallas: string[]) => (frase: string) => { const o = leerOrden(frase, (r) => pantallas.includes(r)); return o ? [o.orden.id, o.nombre] : null; };

describe('Qué se pidió', () => {
  it.each([
    ['agrega un producto Barra a 35 pesos', 'producto', ''],
    ['haz el corte de caja', 'corte-caja', ''], ['cierra la caja con 2500 contados', 'corte-caja', ''],
    ['crea una tarifa mensual estudiante de 350 pesos', 'tarifa', ''], ['nueva promoción verano 2x1 a 600', 'promocion', ''],
    ['cambia la tarifa mensual estudiante a 400', 'editar-tarifa', 'mensual estudiante'], ['cambia el precio de la tarifa semanal a ciento veinte', 'editar-tarifa', 'semanal'],
    ['cámbiale la tarifa a Ana Pérez a semanal', 'cambio-tarifa', 'Ana Pérez'], ['cambia la tarifa de Ana a mensual', 'cambio-tarifa', 'Ana'],
    ['crea una fecha de corte del 1 al 15', 'corte', ''], ['pon una multa de 50 pesos', 'multa', ''],
    ['crea una clase de yoga los lunes a las 7 de la mañana', 'clase', ''], ['cambia la clase de yoga a las 8', 'editar-clase', 'yoga'],
    ['anota a Luis Soto en la clase de yoga del martes', 'anotar', 'yoga'], ['inscribe a Ana a la clase de spinning', 'anotar', 'spinning'],
    ['nuevo evento torneo de pesas', 'evento', ''], ['agrega un día festivo el 25 de diciembre por navidad', 'festivo', ''],
    ['cambia el horario del gimnasio de lunes a viernes de 6 a 22', 'horario', ''], ['cerramos los domingos', 'horario', ''],
    ['Cobrar a un socio', 'cobrar', ''], ['cóbrale a Ana Pérez 500 en efectivo', 'cobrar', 'Ana Pérez'], ['registra un pago de Ana', 'cobrar', 'Ana'], ['registra un pago de quinientos de Juan de la Cruz', 'cobrar', 'Juan de la Cruz'],
    ['congela la membresía de Ana por 15 días', 'congelar', 'Ana'], ['cambia el celular de Ana Pérez a 481 111 1231', 'editar-socio', 'Ana Pérez'],
    ['actualiza el correo del socio Luis a luis@gmail.com', 'editar-socio', 'Luis'], ['cambia el horario del entrenador Beto de 6 a 14', 'editar-personal', 'Beto'],
    ['mándale un correo a Ana con asunto promoción', 'correo', 'Ana'], ['manda un correo a todos los activos con asunto cierre', 'correo-masivo', ''],
    ['agrega una sucursal', 'sucursal', ''], ['cambia mi celular a 481 111 1231', 'mi-perfil', ''],
  ])('gerencia: %s', (frase, id, nombre) => { expect(de(GERENCIA)(frase)).toEqual([id, nombre]); });
  it.each([
    ['Crear una rutina', 'rutina', ''], ['crea una rutina Hipertrofia de 8 semanas', 'rutina', ''], ['asigna la rutina fuerza total a Luis Soto', 'asignar', 'fuerza total'],
    ['ponle una meta a Luis de peso 75 kilos', 'meta', 'Luis'], ['registra la medición de Luis: peso 80, cintura 90', 'medicion', 'Luis'],
    ['anota un récord de Ana en sentadilla 100 kilos 5 repeticiones', 'record', 'Ana'], ['agrega una nota a Ana: le molesta la rodilla', 'nota', 'Ana'],
    ['manda un mensaje a Ana diciendo mañana no hay clase', 'mensaje-socio', 'Ana'], ['manda un aviso a todos: mañana cerramos', 'aviso', ''],
    ['define el plan de alimentación de Ana con 2000 calorías', 'nutricion', 'Ana'], ['actualiza el expediente de Ana', 'expediente', 'Ana'],
  ])('entrenador: %s', (frase, id, nombre) => { expect(de(COACH)(frase)).toEqual([id, nombre]); });
  it.each([
    ['Registrar una comida', 'comida', ''], ['comí dos huevos con avena 300 calorías', 'comida', ''], ['registra mi peso 72 kilos y altura 175', 'mis-medidas', ''],
    ['arma mi semana de entrenamiento', 'mi-semana', ''], ['crea mi plan de alimentación', 'mi-dieta', ''], ['cambia mi correo a ana@gmail.com', 'mi-perfil', ''],
    ['manda un mensaje a soporte: no puedo entrar', 'soporte', ''],
  ])('socio: %s', (frase, id, nombre) => { expect(de(SOCIO)(frase)).toEqual([id, nombre]); });
  it('lo que no es llenar algo, o el puesto no tiene, sigue siendo del servidor', () => {
    for (const t of ['agrega una tarea llamar a Ana', 'registrar entrada a Ana Pérez', 'busca a Ana', 'cuántos socios tengo', '¿cuál es la tarifa mensual?', 'cambia el precio de agua a 18', 'el nombre de Ana', 'resumen de hoy', 'recuérdale el pago a Ana', 'cancela el apartado de Ana', 'agrega 20 piezas de agua', 'abre ajustes', 'hola', 'gracias']) expect([t, de(GERENCIA)(t)]).toEqual([t, null]);
    for (const t of ['inscríbeme a la clase de yoga', 'aparta una proteína', 'cuándo vence mi membresía', 'crea una tarifa', 'cóbrale a Ana 500', 'agrega un producto']) expect([t, de(SOCIO)(t)]).toEqual([t, null]);
    for (const t of ['crea una tarifa', 'cóbrale a Ana', 'agrega un producto']) expect(de(COACH)(t)).toBeNull();
  });
  it('un corte dicho solo por su día no mueve el periodo', () => {
    const resto = (t: string) => leerOrden(t, () => true)!.resto;
    expect(resto('crea una fecha de corte mensual el día 10')).toBe('mensual desde 1 hasta 31 corte 10');
    expect(resto('crea una fecha de corte los días 5 y 20')).toBe('desde 1 hasta 31 corte 5 y 20');
    expect(resto('crea una fecha de corte del 1 al 15')).toBe('del 1 al 15');
  });
  it('ningún botón que Fito toca guarda, cobra, envía o borra', () => {
    for (const o of ORDENES) for (const r of o.abre ?? []) for (const b of ['guardar', 'guardar cambios', 'enviar', 'enviar mensaje', 'eliminar', 'agregar', 'crear meta', 'agregar al catalogo', 'agregar fecha de corte', 'guardar ajuste', 'congelar', 'si cobrar', 'cobrar 500', 'registrar', 'guardar nota', 'anadir', 'generar']) expect([o.id, b, r.test(b)]).toEqual([o.id, b, false]);
  });
});

describe('Repartir los datos', () => {
  it('días y horarios', () => {
    expect(comoDias('de lunes a viernes')).toEqual([0, 1, 2, 3, 4]);
    expect(comoDias('martes y jueves')).toEqual([1, 3]);
    expect(comoDias('todos los días')).toHaveLength(7);
    expect(horarioPorDia('lunes a viernes de 6 a 22 y sábado de 8 a 2 de la tarde y domingo cerrado')).toEqual([
      ...[0, 1, 2, 3, 4].map((dia) => ({ dia, abre: '06:00', cierra: '22:00' })), { dia: 5, abre: '08:00', cierra: '14:00' }, { dia: 6, abre: '', cierra: '' }]);
    expect(horarioPorDia('cerramos los domingos')).toEqual([{ dia: 6, abre: '', cierra: '' }]);
    expect(preparar('cuatro series de doce con sesenta kilos')).toBe('4 series, 12 reps, con 60 kilos');
    expect(preparar('promo 3x2')).toBe('promo 3x2');
    expect(preparar('a las seis y media de la tarde')).toBe('a las 6:30 de la tarde');
  });
  it('opciones dentro de la frase', () => {
    expect(opcionDicha('500 en efectivo', ['Efectivo', 'Tarjeta terminal', 'Transferencia'])!.n).toBe(0);
    expect(opcionDicha('de 350 con tarjeta', ['Efectivo', 'Tarjeta terminal'])!.n).toBe(1);
    expect(opcionDicha('con tarjeta', ['Tarjeta terminal', 'Tarjeta en línea'])).toBeNull();
    expect(opcionDicha('para luis', ['Todos', 'Luisa'])).toBeNull();
  });
});

const CLASE = `<div role="dialog" aria-label="Nueva clase"><form>
  <label for="n">Nombre</label><input id="n" required>
  <div data-fito="hora" data-etiqueta="Inicio" data-valor="08:00" id="i"><button type="button">8:00</button></div>
  <div data-fito="hora" data-etiqueta="Fin" data-valor="09:00" id="f"><button type="button">9:00</button></div>
  <label for="c">Cupo</label><input id="c" type="number" required value="14">
  <div data-fito="dias" data-etiqueta="Días" data-valor="monday" id="d"><button type="button" title="Lunes" aria-pressed="true">Lun</button></div>
  <label for="u">Ubicación / sala</label><input id="u">
  <button type="submit" id="g">Guardar clase</button></form></div>`;
let lugar = '';
let guardados = 0;
const v = (id: string) => (document.getElementById(id) as HTMLInputElement).value;
const fito = () => useLlenarFormulario({ existe: () => true, estaEn: (r) => lugar.endsWith(r), ir: (r) => { lugar = `/x/${r.split('?')[0]}`; pintar(); }, aLaVista: () => undefined, camino: () => lugar });
let pintar = () => {};
const al = (id: string, f: () => void) => document.getElementById(id)!.addEventListener('click', f);
beforeEach(() => { lugar = '/x/dashboard'; guardados = 0; document.body.innerHTML = '<main></main>'; });
afterEach(() => { document.body.innerHTML = ''; vi.restoreAllMocks(); });

describe('Hacer lo que se pide, sin guardar', () => {
  it('crea una clase: abre, elige días y horas, señala el botón y acepta correcciones', { timeout: 12000 }, async () => {
    const dias = vi.fn();
    pintar = () => {
      document.body.innerHTML = '<main><button id="a" type="button">Nueva clase</button></main>';
      al('a', () => {
        document.body.insertAdjacentHTML('beforeend', CLASE);
        document.querySelector('form')!.addEventListener('submit', (e) => { e.preventDefault(); guardados++; });
        for (const id of ['i', 'f']) document.getElementById(id)!.addEventListener('fito-poner', (e) => { document.getElementById(id)!.dataset.valor = (e as CustomEvent<string>).detail; });
        document.getElementById('d')!.addEventListener('fito-poner', (e) => dias((e as CustomEvent).detail));
      });
    };
    const r = await fito().atender('Fito, crea una clase de yoga los lunes y miércoles de siete a ocho de la noche con 20 lugares en el salón 2');
    expect(dias).toHaveBeenCalledWith([0, 2]);
    expect([v('n'), v('c'), document.getElementById('i')!.dataset.valor, document.getElementById('f')!.dataset.valor, v('u')]).toEqual(['Yoga', '20', '19:00', '20:00', 'Salón 2']);
    expect(r!.texto).toContain('Guardar clase');
    const f = fito();
    lugar = '/x/dashboard';
    await f.atender('crea una clase de box los martes a las 5 de la tarde');
    await f.atender('mejor de 7 a 8 de la noche y el cupo en 25');
    expect([v('n'), v('c'), document.getElementById('i')!.dataset.valor, document.getElementById('f')!.dataset.valor]).toEqual(['Box', '25', '19:00', '20:00']);
    await f.atender('el nombre es Box avanzado');
    expect(v('n')).toBe('Box avanzado');
    expect(guardados).toBe(0);
  });
  it('cobra: busca a la persona, pregunta si hay varias y llena el pago', async () => {
    const PAGO = `<main><input type="number" aria-label="Monto a cobrar" id="m" value="350"><div role="radiogroup" aria-label="Tipo de pago"><button type="button" role="radio" aria-checked="false" id="e"><strong>Efectivo</strong></button><button type="button" role="radio" aria-checked="false"><strong>Transferencia</strong></button></div><button type="button" id="g">Cobrar $500</button></main>`;
    pintar = () => {
      document.body.innerHTML = `<main><input type="search" aria-label="Buscar socio"><table><tbody>${['Ana Pérez', 'Ana Soto', 'Luis Ruiz'].map((n, i) => `<tr><td><strong>${n}</strong></td><td><button type="button" id="p${i}">Cobrar</button></td></tr>`).join('')}</tbody></table></main>`;
      [0, 1, 2].forEach((i) => al(`p${i}`, () => { lugar = `/x/pay/${i}`; document.body.innerHTML = PAGO; al('e', () => document.getElementById('e')!.setAttribute('aria-checked', 'true')); al('g', () => { guardados++; }); }));
    };
    const f = fito();
    let r = await f.atender('cóbrale a Ana quinientos pesos en efectivo');
    expect(r!.opciones!.map((o) => o.texto)).toEqual(['Ana Pérez', 'Ana Soto']);
    r = await f.atender('Ana Soto');
    expect([lugar, v('m'), document.getElementById('e')!.getAttribute('aria-checked')]).toEqual(['/x/pay/1', '500', 'true']);
    expect(r!.texto).toContain('Cobrar');
    expect(guardados).toBe(0);
  });
  it('lo que es de otro puesto, lo dice y no abre nada', async () => {
    const ir = vi.fn();
    const f = useLlenarFormulario({ existe: (r) => COACH.includes(r), estaEn: () => false, ir, aLaVista: () => undefined });
    expect((await f.atender('crea una tarifa de 300'))!.texto).toContain('no le toca a tu puesto');
    expect(await f.atender('agrega una tarea llamar a Ana')).toBeNull();
    expect(ir).not.toHaveBeenCalled();
  });
  it('al corregir algo guardado cambia solo eso, sin preguntar lo que falta', async () => {
    pintar = () => {
      if (lugar.endsWith('view-clients')) {
        document.body.innerHTML = '<main><input type="search" aria-label="Buscar"><table><tbody><tr><td><button type="button" aria-label="Ver ficha: Ana Pérez" id="a"></button></td><td><button type="button" aria-label="Ver ficha: Ana Pérez"></button></td></tr></tbody></table></main>';
        al('a', () => { document.body.innerHTML = '<main><label for="n">Nombres *</label><input id="n" value="Ana"><label for="p">Apellido paterno *</label><input id="p" value="Pérez"><label for="k">CURP *</label><input id="k"><label for="t">Celular</label><input id="t" type="tel" value="4810000000"><button type="button">Guardar cambios</button></main>'; });
      }
    };
    const r = await fito().atender('cambia el celular de Ana Pérez a 481 111 1231');
    expect(v('t')).toBe('4811111231');
    expect(r!.texto).toContain('Guardar cambios');
  });
  it('si el puesto no tiene el botón, lo dice', async () => {
    vi.useFakeTimers();
    pintar = () => { document.body.innerHTML = '<main><p>Solo ver</p></main>'; };
    const p = fito().atender('crea una tarifa mensual de 300 pesos');
    await vi.advanceTimersByTimeAsync(12000);
    expect((await p)!.texto).toContain('permiso');
    vi.useRealTimers();
  });
});

describe('Leer más tipos de campo', () => {
  it('casillas solo en una ventana, chips, opciones con radio y horas por día', async () => {
    document.body.innerHTML = `<main><label><input type="checkbox"> Avisar al socio</label>
      <div role="group" aria-label="Día"><button type="button" aria-pressed="false">Lunes</button><button type="button" aria-pressed="false">Martes</button></div>
      <div role="radiogroup" aria-label="Destinatarios"><label><input type="radio" name="d" value="t"> <strong>Todos</strong></label><label><input type="radio" name="d" value="c" id="clase"> <strong>Una clase</strong></label></div>
      <input type="time" aria-label="Lunes: abre"><div data-fito="no"><label for="z">Nada</label><input id="z"></div></main>`;
    expect(leerCampos().map((c) => [c.etiqueta, c.tipo])).toEqual([['Día', 'opcion'], ['Destinatarios', 'opcion'], ['Lunes abre', 'hora']]);
    await llenarCampo(leerCampos()[1]!, 'una clase');
    expect((document.getElementById('clase') as HTMLInputElement).checked).toBe(true);
    document.body.innerHTML = '<main></main><div role="dialog"><label><input type="checkbox" id="k"> Lugar fijo</label></div>';
    await llenarCampo(leerCampos()[0]!, 'si');
    expect((document.getElementById('k') as HTMLInputElement).checked).toBe(true);
  });
  it('un botón que guarda no se confunde con uno que abre', () => {
    document.body.innerHTML = '<main><button type="button" data-fito="final">Agregar fecha de corte</button><div role="radiogroup"><button type="button">Nuevo Neón</button></div></main>';
    expect(botonesNuevo()).toEqual([]);
    expect(botonFinal()!.textContent).toBe('Agregar fecha de corte');
  });
  it('elige a la persona aunque su foto traiga iniciales, y un texto largo va completo', async () => {
    document.body.innerHTML = '<main><div data-fito="persona" data-etiqueta="Persona"><input type="search"><ul><li><button type="button" id="b"><span>DF</span><span class="opt-name">Diego Flores Morales</span></button></li></ul></div><label for="x">Años de experiencia</label><input id="x" type="number"><textarea id="y" aria-label="Sobre mí" data-fito-alias="biografia"></textarea></main>';
    const toque = vi.fn();
    al('b', toque);
    expect(await llenarCampo(leerCampos()[0]!, 'Diego Flores')).toEqual({ valor: 'Diego Flores Morales' });
    expect(toque).toHaveBeenCalledOnce();
    expect(repartirOrden('biografía a entrenador con 10 años de experiencia', leerCampos()).partes.map((p) => [p.campo.etiqueta, p.valor])).toEqual([['Sobre mí', 'entrenador con 10 años de experiencia']]);
  });
  it('cada dato a su campo', () => {
    document.body.innerHTML = '<main><label for="a">Nombre</label><input id="a"><label for="b">Precio de venta</label><input id="b" type="number"><label for="c">Costo</label><input id="c" type="number"><label for="d">Existencia inicial</label><input id="d" type="number"></main>';
    const r = (t: string) => Object.fromEntries(repartirOrden(preparar(t), leerCampos(), { titulo: /^nombre/, suelto: /^precio/ }).partes.map((p) => [p.campo.etiqueta, p.valor]));
    expect(r('Barra de avena a 35 pesos con costo de 20 y 12 piezas')).toEqual({ Nombre: 'Barra de avena', 'Precio de venta': '35', Costo: '20', 'Existencia inicial': '12' });
    expect(r('llamado Agua Ciel precio dieciocho costo nueve')).toEqual({ Nombre: 'Agua Ciel', 'Precio de venta': '18', Costo: '9' });
    expect(r('Sandalias con 20 de costo que dura 3 meses')).toEqual({ Nombre: 'Sandalias', Costo: '20' });
    document.body.innerHTML = '<main><input aria-label="Ejercicio 1" id="a"><label>Series<input type="number"></label><label>Reps<input></label><label>Carga<input></label></main>';
    expect(Object.fromEntries(repartirOrden(preparar('sentadilla 4 series de 12 con 60 kilos', true), leerCampos(), { titulo: /^ejercicio/ }).partes.map((p) => [p.campo.etiqueta, p.valor]))).toEqual({ 'Ejercicio 1': 'sentadilla', Series: '4', Reps: '12', Carga: '60' });
    document.body.innerHTML = '<main><label for="a">Nombre</label><input id="a"><label for="b">Precio de venta</label><input id="b" type="number"></main>';
    expect(r('Guantes a 120')).toEqual({ Nombre: 'Guantes', 'Precio de venta': '120' });
  });
});
