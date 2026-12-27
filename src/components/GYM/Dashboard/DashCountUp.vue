<script setup lang="ts">
// Cifra con conteo progresivo. Acepta números o texto ya formateado ("$1,234.50", "12", "—"):
// anima solo la parte numérica y conserva prefijo, sufijo, decimales y separador de miles.
// Al cambiar el valor (p. ej. otra sede) cuenta desde la cifra anterior. Respeta prefers-reduced-motion.
import { computed, onBeforeUnmount, ref, watch } from 'vue';

const props = withDefaults(defineProps<{ value: string | number | null | undefined; duration?: number }>(), { duration: 900 });

interface Partes { pre: string; num: number; post: string; dec: number; miles: boolean }
const PATRON = /^(.*?)(-?\d[\d,]*(?:\.\d+)?)(.*)$/s;

const partir = (v: unknown): Partes | null => {
  const m = PATRON.exec(String(v ?? ''));
  if (!m) return null;
  const crudo = m[2] ?? '';
  const n = Number(crudo.replace(/,/g, ''));
  if (!Number.isFinite(n)) return null;
  return { pre: m[1] ?? '', num: n, post: m[3] ?? '', dec: (crudo.split('.')[1] ?? '').length, miles: crudo.includes(',') };
};

const formatear = (p: Partes, n: number) => {
  const [ent = '0', frac] = Math.abs(n).toFixed(p.dec).split('.');
  const entero = p.miles ? ent.replace(/\B(?=(\d{3})+(?!\d))/g, ',') : ent;
  return `${p.pre}${n < 0 ? '-' : ''}${entero}${frac ? `.${frac}` : ''}${p.post}`;
};

const texto = ref(String(props.value ?? ''));
let actual = 0;
let frame = 0;

const reducido = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

const animar = (v: unknown) => {
  cancelAnimationFrame(frame);
  const p = partir(v);
  if (!p || reducido() || typeof requestAnimationFrame === 'undefined') {
    texto.value = String(v ?? '');
    if (p) actual = p.num;
    return;
  }
  const desde = actual;
  const inicio = performance.now();
  const paso = (ahora: number) => {
    const t = Math.min(1, (ahora - inicio) / props.duration);
    const e = 1 - Math.pow(1 - t, 3);
    actual = desde + (p.num - desde) * e;
    texto.value = t < 1 ? formatear(p, actual) : String(v ?? '');
    if (t < 1) frame = requestAnimationFrame(paso);
    else actual = p.num;
  };
  frame = requestAnimationFrame(paso);
};

watch(() => props.value, animar, { immediate: true });
onBeforeUnmount(() => cancelAnimationFrame(frame));

const final = computed(() => String(props.value ?? ''));
</script>

<template>
  <span class="count-up"><span aria-hidden="true">{{ texto }}</span><span class="sr-only">{{ final }}</span></span>
</template>

<style scoped>
.count-up { font-variant-numeric: tabular-nums; }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
</style>
