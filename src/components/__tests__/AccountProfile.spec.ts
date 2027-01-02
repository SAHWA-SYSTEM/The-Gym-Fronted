import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { config, flushPromises, mount } from '@vue/test-utils';
import { ref } from 'vue';

const perfil = {
  perfil: {
    nombreGimnasio: 'Factor Centro', nombrePropietario: 'ana lópez', celularPropietario: '4811234567', status: 'activo',
    entidad: 'SLP', municipio: 'Valles', cp: '79000', email: 'dueno@gym.test', descripcionGimnasio: 'Gimnasio de prueba',
    amenidades: [{ nombre: 'Regaderas' }], selectedDays: ['Lun'], latitud: '21.98', longitud: '-99.01',
  },
  sede_nombre: 'Sede Centro', sede_id: 4, logo_url: null, portada_url: null,
};
const fetchMock = vi.fn(async () => ({ ok: true, status: 200, json: async () => perfil }) as Response);
const showStoredPosition = vi.fn();

vi.mock('vue-router', () => ({ useRoute: () => ({ query: {}, hash: '' }), useRouter: () => ({ replace: vi.fn() }) }));
vi.mock('@/composables/gym/profile/useLocationPicker', () => ({
  useLocationPicker: () => ({
    googleMapUrl: ref(''), googleMapsOpenUrl: ref(''), mapContainer: ref(null), mapLoading: ref(false), searchText: ref(''),
    searching: ref(false), locating: ref(false), resolving: ref(false), status: ref('idle'), message: ref(''),
    applyManualCoordinates: vi.fn(), useMyLocation: vi.fn(), searchAddress: vi.fn(), showStoredPosition,
  }),
}));
vi.mock('@/components/GYM_ACCOUNT/HeadingGYM_ACCOUNT.vue', async () => {
  const { h } = await import('vue');
  return { __esModule: true, default: { setup: (_: unknown, { slots }: { slots: { default?: () => unknown } }) => () => h('div', slots.default?.() as never) } };
});

import AccountProfile from '@/components/GYM_ACCOUNT/Profile/AccountProfile.vue';

let avisos: string[] = [];
beforeEach(() => {
  avisos = [];
  showStoredPosition.mockClear();
  localStorage.setItem('GYM_ACCOUNT-idioma', 'es');
  sessionStorage.setItem('token', 'tok');
  vi.stubGlobal('fetch', fetchMock);
  config.global.config.warnHandler = (msg: string) => { avisos.push(msg); };
  config.global.config.errorHandler = (err: unknown) => { avisos.push('ERROR ' + String(err)); };
});
afterEach(() => { document.body.innerHTML = ''; vi.unstubAllGlobals(); });

const montar = async () => {
  const w = mount(AccountProfile, {
    attachTo: document.body,
    global: {
      stubs: {
        NotificationSystem: { template: '<div />', methods: { notify: vi.fn() } },
        StripeCuentaCard: true, DosFactoresCard: true, PlanCard: true, GymPhotoCapture: true, RegisterGymModal: true, RegistrarNuevaCuentaGym: true, PasswordRules: true,
      },
    },
  });
  await flushPromises();
  return w;
};

describe('AccountProfile con secciones separadas', () => {
  it('carga el perfil en la barra lateral y recoloca el mapa', async () => {
    const w = await montar();
    expect(w.find('.profile-identity h2').text()).toBe('Factor Centro');
    expect(w.find('.profile-data-item strong').text()).toBe('Sede Centro');
    expect(w.find('#nombrePropietario').element as HTMLInputElement).toBeTruthy();
    expect((w.find('#nombrePropietario').element as HTMLInputElement).value).toBe('Ana López');
    expect((w.find('#cp').element as HTMLInputElement).value).toBe('79000');
    expect(showStoredPosition).toHaveBeenCalled();
    expect(avisos).toEqual([]);
  });

  it('la navegación lateral marca la sección elegida', async () => {
    const w = await montar();
    Element.prototype.scrollIntoView = vi.fn();
    const items = w.findAll('.ff-secciones-item');
    expect(items).toHaveLength(5); // sin cobro con tarjeta ni facturación: están apagados
    expect(w.text()).not.toContain('Facturación');
    await items[3]!.trigger('click');
    expect(items[3]!.classes()).toContain('active');
    expect(items[0]!.classes()).not.toContain('active');
  });

  it('agrega y quita amenidades desde "Acerca del gimnasio"', async () => {
    const w = await montar();
    expect(w.findAll('.amenity-tag-pill')).toHaveLength(1);
    await w.find('.add-amenity-row input').setValue('Lockers');
    await w.find('.btn-add-amenity').trigger('click');
    expect(w.findAll('.amenity-tag-pill')).toHaveLength(2);
    expect((w.find('.add-amenity-row input').element as HTMLInputElement).value).toBe('');
    await w.findAll('.btn-remove-amenity-tag')[0]!.trigger('click');
    const restantes = w.findAll('.amenity-tag-input').map(x => (x.element as HTMLInputElement).value);
    expect(restantes).toEqual(['Lockers']);
  });

  it('seguridad: mostrar contraseña y modal al cambiar el correo', async () => {
    const w = await montar();
    expect(w.find('#password').attributes('type')).toBe('password');
    await w.find('.toggle-password-btn').trigger('click');
    expect(w.find('#password').attributes('type')).toBe('text');
    await w.find('#email').setValue('nuevo@gym.test');
    await w.find('form').trigger('submit');
    await flushPromises();
    expect(document.body.querySelector('.modal-small')).not.toBeNull();
    (document.body.querySelector('.modal-small .btn-secondary-modal') as HTMLElement).click();
    await flushPromises();
    expect(document.body.querySelector('.modal-small')).toBeNull();
    expect(avisos).toEqual([]);
  });
});
