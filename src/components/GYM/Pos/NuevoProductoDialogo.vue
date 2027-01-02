<script setup lang="ts">
import { simboloMoneda } from '@/utils/region';
/**
 * Alta de un producto en el catálogo de la sucursal (gerencia): imagen opcional, categoría, SKU sugerido, precio,
 * costo con margen en vivo y existencia inicial. Al terminar emite `creado` con el aviso ya redactado.
 */
import { computed, onUnmounted, ref, useId } from 'vue';
import FfButton from '@/components/ui/FfButton.vue';
import FfDialogo from '@/components/ui/FfDialogo.vue';
import FfField from '@/components/ui/FfField.vue';
import ProductoImagen from '@/components/ui/ProductoImagen.vue';
import { tx } from '@/composables/useUiLang';
import { comprimirImagen, validarArchivoImagen } from '@/utils/comprimirImagen';
import { textoSeguro } from '@/utils/erroresApi';
import { CATEGORIAS_RAPIDAS, dinero, estadoStock, generarSku, margen } from './posUtils';

const props = defineProps<{
  skus: Array<string | null | undefined>;
  /** Crea el producto y devuelve su id. */
  crear: (body: Record<string, unknown>) => Promise<{ ID_Producto?: number } | null>;
  subirImagen: (id: number, archivo: File) => Promise<unknown>;
}>();
const emit = defineEmits<{
  creado: [texto: string, tipo: 'success' | 'warning'];
  aviso: [texto: string, tipo: 'error' | 'warning'];
  cerrar: [];
}>();

const idForm = `pos-alta-${useId()}`;
const form = ref({
  Nombre: '', SKU: '', Categoria: '', Precio: '' as number | string, Costo: '' as number | string,
  Stock_Minimo: 0 as number | string, Stock_Inicial: 0 as number | string,
});
const guardando = ref(false);

/* Imagen opcional: se comprime antes de subir. */
const imagen = ref<File | null>(null);
const vista = ref<string | null>(null);
function quitarImagen() {
  if (vista.value) URL.revokeObjectURL(vista.value);
  vista.value = null;
  imagen.value = null;
}
async function elegirImagen(e: Event) {
  const f = (e.target as HTMLInputElement).files?.[0];
  (e.target as HTMLInputElement).value = '';
  if (!f) return;
  const motivo = validarArchivoImagen(f, tx);
  if (motivo) { emit('aviso', motivo, 'warning'); return; }
  try {
    const lista = await comprimirImagen(f);
    quitarImagen();
    imagen.value = lista;
    vista.value = URL.createObjectURL(lista);
  } catch {
    emit('aviso', tx('No se pudo leer la imagen.', 'Could not read the image.'), 'error');
  }
}
onUnmounted(quitarImagen);

const skuSugerido = computed(() => (form.value.Nombre.trim() ? generarSku(form.value.Nombre, form.value.Categoria, props.skus) : ''));
const margenForm = computed(() => {
  const precio = Number(form.value.Precio);
  if (!Number.isFinite(precio) || precio < 0) return null;
  return margen(precio, form.value.Costo === '' ? null : Number(form.value.Costo));
});
const estado = computed(() => estadoStock(Number(form.value.Stock_Inicial || 0), Number(form.value.Stock_Minimo || 0)));
const ESTADO = computed(() => ({ ok: tx('Disponible', 'Available'), bajo: tx('Stock bajo', 'Low stock'), agotado: tx('Agotado', 'Out of stock') }));

async function guardar() {
  const nombre = form.value.Nombre.trim();
  if (guardando.value || !nombre) return;
  guardando.value = true;
  try {
    const creado = await props.crear({
      Nombre: nombre,
      SKU: form.value.SKU.trim() || null,
      Categoria: form.value.Categoria.trim() || null,
      Precio: Number(form.value.Precio || 0),
      Costo: form.value.Costo === '' ? null : Number(form.value.Costo),
      Stock_Inicial: Number(form.value.Stock_Inicial || 0),
      Stock_Minimo: Number(form.value.Stock_Minimo || 0),
    });
    let sinImagen = false;
    if (imagen.value && creado?.ID_Producto) {
      try { await props.subirImagen(creado.ID_Producto, imagen.value); } catch { sinImagen = true; }
    }
    emit('creado', sinImagen
      ? tx(`«${nombre}» agregado, pero la imagen no se subió; inténtalo desde la lista.`, `“${nombre}” added, but the image failed; retry from the list.`)
      : tx(`«${nombre}» agregado al catálogo.`, `“${nombre}” added to the catalog.`), sinImagen ? 'warning' : 'success');
  } catch (e) {
    emit('aviso', textoSeguro(e, tx('No se pudo guardar el producto.', 'Could not save the product.')), 'error');
  } finally {
    guardando.value = false;
  }
}
</script>

<template>
  <FfDialogo :titulo="tx('Nuevo producto', 'New product')" :subtitulo="tx('Se agrega al catálogo de esta sucursal.', 'It is added to this branch\'s catalog.')" ancho="md" :ocupado="guardando" @cerrar="emit('cerrar')">
    <form :id="idForm" class="pos__alta" @submit.prevent="guardar">
      <div class="alta__imagen">
        <span class="alta__vista"><ProductoImagen :url="vista" :nombre="form.Nombre || tx('Producto', 'Product')" :categoria="form.Categoria" /></span>
        <div class="alta__imagen-acc">
          <label class="alta__archivo">
            <input type="file" accept="image/jpeg,image/png,image/webp" @change="elegirImagen" />
            {{ vista ? tx('Cambiar imagen', 'Change image') : tx('Agregar imagen', 'Add image') }}
          </label>
          <button v-if="vista" type="button" class="alta__quitar" @click="quitarImagen">{{ tx('Quitar', 'Remove') }}</button>
          <small>{{ tx('Opcional. JPG, PNG o WebP.', 'Optional. JPG, PNG or WebP.') }}</small>
        </div>
      </div>

      <FfField v-model="form.Nombre" required :maxlength="120" :label="tx('Nombre', 'Name')" :placeholder="tx('Ej. Agua natural 1 L', 'E.g. Still water 1 L')" />

      <div class="alta__grupo">
        <span class="alta__etq">{{ tx('Categoría', 'Category') }}</span>
        <div class="alta__cats" data-fito="opciones" :data-etiqueta="tx('Categoría', 'Category')">
          <button v-for="c in CATEGORIAS_RAPIDAS" :key="c.prefijo" type="button" :class="{ on: form.Categoria === tx(c.es, c.en) }" @click="form.Categoria = tx(c.es, c.en)">{{ tx(c.es, c.en) }}</button>
        </div>
        <FfField v-model="form.Categoria" :maxlength="60" :aria-label="tx('Otra categoría', 'Other category')" :placeholder="tx('U otra categoría…', 'Or another category…')" />
      </div>

      <div class="alta__sku">
        <FfField v-model="form.SKU" :label="tx('Código (SKU)', 'Code (SKU)')" :maxlength="60" :placeholder="skuSugerido || tx('Opcional', 'Optional')" />
        <FfButton variante="secundario" :disabled="!form.Nombre.trim()" @click="form.SKU = skuSugerido">{{ tx('Generar', 'Generate') }}</FfButton>
      </div>

      <div class="alta__fila">
        <FfField v-model="form.Precio" type="number" inputmode="decimal" :prefix="simboloMoneda()" :min="0" :step="0.01" required :label="tx('Precio de venta', 'Sale price')" placeholder="0.00" />
        <FfField v-model="form.Costo" type="number" inputmode="decimal" :prefix="simboloMoneda()" :min="0" :step="0.01" :label="tx('Costo', 'Cost')" :placeholder="tx('Opcional', 'Optional')" />
        <FfField v-model="form.Stock_Inicial" type="number" inputmode="numeric" :min="0" :step="1" :label="tx('Existencia inicial', 'Initial stock')" />
        <FfField v-model="form.Stock_Minimo" type="number" inputmode="numeric" :min="0" :step="1" :label="tx('Avisar cuando queden', 'Alert when left')" />
      </div>

      <dl v-if="form.Nombre.trim() || margenForm" class="pos__preview-card" aria-live="polite">
        <div>
          <dt>{{ tx('Ganas por pieza', 'Profit per unit') }}</dt>
          <dd v-if="margenForm" :class="{ neg: margenForm.monto < 0 }">{{ dinero(margenForm.monto) }} <small>({{ margenForm.porcentaje }}%)</small></dd>
          <dd v-else class="pendiente">{{ tx('Escribe el costo', 'Enter the cost') }}</dd>
        </div>
        <div><dt>{{ tx('Código', 'Code') }}</dt><dd class="codigo">{{ form.SKU.trim() || skuSugerido || '—' }}</dd></div>
        <div><dt>{{ tx('Empieza como', 'Starts as') }}</dt><dd class="estado" :class="`is-${estado}`">{{ ESTADO[estado] }}</dd></div>
      </dl>
    </form>
    <template #pie>
      <FfButton variante="secundario" :disabled="guardando" @click="emit('cerrar')">{{ tx('Cancelar', 'Cancel') }}</FfButton>
      <FfButton type="submit" :form="idForm" :disabled="!form.Nombre.trim()" :cargando="guardando" :texto-cargando="tx('Agregando…', 'Adding…')">{{ tx('Agregar al catálogo', 'Add to catalog') }}</FfButton>
    </template>
  </FfDialogo>
</template>

<style scoped>
.pos__alta { display: grid; gap: 16px; min-width: 0; }
.alta__imagen { display: grid; grid-template-columns: 84px minmax(0, 1fr); gap: 16px; align-items: center; }
.alta__vista { display: block; width: 84px; height: 84px; overflow: hidden; border: 1px solid var(--ui-border); border-radius: var(--ui-radius); }
.alta__imagen-acc { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; min-width: 0; }
.alta__imagen-acc small { width: 100%; color: var(--ui-muted); font-size: 0.78rem; }
.alta__archivo { display: inline-flex; align-items: center; min-height: 40px; padding: 0 14px; border: 1px solid var(--ui-border-strong); border-radius: var(--ui-radius); color: var(--ui-title); font-size: 0.84rem; font-weight: 600; cursor: pointer; }
.alta__archivo:hover, .alta__archivo:focus-within { border-color: var(--ui-accent); }
.alta__archivo input { position: absolute; width: 1px; height: 1px; opacity: 0; pointer-events: none; }
.alta__quitar { min-height: 40px; padding: 0 10px; border: 0; border-radius: var(--ui-radius); background: transparent; color: var(--ui-danger); font: inherit; font-size: 0.82rem; font-weight: 600; cursor: pointer; }
.alta__grupo { display: grid; gap: 8px; min-width: 0; }
.alta__etq { color: var(--ui-label); font-size: 0.82rem; font-weight: 600; }
.alta__cats { display: flex; flex-wrap: wrap; gap: 6px; }
.alta__cats button { min-height: 38px; padding: 0 14px; border: 1px solid var(--ui-border-strong); border-radius: 999px; background: transparent; color: var(--ui-text); font: inherit; font-size: 0.82rem; font-weight: 600; cursor: pointer; }
.alta__cats button.on { border-color: var(--ui-accent); background: color-mix(in srgb, var(--ui-accent) 14%, transparent); color: var(--ui-title); }
.alta__cats button:focus-visible, .alta__quitar:focus-visible { outline: 2px solid var(--ui-accent); outline-offset: 2px; }
.alta__sku { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 8px; align-items: end; }
.alta__fila { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px 12px; align-items: end; }
.pos__preview-card { display: grid; grid-template-columns: 1.3fr 1.4fr 1fr; gap: 12px 18px; margin: 0; padding: 14px 16px; border-radius: var(--ui-radius); background: color-mix(in srgb, var(--ui-text) 6%, transparent); }
.pos__preview-card div { min-width: 0; }
.pos__preview-card dt { color: var(--ui-muted); font-size: 0.76rem; }
.pos__preview-card dd { margin: 2px 0 0; color: var(--ui-title); font-size: 0.92rem; font-weight: 600; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
.pos__preview-card dd.neg { color: var(--ui-danger); }
.pos__preview-card dd.pendiente { color: var(--ui-muted); font-weight: 500; }
.pos__preview-card dd.codigo { font-family: var(--ff-font-mono); font-size: 0.82rem; }
.pos__preview-card .is-ok { color: var(--ui-success); }
.pos__preview-card .is-bajo { color: var(--ui-warning); }
.pos__preview-card .is-agotado { color: var(--ui-danger); }
@media (max-width: 480px) { .pos__preview-card { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
</style>
