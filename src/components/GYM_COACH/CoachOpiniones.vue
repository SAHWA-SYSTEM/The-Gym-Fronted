<script setup lang="ts">
// Cómo califican los socios las clases del entrenador. Sin nombres: el servidor no los manda.
import { onMounted, ref } from 'vue'
import FfEstrellas from '@/components/ui/FfEstrellas.vue'
import { idioma } from '@/i18n/traducir'
import { tx } from '@/composables/useUiLang'
import { coachApi } from './coachApi'

interface Datos { resumen: { total: number; promedio: number | null }; comentarios: Array<{ id: number; clase: string; estrellas: number; comentario: string; mes: string }> }
const d = ref<Datos | null>(null)
onMounted(async () => { d.value = await coachApi<Datos>('/opiniones').catch(() => null) })
const mes = (m: string) => new Intl.DateTimeFormat(idioma.value, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${m}-01T00:00:00Z`))
</script>

<template>
  <section v-if="d" class="c-card co" aria-labelledby="co-t">
    <h2 id="co-t">{{ tx('Opiniones de tus clases', 'Reviews of your classes') }}</h2>
    <p v-if="!d.resumen.total" class="co-nada">{{ tx('Cuando un socio va a una de tus clases, puede calificarla. Aquí verás el resultado, sin nombres.', 'Members can rate a class after attending it. You will see the results here, without names.') }}</p>
    <template v-else>
      <p class="co-nota"><strong>{{ d.resumen.promedio?.toLocaleString(idioma, { minimumFractionDigits: 1 }) }}</strong><span><FfEstrellas lectura :model-value="d.resumen.promedio ?? 0" :tamano="20" /><small>{{ d.resumen.total === 1 ? tx('1 opinión', '1 review') : tx(`${d.resumen.total} opiniones`, `${d.resumen.total} reviews`) }}</small></span></p>
      <ul v-if="d.comentarios.length">
        <li v-for="c in d.comentarios.slice(0, 4)" :key="c.id"><FfEstrellas lectura :model-value="c.estrellas" :tamano="14" /><p>{{ c.comentario }}</p><small>{{ c.clase }} · {{ mes(c.mes) }}</small></li>
      </ul>
    </template>
  </section>
</template>

<style scoped>
.co { display: grid; gap: var(--c-sp-3); }
.co h2:not(#ff) { margin: 0; color: var(--c-titulo); font: 600 1.25rem/1.25 var(--c-font-titulo); letter-spacing: normal; text-transform: none; }
.co-nada { margin: 0; color: var(--c-texto-2); line-height: 1.45; }
.co-nota { display: flex; align-items: center; gap: 14px; margin: 0; }
.co-nota strong { color: var(--c-titulo); font: 600 2.6rem/1 var(--c-font-titulo); }
.co-nota > span { display: grid; gap: 4px; }
.co small { color: var(--c-texto-2); }
.co ul { display: grid; margin: 0; padding: 0; list-style: none; }
.co li { padding: 10px 0; border-top: 1px solid var(--c-borde); }
.co li p { margin: 4px 0 2px; color: var(--c-titulo); line-height: 1.4; overflow-wrap: anywhere; }
</style>
