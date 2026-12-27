<script setup lang="ts">
// El socio califica su gimnasio y las clases a las que fue en las últimas dos semanas.
import { computed, onMounted, reactive, ref } from 'vue';
import FfButton from '@/components/ui/FfButton.vue';
import FfDialogo from '@/components/ui/FfDialogo.vue';
import FfEstrellas from '@/components/ui/FfEstrellas.vue';
import FfField from '@/components/ui/FfField.vue';
import { tx } from '@/composables/useUiLang';
import { idioma } from '@/i18n/traducir';
import { textoSeguro } from '@/utils/erroresApi';
import { solicitudMiembro } from './memberSesion.js';

interface Clase { reserva_id: number; nombre: string; instructor: string; fecha: string; estrellas: number | null; comentario: string; respuesta: string }
interface Datos { gimnasio: { estrellas: number; comentario: string; respuesta: string } | null; clases: Clase[] }
const props = defineProps<{ gimnasio: string }>();
const d = ref<Datos | null>(null);
const f = reactive({ abierto: false, reserva: 0, titulo: '', estrellas: 0, comentario: '', guardando: false, error: '' });

const cargar = async () => { d.value = await solicitudMiembro<Datos>('/api/member/opiniones').catch(() => d.value); };
onMounted(cargar);
const dia = (x: string) => new Intl.DateTimeFormat(idioma.value, { weekday: 'long', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${x}T00:00:00Z`));
const clases = computed(() => (d.value?.clases ?? []).slice(0, 4));

const abrir = (c?: Clase) => Object.assign(f, { abierto: true, reserva: c?.reserva_id ?? 0, titulo: c ? c.nombre : props.gimnasio, estrellas: (c ? c.estrellas : d.value?.gimnasio?.estrellas) ?? 0, comentario: (c ? c.comentario : d.value?.gimnasio?.comentario) ?? '', error: '' });
async function enviar() {
  if (!f.estrellas || f.guardando) return;
  f.guardando = true; f.error = '';
  try {
    await solicitudMiembro('/api/member/opiniones', { method: 'POST', body: JSON.stringify({ ...(f.reserva && { reserva_id: f.reserva }), estrellas: f.estrellas, comentario: f.comentario }) });
    f.abierto = false; await cargar();
  } catch (e) { f.error = textoSeguro(e, tx('No se pudo guardar tu opinión.', 'Your review could not be saved.')); }
  finally { f.guardando = false; }
}
</script>

<template>
  <section v-if="d" class="card panel mo" aria-labelledby="mo-t">
    <header><h2 id="mo-t">{{ tx('Tu opinión', 'Your review') }}</h2><p>{{ tx('Ayuda a tu gimnasio a mejorar', 'Help your gym get better') }}</p></header>
    <ul>
      <li>
        <div><b>{{ gimnasio || tx('Tu gimnasio', 'Your gym') }}</b><FfEstrellas v-if="d.gimnasio" lectura :model-value="d.gimnasio.estrellas" :tamano="18" /><small v-else>{{ tx('Todavía no lo calificas', 'Not rated yet') }}</small><p v-if="d.gimnasio?.respuesta">{{ tx('Te contestaron', 'They replied') }}: {{ d.gimnasio.respuesta }}</p></div>
        <FfButton :variante="d.gimnasio ? 'secundario' : 'primario'" tamano="sm" @click="abrir()">{{ d.gimnasio ? tx('Cambiar', 'Change') : tx('Calificar', 'Rate') }}</FfButton>
      </li>
      <li v-for="c in clases" :key="c.reserva_id">
        <div><b>{{ c.nombre }}</b><FfEstrellas v-if="c.estrellas" lectura :model-value="c.estrellas" :tamano="18" /><small>{{ [c.instructor, dia(c.fecha)].filter(Boolean).join(' · ') }}</small><p v-if="c.respuesta">{{ tx('Te contestaron', 'They replied') }}: {{ c.respuesta }}</p></div>
        <FfButton variante="secundario" tamano="sm" @click="abrir(c)">{{ c.estrellas ? tx('Cambiar', 'Change') : tx('Calificar', 'Rate') }}</FfButton>
      </li>
    </ul>

    <FfDialogo v-if="f.abierto" :titulo="f.titulo" :subtitulo="tx('¿Cómo te fue?', 'How was it?')" ancho="sm" :ocupado="f.guardando" @cerrar="f.abierto = false">
      <form id="mo-form" class="mo-form" @submit.prevent="enviar">
        <FfEstrellas v-model="f.estrellas" />
        <FfField v-model="f.comentario" as="textarea" :maxlength="500" :label="tx('Cuéntanos más (opcional)', 'Tell us more (optional)')" />
        <small>{{ f.reserva ? tx('La gerencia ve tu nombre; el entrenador no.', 'Management sees your name; the coach does not.') : tx('La gerencia ve tu nombre y puede contestarte.', 'Management sees your name and can reply.') }}</small>
        <p v-if="f.error" role="alert">{{ f.error }}</p>
      </form>
      <template #pie><FfButton type="submit" form="mo-form" :cargando="f.guardando" :disabled="!f.estrellas">{{ tx('Enviar opinión', 'Send review') }}</FfButton></template>
    </FfDialogo>
  </section>
</template>

<style scoped>
.mo { display: grid; gap: 8px; }
.mo header h2 { margin: 0; color: var(--ui-title); font-family: var(--ff-font-heading); font-size: 1.3rem; font-weight: 600; letter-spacing: 0; text-transform: none; }
.mo header p { margin: 3px 0 0; color: var(--ui-muted); font-size: 0.9rem; }
.mo ul { display: grid; margin: 0; padding: 0; list-style: none; }
.mo li { display: flex; align-items: center; justify-content: space-between; gap: 16px; min-height: 68px; padding: 10px 0; border-top: 1px solid var(--ui-border); }
.mo li:first-child { border-top: 0; }
.mo li > div { display: grid; justify-items: start; gap: 4px; min-width: 0; }
.mo li b { color: var(--ui-title); overflow-wrap: anywhere; }
.mo small { color: var(--ui-muted); font-size: 0.86rem; line-height: 1.4; }
.mo li p { margin: 2px 0 0; font-size: 0.9rem; line-height: 1.4; overflow-wrap: anywhere; }
.mo-form { display: grid; gap: 16px; }
.mo-form small { color: var(--ui-muted); line-height: 1.4; }
.mo-form p { margin: 0; color: var(--ui-danger); }
</style>
