import { describe, it, expect, afterEach } from 'vitest';
import { mount } from '@vue/test-utils';
import { nextTick } from 'vue';
import FfButton from '@/components/ui/FfButton.vue';
import FfAlert from '@/components/ui/FfAlert.vue';
import FfTabs from '@/components/ui/FfTabs.vue';
import FfSaveBar from '@/components/ui/FfSaveBar.vue';

describe('FfButton', () => {
  it('es type="button" por defecto y respeta variante y tamaño', () => {
    const w = mount(FfButton, { props: { variante: 'secundario', tamano: 'sm' }, slots: { default: 'Cancelar' } });
    const b = w.get('button');
    expect(b.attributes('type')).toBe('button');
    expect(b.classes()).toEqual(expect.arrayContaining(['ff-ui-btn', 'ff-ui-btn--secundario', 'ff-ui-btn--sm']));
    expect(b.text()).toBe('Cancelar');
  });

  it('cargando: se deshabilita, anuncia aria-busy y muestra el texto de carga', () => {
    const w = mount(FfButton, { props: { cargando: true, textoCargando: 'Guardando…' }, slots: { default: 'Guardar' } });
    const b = w.get('button');
    expect(b.attributes('disabled')).toBeDefined();
    expect(b.attributes('aria-busy')).toBe('true');
    expect(b.text()).toBe('Guardando…');
    expect(w.find('.ff-ui-btn__spinner').exists()).toBe(true);
  });

  it('con `to` se dibuja como enlace del router', () => {
    const w = mount(FfButton, {
      props: { to: { name: 'x' } },
      slots: { default: 'Ver' },
      global: { stubs: { RouterLink: { template: '<a class="rl"><slot /></a>' } } },
    });
    expect(w.find('a.rl').exists()).toBe(true);
    expect(w.find('button').exists()).toBe(false);
  });
});

describe('FfAlert', () => {
  it('peligro usa role="alert"; los demás tonos role="status"', () => {
    expect(mount(FfAlert, { props: { tono: 'peligro', titulo: 'Error' } }).attributes('role')).toBe('alert');
    expect(mount(FfAlert, { props: { tono: 'advertencia', titulo: 'Pago pendiente' } }).attributes('role')).toBe('status');
  });

  it('muestra título, dato y texto, y emite cerrar', async () => {
    const w = mount(FfAlert, {
      props: { tono: 'advertencia', titulo: 'Pago pendiente', dato: '$500.00', cerrable: true },
      slots: { default: 'Paga en recepción.' },
    });
    expect(w.text()).toContain('Pago pendiente');
    expect(w.get('.ff-ui-alert__dato').text()).toBe('$500.00');
    expect(w.text()).toContain('Paga en recepción.');
    await w.get('.ff-ui-alert__cerrar').trigger('click');
    expect(w.emitted('cerrar')).toHaveLength(1);
  });
});

describe('FfTabs', () => {
  const pestanas = [
    { valor: 'a', texto: 'Vender' },
    { valor: 'b', texto: 'Inventario', oculta: true },
    { valor: 'c', texto: 'Ventas' },
  ];

  it('oculta pestañas, marca la activa y solo ella es enfocable', () => {
    const w = mount(FfTabs, { props: { modelValue: 'a', pestanas, etiqueta: 'Secciones' } });
    const tabs = w.findAll('[role="tab"]');
    expect(tabs).toHaveLength(2);
    expect(tabs[0]!.attributes('aria-selected')).toBe('true');
    expect(tabs[0]!.attributes('tabindex')).toBe('0');
    expect(tabs[1]!.attributes('tabindex')).toBe('-1');
    expect(w.get('[role="tablist"]').attributes('aria-label')).toBe('Secciones');
  });

  it('clic y flechas cambian de pestaña (con vuelta al inicio)', async () => {
    const w = mount(FfTabs, { props: { modelValue: 'a', pestanas, etiqueta: 'Secciones' } });
    await w.findAll('[role="tab"]')[1]!.trigger('click');
    expect(w.emitted('update:modelValue')?.[0]).toEqual(['c']);
    await w.findAll('[role="tab"]')[0]!.trigger('keydown', { key: 'ArrowLeft' });
    expect(w.emitted('update:modelValue')?.[1]).toEqual(['c']);
    await w.setProps({ modelValue: 'c' });
    await w.findAll('[role="tab"]')[1]!.trigger('keydown', { key: 'ArrowRight' });
    expect(w.emitted('update:modelValue')?.[2]).toEqual(['a']);
  });

  it('no emite al pulsar la pestaña ya activa', async () => {
    const w = mount(FfTabs, { props: { modelValue: 'a', pestanas, etiqueta: 'Secciones' } });
    await w.findAll('[role="tab"]')[0]!.trigger('click');
    expect(w.emitted('update:modelValue')).toBeUndefined();
  });
});

describe('FfSaveBar', () => {
  afterEach(() => document.documentElement.style.removeProperty('--ff-barra-guardar-h'));

  it('sin cambios no flota ni reserva altura', () => {
    const w = mount(FfSaveBar, { props: { sucio: false, titulo: '¿Listo?' } });
    expect(w.classes()).not.toContain('is-sucio');
    expect(w.text()).toContain('¿Listo?');
    expect(document.documentElement.style.getPropertyValue('--ff-barra-guardar-h')).toBe('');
  });

  it('con cambios flota, avisa y publica su altura; al desmontar la libera', async () => {
    const w = mount(FfSaveBar, { props: { sucio: false } });
    await w.setProps({ sucio: true });
    await nextTick();
    expect(w.classes()).toContain('is-sucio');
    expect(w.text()).toContain('cambios sin guardar');
    expect(document.documentElement.style.getPropertyValue('--ff-barra-guardar-h')).toBe('84px');
    w.unmount();
    expect(document.documentElement.style.getPropertyValue('--ff-barra-guardar-h')).toBe('');
  });

  it('submit por defecto (envía el form); en modo botón emite guardar y descartar', async () => {
    const enForm = mount(FfSaveBar, { props: { sucio: true, botonId: 'tutor-64' } });
    expect(enForm.get('#tutor-64').attributes('type')).toBe('submit');

    const w = mount(FfSaveBar, { props: { sucio: true, tipoBoton: 'button', descartable: true } });
    const botones = w.findAll('button');
    expect(botones).toHaveLength(2);
    await botones[0]!.trigger('click');
    await botones[1]!.trigger('click');
    expect(w.emitted('descartar')).toHaveLength(1);
    expect(w.emitted('guardar')).toHaveLength(1);
  });

  it('con errores cambia el mensaje sin bloquear Guardar', () => {
    const w = mount(FfSaveBar, { props: { sucio: true, errores: 2 } });
    expect(w.text()).toContain('2 campos');
    expect(w.get('.ff-ui-savebar__guardar').attributes('disabled')).toBeUndefined();
  });
});
