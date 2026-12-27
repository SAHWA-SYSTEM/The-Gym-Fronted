import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import RecoverPassword from '../RecoverPassword.vue';

const vacio = { template: '<div />' };

const montar = async () => {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'home', component: vacio },
      { path: '/login', name: 'login', component: vacio },
      { path: '/recover-password', name: 'recover-password', component: vacio },
    ],
  });
  await router.push('/recover-password');
  const w = mount(RecoverPassword, { global: { plugins: [router], stubs: { FondoVivo: true, LangSwitch: true } } });
  await flushPromises();
  return w;
};
const enviado = (n: number) => JSON.parse(String(vi.mocked(fetch).mock.calls[n]![1]!.body));

describe('RecoverPassword', () => {
  beforeEach(() => vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ message: 'ok' }), { status: 200 }))));
  afterEach(() => vi.unstubAllGlobals());

  it('después de pedir el correo solicita el código y cambia la contraseña con él', async () => {
    const w = await montar();
    await w.find('#email').setValue('Socia@Gym.test');
    await w.find('form').trigger('submit');
    await flushPromises();

    expect((w.find('#reset-email').element as HTMLInputElement).value).toBe('Socia@Gym.test');
    await w.find('#new-password').setValue('NuevaClave123');
    await w.find('#confirm-password').setValue('NuevaClave123');
    await w.find('#reset-code').setValue('123');
    await w.find('form').trigger('submit');
    expect(fetch).toHaveBeenCalledTimes(1); // código incompleto: no se envía

    await w.find('#reset-code').setValue('123 456');
    await w.find('form').trigger('submit');
    await flushPromises();
    expect(enviado(1)).toEqual({ email: 'socia@gym.test', codigo: '123456', password: 'NuevaClave123', password_confirmation: 'NuevaClave123' });
    w.unmount();
  });
});
