<script setup lang="ts">
/**
 * Ajuste de producto: Entrada, Merma/Salida o Ajuste exacto por conteo físico,
 * con botones rápidos de cantidad, FfField, motivo opcional y vista previa del stock resultante.
 */
import { computed, ref } from 'vue';
import FfDialogo from '@/components/ui/FfDialogo.vue';
import FfButton from '@/components/ui/FfButton.vue';
import FfField from '@/components/ui/FfField.vue';
import { tx } from '@/composables/useUiLang';
import { estadoStock, movimientoAjuste, type TipoAjuste } from './posUtils';

const props = withDefaults(defineProps<{
  nombre: string;
  stock: number;
  minimo: number;
  tipoInicial?: TipoAjuste;
  guardando?: boolean;
}>(), { tipoInicial: 'entrada', guardando: false });

const emit = defineEmits<{
  cerrar: [];
  guardar: [mov: { tipo: 'entrada' | 'ajuste'; cantidad: number; nota: string | null }];
}>();

const tipo = ref<TipoAjuste>(props.tipoInicial);
const cantidad = ref<string | number>('');
const motivo = ref('');

const CANTIDADES_RAPIDAS = [1, 5, 10, 25] as const;

const OPCIONES = computed(() => [
  { id: 'entrada' as const, titulo: tx('Entrada', 'Restock'), detalle: tx('Llegó mercancía', 'Goods received'), signo: '+' },
  { id: 'merma' as const, titulo: tx('Merma / Salida', 'Shrinkage / Out'), detalle: tx('Caducó, se dañó o se usó', 'Expired, damaged or used'), signo: '−' },
  { id: 'exacto' as const, titulo: tx('Ajuste exacto', 'Exact count'), detalle: tx('Conteo físico real', 'Physical count'), signo: '=' },
]);

const etiquetaCantidad = computed(() => tipo.value === 'exacto'
  ? tx('Existencia contada', 'Counted stock')
  : tipo.value === 'merma' ? tx('Piezas que salen', 'Units out') : tx('Piezas que entran', 'Units in'));

const cantidadNum = computed<number | null>(() => {
  if (cantidad.value === '' || cantidad.value === null) return null;
  const n = Number(cantidad.value);
  return Number.isFinite(n) ? n : null;
});

const mov = computed(() => (cantidadNum.value === null ? null : movimientoAjuste(tipo.value, props.stock, cantidadNum.value)));
const resultante = computed(() => mov.value?.resultante ?? props.stock);
const estado = computed(() => estadoStock(resultante.value, props.minimo));

const errorCantidad = computed(() => {
  if (cantidadNum.value === null) return '';
  const n = cantidadNum.value;
  if (!Number.isInteger(n) || n < 0) return tx('Escribe un número entero.', 'Enter a whole number.');
  if (tipo.value === 'merma' && n > props.stock) return tx(`Solo hay ${props.stock} en existencia.`, `Only ${props.stock} in stock.`);
  if (tipo.value === 'exacto' && n === props.stock) return tx('Es la misma existencia actual.', 'Same as current stock.');
  if (tipo.value !== 'exacto' && n === 0) return tx('Debe ser mayor a 0.', 'Must be greater than 0.');
  return '';
});

const ESTADO_TEXTO = computed(() => ({
  ok: tx('Disponible', 'Available'),
  bajo: tx('Stock bajo', 'Low stock'),
  agotado: tx('Agotado', 'Out of stock'),
}));

function aplicarRapida(n: number) {
  if (tipo.value === 'merma') {
    cantidad.value = Math.min(props.stock, n);
  } else if (tipo.value === 'exacto') {
    cantidad.value = n;
  } else {
    cantidad.value = (cantidadNum.value ?? 0) + n;
  }
}

function enviar() {
  if (!mov.value || props.guardando) return;
  const prefijo = tipo.value === 'merma' ? tx('Merma', 'Shrinkage') : tipo.value === 'exacto' ? tx('Conteo físico', 'Physical count') : '';
  const nota = [prefijo, motivo.value.trim()].filter(Boolean).join(': ') || null;
  emit('guardar', { tipo: mov.value.tipo, cantidad: mov.value.cantidad, nota });
}
</script>

<template>
  <FfDialogo :titulo="tx('Ajuste de producto', 'Product adjustment')" :subtitulo="nombre" ancho="sm" :ocupado="guardando" @cerrar="emit('cerrar')">
    <form class="aj" @submit.prevent="enviar">
      <div class="aj__tipos" role="radiogroup" :aria-label="tx('Tipo de movimiento', 'Movement type')">
        <label v-for="o in OPCIONES" :key="o.id" class="aj__tipo" :class="{ on: tipo === o.id }">
          <input v-model="tipo" type="radio" name="aj-tipo" :value="o.id" />
          <span class="aj__signo" aria-hidden="true">{{ o.signo }}</span>
          <span class="aj__tipo-txt"><strong>{{ o.titulo }}</strong><small>{{ o.detalle }}</small></span>
        </label>
      </div>

      <div class="aj__cant-bloque">
        <FfField
          v-model="cantidad"
          type="number"
          inputmode="numeric"
          :label="etiquetaCantidad"
          :min="0"
          :max="tipo === 'merma' ? stock : 100000"
          :step="1"
          required
          :error="errorCantidad"
        />
        <div class="aj__rapidas" :aria-label="tx('Cantidades rápidas', 'Quick quantities')">
          <button
            v-for="n in CANTIDADES_RAPIDAS"
            :key="n"
            type="button"
            class="aj__rapida"
            :disabled="tipo === 'merma' && stock === 0"
            @click="aplicarRapida(n)"
          >
            {{ tipo === 'exacto' ? `=${n}` : `+${n}` }}
          </button>
        </div>
      </div>

      <FfField
        v-model="motivo"
        type="text"
        :label="tx('Motivo (opcional)', 'Reason (optional)')"
        :maxlength="200"
        :placeholder="tipo === 'merma' ? tx('Ej. caducado, roto, cortesía…', 'E.g. expired, broken, courtesy…') : tx('Ej. proveedor, factura…', 'E.g. supplier, invoice…')"
      />

      <div class="aj__preview" :class="`is-${estado}`" aria-live="polite">
        <div><small>{{ tx('Actual', 'Current') }}</small><strong>{{ stock }}</strong></div>
        <span class="aj__flecha" aria-hidden="true">→</span>
        <div><small>{{ tx('Resultante', 'Result') }}</small><strong>{{ resultante }}</strong></div>
        <span class="aj__estado">{{ ESTADO_TEXTO[estado] }}</span>
      </div>
    </form>
    <template #pie>
      <FfButton variante="secundario" :disabled="guardando" @click="emit('cerrar')">{{ tx('Cancelar', 'Cancel') }}</FfButton>
      <FfButton :disabled="!mov" :cargando="guardando" :texto-cargando="tx('Guardando…', 'Saving…')" @click="enviar">{{ tx('Guardar ajuste', 'Save adjustment') }}</FfButton>
    </template>
  </FfDialogo>
</template>

<style scoped>
.aj { display: grid; gap: 14px; min-width: 0; }
.aj__tipos { display: grid; gap: 8px; }
.aj__tipo {
  display: flex; align-items: center; gap: 12px; min-width: 0; padding: 10px 12px; border: 1px solid var(--ui-border); border-radius: 12px;
  background: var(--ui-surface-2); cursor: pointer; transition: border-color var(--ui-dur, .15s) ease;
}
.aj__tipo input { position: absolute; opacity: 0; pointer-events: none; }
.aj__tipo.on { border-color: var(--ui-primary); background: color-mix(in srgb, var(--ui-primary) 10%, var(--ui-surface-2)); }
.aj__tipo:focus-within { outline: 2px solid var(--ui-accent); outline-offset: 2px; }
.aj__signo {
  flex: none; display: grid; place-items: center; width: 32px; height: 32px; border-radius: 9px;
  background: color-mix(in srgb, var(--ui-primary) 14%, transparent); color: var(--ui-primary); font-size: 1.1rem; font-weight: 800;
}
.aj__tipo-txt { display: grid; min-width: 0; }
.aj__tipo-txt strong { color: var(--ui-title); font-size: .88rem; }
.aj__tipo-txt small { color: var(--ui-muted); font-size: .74rem; }
.aj__cant-bloque { display: grid; gap: 8px; }
.aj__rapidas { display: flex; flex-wrap: wrap; gap: 6px; }
.aj__rapida {
  min-height: 30px; padding: 0 11px; border: 1px solid var(--ui-border-strong); border-radius: 999px;
  background: transparent; color: var(--ui-text); font: inherit; font-size: .76rem; font-weight: 700; cursor: pointer;
}
.aj__rapida:hover:not(:disabled) { border-color: var(--ui-accent); color: var(--ui-accent); }
.aj__rapida:disabled { opacity: .45; cursor: not-allowed; }
.aj__preview {
  display: flex; align-items: center; flex-wrap: wrap; gap: 14px; padding: 12px 14px; border-radius: 12px;
  border: 1px solid var(--ui-border); background: var(--ui-surface-2);
}
.aj__preview div { display: grid; }
.aj__preview small { color: var(--ui-muted); font-size: .7rem; text-transform: uppercase; letter-spacing: .06em; }
.aj__preview strong { color: var(--ui-title); font-family: var(--ff-font-heading); font-weight: 600; font-variant-numeric: tabular-nums; font-size: 1.6rem; line-height: 1.2; }
.aj__flecha { color: var(--ui-muted); font-size: 1.2rem; }
.aj__estado { margin-left: auto; padding: 4px 10px; border-radius: 999px; font-size: .74rem; font-weight: 800; white-space: nowrap; }
.is-ok .aj__estado { background: color-mix(in srgb, var(--ui-success) 16%, transparent); color: var(--ui-success); }
.is-bajo .aj__estado { background: color-mix(in srgb, var(--ui-warning) 16%, transparent); color: var(--ui-warning); }
.is-agotado .aj__estado { background: color-mix(in srgb, var(--ui-danger) 16%, transparent); color: var(--ui-danger); }
</style>
