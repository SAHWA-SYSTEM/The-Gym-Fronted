import { describe, it, expect } from 'vitest';
import { mount } from '@vue/test-utils';
import ProductoImagen from '@/components/ui/ProductoImagen.vue';
import { escalarDimensiones, validarArchivoImagen } from '@/utils/comprimirImagen';

const tx = (es: string) => es;

describe('imágenes de producto', () => {
  it('escala al lado mayor sin agrandar ni deformar', () => {
    expect(escalarDimensiones(4000, 3000, 900)).toEqual({ ancho: 900, alto: 675 });
    expect(escalarDimensiones(600, 1200, 900)).toEqual({ ancho: 450, alto: 900 });
    expect(escalarDimensiones(300, 200, 900)).toEqual({ ancho: 300, alto: 200 });
    expect(escalarDimensiones(0, 200, 900)).toEqual({ ancho: 0, alto: 0 });
  });

  it('rechaza tipos y tamaños no permitidos', () => {
    expect(validarArchivoImagen(new File(['x'], 'a.gif', { type: 'image/gif' }), tx)).toMatch(/JPG/);
    expect(validarArchivoImagen(new File(['x'], 'a.png', { type: 'image/png' }), tx)).toBe('');
  });

  it('muestra la imagen y, si no hay o falla, el respaldo de su categoría', async () => {
    const conImagen = mount(ProductoImagen, { props: { url: 'https://cdn.test/a.webp', nombre: 'Agua', categoria: 'Hidratación' } });
    expect(conImagen.find('img').attributes('alt')).toBe('Agua');
    await conImagen.find('img').trigger('error');
    expect(conImagen.find('img').exists()).toBe(false);
    expect(conImagen.classes()).toContain('g-hidratacion');

    expect(mount(ProductoImagen, { props: { nombre: 'Proteína whey 2 lb', categoria: null } }).classes()).toContain('g-suplementos');
    expect(mount(ProductoImagen, { props: { nombre: 'Toalla', categoria: 'Accesorios' } }).classes()).toContain('g-accesorios');
    // La categoría manda sobre el nombre.
    expect(mount(ProductoImagen, { props: { nombre: 'Barra de proteína', categoria: 'Snacks' } }).classes()).toContain('g-snacks');
    expect(mount(ProductoImagen, { props: { nombre: 'Bebida energética', categoria: 'Energía' } }).classes()).toContain('g-energia');
    expect(mount(ProductoImagen, { props: { nombre: 'Llavero', categoria: 'Otros' } }).find('[role="img"]').attributes('aria-label')).toBe('Llavero');
  });
});
