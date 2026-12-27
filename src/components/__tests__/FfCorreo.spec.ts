import { describe, it, expect } from 'vitest';
import { mount } from '@vue/test-utils';
import FfCorreo from '@/components/ui/FfCorreo.vue';

describe('FfCorreo', () => {
  it('ofrece el salto de línea justo después de la @ y conserva el correo completo', () => {
    const w = mount(FfCorreo, { props: { valor: 'socio.demo.muy.largo@ejemplo-gimnasio.com' } });
    expect(w.text()).toBe('socio.demo.muy.largo@ejemplo-gimnasio.com');
    expect(w.find('wbr').exists()).toBe(true);
    expect(w.element.innerHTML.replace(/<!--.*?-->/g, '')).toMatch(/largo<wbr[^>]*>@ejemplo/);
    expect(w.attributes('title')).toBe('socio.demo.muy.largo@ejemplo-gimnasio.com');
  });

  it('muestra el texto de vacío cuando no hay correo', () => {
    expect(mount(FfCorreo, { props: { valor: null } }).text()).toBe('—');
    expect(mount(FfCorreo, { props: { valor: '', vacio: 'Sin correo' } }).text()).toBe('Sin correo');
  });
});
