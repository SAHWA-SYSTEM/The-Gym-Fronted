<script setup lang="ts">
// Selector de idioma, idéntico en todos los headers, el acceso y el home. Menú propio (no <select>).
import { nextTick, onBeforeUnmount, ref } from 'vue';
import { useUiLang } from '@/composables/useUiLang';
import { IDIOMAS, idioma, type Idioma } from '@/i18n/traducir';
import { setUiLang } from '@/utils/langPrefs';

withDefaults(defineProps<{ compact?: boolean }>(), { compact: false });
const { tx } = useUiLang();
const abierto = ref(false);
const raiz = ref<HTMLElement | null>(null);

const alTocarFuera = (e: Event) => { if (!raiz.value?.contains(e.target as Node)) cerrar(); };
function cerrar(devolverFoco = false) {
  abierto.value = false;
  document.removeEventListener('pointerdown', alTocarFuera);
  if (devolverFoco) raiz.value?.querySelector<HTMLElement>('.ff-lang__btn')?.focus();
}
async function alternar() {
  if (abierto.value) { cerrar(); return; }
  abierto.value = true;
  document.addEventListener('pointerdown', alTocarFuera);
  await nextTick();
  raiz.value?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus();
}
function mover(paso: number) {
  const ops = [...(raiz.value?.querySelectorAll<HTMLElement>('.ff-lang__op') ?? [])];
  const i = ops.indexOf(document.activeElement as HTMLElement);
  ops[(i + paso + ops.length) % ops.length]?.focus();
}
function elegir(id: Idioma) {
  void setUiLang(id);
  cerrar(true);
}
onBeforeUnmount(() => cerrar());
</script>

<template>
  <div ref="raiz" class="ff-lang" :class="{ 'is-compact': compact }" @keydown.esc.stop="cerrar(true)">
    <button type="button" class="ff-lang__btn" aria-haspopup="menu" :aria-expanded="abierto" :aria-label="`${tx('Idioma', 'Language')}: ${IDIOMAS.find((i) => i.id === idioma)?.nombre}`" @click="alternar">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.6 2.6 3.9 5.6 3.9 9s-1.3 6.4-3.9 9c-2.6-2.6-3.9-5.6-3.9-9S9.4 5.6 12 3z" /></svg>
      <span>{{ idioma.toUpperCase() }}</span>
    </button>
    <div v-if="abierto" class="ff-lang__menu" role="menu" :aria-label="tx('Idioma', 'Language')" @keydown.down.prevent="mover(1)" @keydown.up.prevent="mover(-1)">
      <button v-for="i in IDIOMAS" :key="i.id" type="button" class="ff-lang__op" role="menuitemradio" :aria-checked="i.id === idioma" :lang="i.region" @click="elegir(i.id)">
        {{ i.nombre }}
        <svg v-if="i.id === idioma" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M5 12.500l4.5 4.500L19 7.5" /></svg>
      </button>
    </div>
  </div>
</template>

<style scoped>
.ff-lang { position: relative; flex: none; font-family: var(--ff-font-body); }
.ff-lang__btn { display: inline-flex; align-items: center; gap: 6px; height: 36px; padding: 0 12px; border: 1px solid var(--ui-border); border-radius: 999px; background: var(--ui-input); color: var(--ui-title); font: 600 0.78rem/1 var(--ff-font-body); cursor: pointer; }
.ff-lang__btn svg { width: 16px; height: 16px; }
.ff-lang__btn:hover { border-color: var(--ui-border-strong); }
.ff-lang__menu { position: absolute; top: calc(100% + 8px); right: 0; z-index: var(--ff-z-sheet); display: grid; min-width: 172px; padding: 6px; border: 1px solid var(--ui-border-strong); border-radius: 14px; background: var(--ui-surface); box-shadow: var(--ff-shadow-lg); }
.ff-lang__op { display: flex; align-items: center; justify-content: space-between; min-height: var(--ff-tap); padding: 0 12px; border: 0; border-radius: 9px; background: transparent; color: var(--ui-text); font: 500 0.9rem/1.2 var(--ff-font-body); text-align: left; cursor: pointer; }
.ff-lang__op svg { width: 16px; height: 16px; }
.ff-lang__op:hover, .ff-lang__op:focus-visible { background: var(--ui-surface-2); color: var(--ui-title); }
.ff-lang__op[aria-checked="true"] { color: var(--ui-title); font-weight: 700; }
.ff-lang.is-compact .ff-lang__btn { padding: 0 9px; }
</style>
