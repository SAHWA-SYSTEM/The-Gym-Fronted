import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import RegisterGym from '../Menu/RegisterGym.vue';

const vacio = { template: '<i />' };
async function montar(plan = '') {
  const router = createRouter({ history: createMemoryHistory(), routes: [
    { path: '/', name: 'home', component: vacio }, { path: '/login', name: 'login', component: vacio },
    { path: '/record', name: 'record', component: vacio }, { path: '/registrar-gimnasio', name: 'registrar-gimnasio', component: vacio }] });
  await router.push(`/registrar-gimnasio?plan=${plan}`);
  return mount(RegisterGym, { global: { plugins: [router], stubs: { FondoVivo: true } }, attachTo: document.body });
}
async function llenar(w: Awaited<ReturnType<typeof montar>>, celular = '+34 600 000 001') {
  const datos = ['Atlas', 'Madrid', 'Madrid', 'Ana Ruiz', 'ana@atlas.test', celular, 'clave-larga-1', 'clave-larga-1'];
  const campos = w.findAll('input:not([type=file]):not([type=radio])');
  for (const [i, v] of datos.entries()) await campos[i]!.setValue(v);
}
afterEach(() => { vi.restoreAllMocks(); document.body.innerHTML = ''; });

describe('Registro de gimnasio', () => {
  it('respeta el plan elegido en la portada y nunca pide datos de tarjeta', async () => {
    const w = await montar('pro');
    expect((w.get('input[value=pro]').element as HTMLInputElement).checked).toBe(true);
    expect(w.html()).not.toMatch(/cvv|cc-number|cardNumber/i);
  });

  it('marca lo que falta y no envía nada', async () => {
    const f = vi.spyOn(globalThis, 'fetch');
    const w = await montar();
    await w.get('form').trigger('submit');
    expect(w.findAll('[aria-invalid=true]').length).toBe(7);
    expect(f).not.toHaveBeenCalled();
  });

  it('acepta un teléfono de otro país y, si el servidor falla, no finge que se registró', async () => {
    const f = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('sin red'));
    const w = await montar();
    await llenar(w);
    await w.get('form').trigger('submit');
    await vi.waitFor(() => expect(w.text()).toContain('No se creó ninguna cuenta'));
    expect(f).toHaveBeenCalledOnce();
    expect(w.text()).not.toContain('ya está registrado');
  });
});
