import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { comoCorreo, comoFecha, comoHora, comoNumero, comoTelefono, cualOpcion, numerosEnCifras, separarNombre } from '@/utils/dictadoCampos';
import { useLlenarFormulario } from '@/composables/useLlenarFormulario';

describe('Entender lo dictado', () => {
  it('números, teléfonos y medidas', () => {
    expect(numerosEnCifras('mil novecientos noventa y ocho')).toBe('1998');
    expect(numerosEnCifras('dos mil cinco')).toBe('2005');
    expect(comoNumero('trescientos cincuenta pesos')).toBe('350');
    expect(comoNumero('$1,250.50')).toBe('1250.50');
    expect(comoNumero('setenta y dos punto cinco kilos')).toBe('72.5');
    expect(comoNumero('mucho')).toBeNull();
    expect(comoTelefono('481 111 1231')).toBe('4811111231');
    expect(comoTelefono('+52 481 111 1231')).toBe('4811111231');
    expect(comoTelefono('cuatro ocho uno uno uno uno uno dos tres uno')).toBe('4811111231');
    expect(comoTelefono('481 111')).toBeNull();
  });
  it('correos', () => {
    expect(comoCorreo('ana punto pérez arroba gmail punto com')).toBe('ana.perez@gmail.com');
    expect(comoCorreo('Ana guion bajo 22 arroba hotmail')).toBe('ana_22@hotmail.com');
    expect(comoCorreo('ana@gmail.com.')).toBe('ana@gmail.com');
    expect(comoCorreo('no tengo')).toBeNull();
  });
  it('fechas y horas', () => {
    const hoy = new Date(2026, 11, 31);
    expect(comoFecha('quince de marzo de mil novecientos noventa y ocho', true)).toBe('1998-03-15');
    expect(comoFecha('15/03/98', true)).toBe('1998-03-15');
    expect(comoFecha('primero de mayo del 2001', true)).toBe('2001-05-01');
    expect(comoFecha('March 15th, 1998', true)).toBe('1998-03-15');
    expect(comoFecha('15 de marzo', true)).toBeNull();
    expect(comoFecha('31 de febrero de 2000', true)).toBeNull();
    expect(comoFecha('mañana', false, hoy)).toBe('2027-01-01');
    expect(comoFecha('3 de enero', false, hoy)).toBe('2026-01-03');
    expect(comoHora('seis y media de la tarde')).toBe('18:30');
    expect(comoHora('7:15 a.m.')).toBe('07:15');
    expect(comoHora('las doce de la noche'.replace('noche', 'madrugada'))).toBe('00:00');
  });
  it('nombres completos y opciones', () => {
    expect(separarNombre('ana pérez')).toEqual(['Ana', 'Pérez', '']);
    expect(separarNombre('juan carlos')).toEqual(['Juan Carlos', '', '']);
    expect(separarNombre('María José Ruiz')).toEqual(['María José', 'Ruiz', '']);
    expect(separarNombre('juan carlos de la cruz lópez')).toEqual(['Juan Carlos', 'de la Cruz', 'López']);
    expect(cualOpcion('en efectivo', ['Efectivo', 'Tarjeta', 'Transferencia'])).toBe(0);
    expect(cualOpcion('mensual', ['Semana', 'Mes', 'Año'])).toBe(1);
    expect(cualOpcion('cheque', ['Efectivo', 'Tarjeta'])).toBe(-1);
    expect(cualOpcion('mensual', ['Mensual estudiante', 'Mensual general'])).toBe(-1); // empate: se pregunta
  });
});

const REGISTRO = `
  <main>
    <div class="field"><label>Nombre(s) <span class="req">*</span></label><input id="n" type="text"></div>
    <div class="field"><label>Apellido paterno <span class="req">*</span></label><input id="p" type="text"></div>
    <div class="field"><label>Apellido materno <span class="req">*</span></label><input id="m" type="text"></div>
    <div class="field"><label>Fecha de nacimiento <span class="req">*</span></label><input id="f" type="date"></div>
    <div class="field"><label>Celular</label><div class="control"><i></i><input id="c" type="tel" maxlength="12"></div></div>
    <div class="field"><label>Correo electrónico <span class="req">*</span></label><input id="e" type="email"></div>
    <div class="field"><label>Altura</label><input id="a" type="text" inputmode="numeric" maxlength="3"></div>
    <div class="field"><label>Contraseña <span class="req">*</span></label><input id="x" type="password"></div>
    <div class="field"><label>Fecha de corte</label><input id="corte" type="date" readonly></div>
    <div class="field"><label>Método de pago <span class="req">*</span></label>
      <div role="radiogroup" aria-label="Método de pago">
        <button type="button" role="radio" aria-checked="false"><strong>Efectivo</strong><small>En caja</small></button>
        <button type="button" role="radio" aria-checked="false"><strong>Transferencia</strong><small>Con folio</small></button>
      </div></div>
    <button id="guardar" type="button">Registrar y cobrar</button>
  </main>`;
const de = (id: string) => (document.getElementById(id) as HTMLInputElement).value;
let guardados = 0;
const ir = vi.fn();
let lugar = '/x/dashboard';
const nuevo = (existe = true) => useLlenarFormulario({ existe: () => existe, estaEn: (r) => lugar.endsWith(r), ir, aLaVista: () => undefined });
function poner(html: string) {
  document.body.innerHTML = html;
  document.getElementById('guardar')?.addEventListener('click', () => { guardados++; });
  document.querySelectorAll('[role="radio"]').forEach((b) => b.addEventListener('click', () => {
    b.parentElement!.querySelectorAll('[role="radio"]').forEach((o) => o.setAttribute('aria-checked', String(o === b)));
  }));
}
beforeEach(() => {
  guardados = 0;
  lugar = '/x/dashboard';
  ir.mockReset().mockImplementation((r: string) => { lugar = `/x/${r}`; poner(REGISTRO); });
  document.body.innerHTML = '<main><p>Inicio</p></main>';
});
afterEach(() => { document.body.innerHTML = ''; });

describe('Registrar platicando', () => {
  it('«regístrame con nombre…» abre el registro, llena y pregunta lo que falta, sin guardar', async () => {
    const f = nuevo();
    let r = await f.atender('Fito, regístrame con nombre Ana Pérez');
    expect(ir).toHaveBeenCalledWith('register-clients');
    expect([de('n'), de('p'), de('m')]).toEqual(['Ana', 'Pérez', '']);
    expect(r!.texto).toContain('apellido materno');
    r = await f.atender('López y el celular es 481 111 1231');
    expect([de('m'), de('c')]).toEqual(['López', '4811111231']);
    r = await f.atender('15 de marzo'); // sin año
    expect(r!.texto).toContain('día, mes y año');
    r = await f.atender('quince de marzo de mil novecientos noventa y ocho');
    expect(de('f')).toBe('1998-03-15');
    expect(r!.texto).toContain('15 de marzo de 1998');
    r = await f.atender('ana punto perez arroba gmail punto com');
    expect(de('e')).toBe('ana.perez@gmail.com');
    expect(r!.opciones!.map((o) => o.texto).slice(0, 2)).toEqual(['Efectivo', 'Transferencia']);
    r = await f.atender('en efectivo');
    expect(document.querySelector('[aria-checked="true"]')!.textContent).toContain('Efectivo');
    expect(r!.texto).toContain('Registrar y cobrar');
    expect(de('x')).toBe(''); // nunca toca contraseñas
    expect(guardados).toBe(0);
    expect(f.guiando()).toBe(false);
  });
  it('varios datos en una frase, corregir, saltar y preguntar qué falta', async () => {
    const f = nuevo();
    await f.atender('registra a un cliente nuevo que se llama Juan Carlos Ruiz Mora, correo juan@hotmail.com, altura uno punto setenta y cinco');
    expect([de('n'), de('p'), de('m'), de('e'), de('a')]).toEqual(['Juan Carlos', 'Ruiz', 'Mora', 'juan@hotmail.com', '175']);
    await f.atender('no, el apellido paterno es Ruíz');
    expect(de('p')).toBe('Ruíz');
    expect((await f.atender('¿qué me falta?'))!.texto).toContain('fecha de nacimiento');
    expect((await f.atender('salta'))!.texto).toContain('método de pago');
    const fin = await f.atender('listo');
    expect(fin!.texto).toContain('Aún falta');
    expect((await f.atender('cuántos socios tengo'))).toBeNull();
  });
  it('a media captura, otra pregunta va al servidor y «guarda» no guarda', async () => {
    const f = nuevo();
    await f.atender('registrar cliente');
    for (const t of ['¿cuántos socios vencen hoy?', '¿Ana Pérez tiene adeudo este mes?', 'cuánto debe Ana', 'busca a Luis']) expect(await f.atender(t)).toBeNull();
    expect(de('n')).toBe('');
    expect(f.guiando()).toBe(true);
    expect((await f.atender('guárdalo'))!.texto).toContain('te toca a ti');
    expect(guardados).toBe(0);
  });
  it('si contesta con el dato de otro campo, lo pone donde va', async () => {
    const f = nuevo();
    await f.atender('regístrame con nombre Ana Pérez López');
    const r = await f.atender('ana@gmail.com'); // había preguntado la fecha
    expect([de('e'), de('f')]).toEqual(['ana@gmail.com', '']);
    expect(r!.texto).toContain('Qué día nació');
  });
  it('las frases reales que fallaron: el valor antes del campo, signos del micrófono y palabras mal oídas', async () => {
    const f = nuevo();
    let r = await f.atender('¿Puedes registrar a silvestre Jesús?');
    expect([de('n'), de('p')]).toEqual(['Silvestre Jesús', '']);
    expect(r!.texto).toContain('apellido paterno');
    await f.atender('No silvestre Jesús en el nombre Guadalupe, en apellido Parceno y Gutiérrez en Marterdo.');
    expect([de('n'), de('p'), de('m')]).toEqual(['Silvestre Jesús', 'Guadalupe', 'Gutiérrez']);
    await f.atender('Silvestre y Jesús en el nombre.');
    expect([de('n'), de('p')]).toEqual(['Silvestre Jesús', 'Guadalupe']);
    await f.atender('Ana en el nombre');
    for (const dicho of ['Silvestre, Jesús. Nombres.', 'Nombres. Pon Silvestre Jesús como', 'Pon Silvestre Jesús como nombre', '¿Nombre Silvestre Jesús?', 'el nombre es Silvestre Jesús', 'cambia el nombre a Silvestre Jesús']) {
      await f.atender('el nombre es Ana');
      expect(de('n')).toBe('Ana');
      await f.atender(dicho);
      expect([dicho, de('n'), de('p'), de('m')]).toEqual([dicho, 'Silvestre Jesús', 'Guadalupe', 'Gutiérrez']);
    }
    r = await f.atender('el nombre está mal');
    expect(r!.texto).toContain('Cómo se llama');
    expect(de('n')).toBe('Silvestre Jesús');
    expect((await f.atender('lo pusiste mal'))!.texto).toContain('cuál corrijo');
    r = await f.atender('¿Elimina todo lo que pusiste?');
    expect([de('n'), de('p'), de('m')]).toEqual(['', '', '']);
    expect(r!.texto).toContain('Cómo se llama');
    await f.atender('Silvestre Jesús Guadalupe Gutiérrez');
    expect([de('n'), de('p'), de('m')]).toEqual(['Silvestre Jesús', 'Guadalupe', 'Gutiérrez']);
  });
  it('los dos apellidos de corrido, y un nombre que había quedado como apellido', async () => {
    const f = nuevo();
    await f.atender('registra a Silvestre Quetzal');
    expect(de('p')).toBe('Quetzal');
    await f.atender('Silvestre y Quetzal en el nombre');
    expect([de('n'), de('p')]).toEqual(['Silvestre Quetzal', '']);
    await f.atender('de la Cruz Gutiérrez');
    expect([de('p'), de('m')]).toEqual(['De la Cruz', 'Gutiérrez']);
    await f.atender('los apellidos son Guadalupe Gutiérrez');
    expect([de('p'), de('m')]).toEqual(['Guadalupe', 'Gutiérrez']);
    await f.atender('Manzano en el apellido paterno y en el materno Marcelo');
    expect([de('p'), de('m')]).toEqual(['Manzano', 'Marcelo']);
  });
  it('otras formas de decir lo mismo', async () => {
    const f = nuevo();
    await f.atender('registrar cliente');
    for (const dicho of [
      'Mi nombre es Silvestre Jesús y mis apellidos son Guadalupe Gutiérrez',
      'de nombre Silvestre Jesús, de apellidos Guadalupe Gutiérrez',
      'Silvestre Jesús es el nombre, Guadalupe es el apellido paterno y Gutiérrez es el materno',
      'quiero que pongas Silvestre Jesús en nombre, Guadalupe en apellido paterno y Gutiérrez en apellido materno',
      'Nombre: Silvestre Jesús. Apellido paterno: Guadalupe. Apellido materno: Gutiérrez.',
      'el nombre no es Pon, es Silvestre Jesús, el paterno es Guadalupe y el materno no es Jesús, es Gutiérrez',
      'Silvestre Jesús va en el nombre, Guadalupe va en el paterno, Gutiérrez va en el materno',
    ]) {
      await f.atender('el nombre es Eva, el apellido paterno es Sol y el materno es Mar');
      expect([de('n'), de('p'), de('m')]).toEqual(['Eva', 'Sol', 'Mar']);
      await f.atender(dicho);
      expect([dicho, de('n'), de('p'), de('m')]).toEqual([dicho, 'Silvestre Jesús', 'Guadalupe', 'Gutiérrez']);
    }
    await f.atender('481 111 1231 en el celular y ana arroba gmail punto com en el correo');
    expect([de('c'), de('e')]).toEqual(['4811111231', 'ana@gmail.com']);
  });
  it('una CURP solo se acepta si tiene forma de CURP', async () => {
    ir.mockImplementation((ruta: string) => { lugar = `/x/${ruta}`; poner(REGISTRO.replace('<div class="field"><label>Fecha de nac', '<div class="field"><label>CURP <span class="req">*</span></label><input id="k" type="text" maxlength="18"></div><div class="field"><label>Fecha de nac')); });
    const f = nuevo();
    const r = await f.atender('registra a Ana Pérez López');
    expect(r!.texto).toContain('CURP');
    expect((await f.atender('Silvestre Jesús quiso'))!.texto).toContain('no parece una CURP');
    expect(de('k')).toBe('');
    await f.atender('PELA 980315 MDF RPN 0 8'.replace('MDF RPN', 'MDFRPN'));
    expect(de('k')).toBe('PELA980315MDFRPN08');
  });
  it('no confunde otras órdenes ni pasa por encima del rol', async () => {
    const f = nuevo();
    for (const t of ['registra un pago de Ana', 'registrar entrada a Ana Pérez', 'inscríbeme a la clase de yoga', 'agrega un producto Barra a 35', 'agrega una tarea llamar a Ana', 'busca a Ana']) expect(await f.atender(t)).toBeNull();
    expect(ir).not.toHaveBeenCalled();
    expect(await nuevo(false).atender('regístrame con nombre Ana')).toBeNull();
    await f.atender('da de alta a un empleado llamado Luis Soto');
    expect(ir).toHaveBeenCalledWith('register-staff');
  });
});

describe('En cualquier otra pantalla', () => {
  const TARIFA = `<main>
    <input type="search" aria-label="Buscar tarifa">
    <label for="nom">Nombre</label><input id="nom" type="text" required>
    <label for="pre">Precio</label><input id="pre" type="number" required value="300">
    <label for="per">Periodo</label><select id="per"><option value="">Elige</option><option value="m">Mensual</option><option value="s">Semanal</option></select>
    <button id="guardar">Guardar tarifa</button></main>`;
  it('cambia un campo si se lo piden claro y deja lo demás al servidor', async () => {
    poner(TARIFA);
    const f = nuevo();
    expect((await f.atender('pon el precio en trescientos cincuenta'))!.texto).toContain('350');
    expect(de('pre')).toBe('350');
    await f.atender('pon 400 en el precio');
    expect(de('pre')).toBe('400');
    await f.atender('elige periodo mensual');
    expect(de('per')).toBe('m');
    for (const t of ['cambia el precio de agua a 18', '¿cuál es el precio?', 'precio de la mensualidad', 'el nombre de Ana']) expect(await f.atender(t)).toBeNull();
    expect(de('pre')).toBe('400');
    await f.atender('borra el precio');
    expect(de('pre')).toBe('');
  });
  it('«ayúdame a llenar» guía lo obligatorio y, sin formulario, abre el único que hay', async () => {
    poner('<main><button id="ab" type="button">Nueva tarifa</button></main>');
    document.getElementById('ab')!.addEventListener('click', () => poner(TARIFA));
    const f = nuevo();
    expect((await f.atender('ayúdame a llenar esto'))!.texto).toContain('nombre');
    const r = await f.atender('Mensualidad estudiante');
    expect(de('nom')).toBe('Mensualidad estudiante');
    expect(r!.texto).toContain('Guardar tarifa');
    poner('<main><button type="button">Nueva promoción</button><button id="ab" type="button">Agregar tarifa</button></main>');
    document.getElementById('ab')!.addEventListener('click', () => poner(TARIFA));
    expect((await f.atender('ayúdame a llenar'))!.opciones!.map((o) => o.texto)).toEqual(['Nueva promoción', 'Agregar tarifa']);
    expect((await f.atender('Agregar tarifa'))!.texto).toContain('nombre');
    poner('<main><p>Nada</p></main>');
    expect((await f.atender('ayúdame a llenar'))!.texto).toContain('no hay un formulario');
  });
});
