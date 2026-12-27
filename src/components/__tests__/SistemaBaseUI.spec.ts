import { describe, expect, it, vi, afterEach } from 'vitest';
import { mount } from '@vue/test-utils';
import { nextTick } from 'vue';
import FfField from '../ui/FfField.vue';
import NotificationSystem from '../Modals/NotificationSystem.vue';
import { useAccionBoton } from '../../composables/useAccionBoton';
import { emitirNotificacion } from '../../utils/notificacionesBus';

afterEach(() => {
  vi.useRealTimers();
});

describe('FfField (sistema global sin doble cuadro)', () => {
  it('renderiza un único marco .ff-field-box con prefijo, sufijo y emite update:modelValue', async () => {
    const wrapper = mount(FfField, {
      props: {
        label: 'Monto',
        type: 'number',
        inputmode: 'decimal',
        prefix: '$',
        suffix: 'MXN',
        modelValue: '150',
      },
    });
    expect(wrapper.findAll('.ff-field-box')).toHaveLength(1);
    expect(wrapper.find('.ff-ui-field__affix--pre').text()).toBe('$');
    expect(wrapper.find('.ff-ui-field__affix--suf').text()).toBe('MXN');
    const input = wrapper.find('input');
    expect(input.attributes('inputmode')).toBe('decimal');
    await input.setValue('250');
    const emitted = wrapper.emitted('update:modelValue') || [];
    expect(emitted[emitted.length - 1]).toEqual([250]);
  });

  it('alterna visibilidad en tipo password dentro del mismo marco y marca aria-invalid en error', async () => {
    const wrapper = mount(FfField, {
      props: {
        label: 'Contraseña',
        type: 'password',
        modelValue: 'secreto',
        error: 'Mínimo 8 caracteres',
      },
    });
    const input = wrapper.find('input');
    expect(input.attributes('type')).toBe('password');
    expect(input.attributes('aria-invalid')).toBe('true');
    expect(wrapper.find('.ff-field-box').classes()).toContain('is-error');
    await wrapper.find('.ff-ui-field__toggle').trigger('click');
    expect(wrapper.find('input').attributes('type')).toBe('text');
  });
});

describe('useAccionBoton (bloqueo doble clic y reactivación en finally)', () => {
  it('bloquea clics concurrentes y siempre libera cargando en finally incluso si lanza error', async () => {
    let resolver!: () => void;
    const accion = useAccionBoton();
    const fn = vi.fn(() => new Promise<void>((r) => { resolver = r; }));

    const p1 = accion.ejecutar(fn, { silencioso: true });
    const p2 = accion.ejecutar(fn, { silencioso: true });
    expect(accion.cargando.value).toBe(true);
    expect(fn).toHaveBeenCalledTimes(1);

    resolver();
    await Promise.all([p1, p2]);
    expect(accion.cargando.value).toBe(false);

    await accion.ejecutar(async () => {
      throw new Error('fallo de red');
    }, { silencioso: true });
    expect(accion.cargando.value).toBe(false);
  });
});

describe('NotificationSystem (toasts globales sin autodestrucción en movimiento reducido)', () => {
  it('muestra notificaciones del bus global y respeta duración con timer JS', async () => {
    vi.useFakeTimers();
    const wrapper = mount(NotificationSystem, {
      props: { global: true },
      global: {
        mocks: { $tx: (es: string) => es },
        stubs: { Teleport: true },
      },
    });
    emitirNotificacion('Cobro registrado', 'success', 4000);
    await nextTick();
    expect(wrapper.findAll('.ns-toast')).toHaveLength(1);
    expect(wrapper.text()).toContain('Cobro registrado');

    // No desaparece inmediatamente (antes animationend en 0.01ms la borraba con data-motion="off")
    vi.advanceTimersByTime(1000);
    await nextTick();
    expect(wrapper.findAll('.ns-toast')).toHaveLength(1);

    vi.advanceTimersByTime(3100);
    await nextTick();
    expect(wrapper.findAll('.ns-toast')).toHaveLength(0);
    wrapper.unmount();
  });
});
