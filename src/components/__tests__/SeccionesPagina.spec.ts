import { afterEach, describe, expect, it, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import { defineComponent, h, nextTick } from 'vue';
import { useSeccionesPagina } from '@/composables/useSeccionesPagina';
import FfMenuSecciones from '@/components/ui/FfMenuSecciones.vue';

const secciones = ['uno', 'dos', 'tres'].map((id) => ({ id, titulo: id.toUpperCase(), icono: ['M0 0h1'] }));
const Pantalla = defineComponent({
  setup() { return useSeccionesPagina('uno'); },
  render() {
    return h('form', { onSubmit: (e: Event) => e.preventDefault() }, [
      h(FfMenuSecciones, { secciones, activa: this.activa, onIr: this.ir }),
      ...secciones.map((s) => h('div', { 'data-seccion': s.id }, [h('input', { id: s.id }), s.id === 'tres' ? h('small', { class: 'lv-msg' }, 'mal') : null])),
    ]);
  },
});

let w: ReturnType<typeof mount> | undefined;
afterEach(() => { w?.unmount(); w = undefined; vi.restoreAllMocks(); });

describe('menú de secciones', () => {
  it('muestra todo el contenido y lleva a la sección elegida en la lista desplegable', async () => {
    const viajar = vi.fn();
    Element.prototype.scrollIntoView = viajar;
    w = mount(Pantalla, { attachTo: document.body });
    for (const b of w.findAll('[data-seccion]')) expect((b.element as HTMLElement).style.display).not.toBe('none');
    await w.find('.ff-secciones-boton').trigger('click');
    expect(w.find('.ff-secciones-boton').attributes('aria-expanded')).toBe('true');
    await w.findAll('.ff-secciones-item')[1]!.trigger('click');
    await nextTick();
    expect(viajar.mock.contexts[0]).toBe(w.find('[data-seccion="dos"]').element);
    expect(w.find('.ff-secciones-item.active').text()).toBe('DOS');
    expect(w.find('.ff-secciones-boton').text()).toContain('DOS');
    expect(w.find('.ff-secciones-boton').attributes('aria-expanded')).toBe('false');
  });

  it('al enviar con errores acerca el primer aviso', async () => {
    const viajar = vi.fn();
    Element.prototype.scrollIntoView = viajar;
    w = mount(Pantalla, { attachTo: document.body });
    await w.trigger('submit');
    await new Promise((r) => setTimeout(r, 5));
    expect(viajar.mock.contexts[0]).toBe(w.find('.lv-msg').element);
  });
});
