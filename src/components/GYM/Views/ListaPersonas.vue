<script setup lang="ts">
/**
 * Lista de personas del gimnasio (Clientes y Personal): tabla en pantallas grandes y tarjetas en celular y tableta.
 * Solo dibuja; la pantalla que la usa carga los datos y atiende `accion`.
 */
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { tx } from '@/composables/useUiLang';

export type AccionPersona = 'editar' | 'estadisticas' | 'correo' | 'whatsapp' | 'credencial' | 'eliminar';
export interface PersonaLista {
  id: number;
  name: string;
  email: string;
  phone: string;
  foto: string | null;
  /** Segunda línea: tarifa del socio, sede del empleado… */
  detalle?: string;
  /** Texto del distintivo (estado o puesto) y su color (token del tema). */
  estado: string;
  tono: string;
  /** Dato extra de la columna central (corte, sede). */
  extra?: string;
}
withDefaults(defineProps<{
  personas: readonly PersonaLista[];
  tituloEstado: string;
  tituloExtra?: string;
  acciones?: readonly AccionPersona[];
  /** Texto de la acción de borrado: en socios es un retiro temporal. */
  textoEliminar?: string;
}>(), { tituloExtra: '', acciones: () => ['editar', 'correo', 'whatsapp', 'credencial', 'eliminar'], textoEliminar: '' });
const emit = defineEmits<{ accion: [tipo: AccionPersona, persona: PersonaLista] }>();

const consulta = window.matchMedia('(min-width: 1024px)');
const esTabla = ref(consulta.matches);
const alCambiar = (e: MediaQueryListEvent) => { esTabla.value = e.matches; };
onMounted(() => consulta.addEventListener('change', alCambiar));
onBeforeUnmount(() => consulta.removeEventListener('change', alCambiar));

const rotas = ref(new Set<string>());
const conFoto = (p: PersonaLista) => !!p.foto && !rotas.value.has(p.foto);
const iniciales = (n: string) => { const p = n.trim().split(/\s+/); return ((p[0]?.[0] || '') + (p[1]?.[0] || '')).toUpperCase() || '?'; };

const TRAZOS: Record<AccionPersona, string> = {
  editar: 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z',
  estadisticas: 'M4 20V11M10 20V4M16 20v-6M21 20H3',
  correo: 'M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1M3.5 6.5l8.5 6 8.5-6',
  whatsapp: 'M3.5 20.5l1.3-4.3a8.5 8.5 0 1 1 3.2 3.1zM9 8.5c-.3 3 2.8 6.3 6.2 6.5l1-1.8-2.2-1.2-1 .9c-1.1-.5-1.9-1.3-2.3-2.3l.9-1L10.4 7.5z',
  credencial: 'M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1M8.5 12a1.8 1.8 0 1 0 0-3.6 1.8 1.8 0 0 0 0 3.6M5.8 16c.4-1.3 1.5-2 2.7-2s2.3.7 2.7 2M14.5 9.5H18M14.5 13H18',
  eliminar: 'M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2',
};
const textoAccion = (a: AccionPersona, eliminar: string) => ({
  editar: tx('Ver ficha', 'Open profile'),
  estadisticas: tx('Progreso', 'Progress'),
  correo: tx('Correo', 'Email'),
  whatsapp: 'WhatsApp',
  credencial: tx('Credencial', 'Badge'),
  eliminar: eliminar || tx('Eliminar', 'Delete'),
}[a]);
</script>

<template>
  <div v-if="esTabla" id="tutorial-step-1" class="lp-tabla">
    <table>
      <thead>
        <tr>
          <th>{{ tx('Nombre', 'Name') }}</th>
          <th>{{ tx('Contacto', 'Contact') }}</th>
          <th v-if="tituloExtra">{{ tituloExtra }}</th>
          <th>{{ tituloEstado }}</th>
          <th class="fin">{{ tx('Acciones', 'Actions') }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(p, i) in personas" :key="p.id" :style="{ '--tono': p.tono }">
          <td>
            <button type="button" class="lp-persona" :aria-label="`${textoAccion('editar', '')}: ${p.name}`" @click="emit('accion', 'editar', p)">
              <span class="lp-foto"><img v-if="conFoto(p)" :src="p.foto!" alt="" loading="lazy" @error="rotas.add(p.foto!)" /><template v-else>{{ iniciales(p.name) }}</template></span>
              <span class="lp-nombre"><strong>{{ p.name }}</strong><small v-if="p.detalle">{{ p.detalle }}</small></span>
            </button>
          </td>
          <td class="lp-contacto"><span>{{ p.email || '—' }}</span><small v-if="p.phone">{{ p.phone }}</small></td>
          <td v-if="tituloExtra" class="lp-extra">{{ p.extra || '—' }}</td>
          <td><span class="lp-estado"><i aria-hidden="true"></i>{{ p.estado }}</span></td>
          <td>
            <div :id="i === 0 ? 'tutorial-step-2' : undefined" class="lp-acciones">
              <button v-for="a in acciones" :key="a" type="button" class="lp-ico" :class="`es-${a}`" :title="textoAccion(a, textoEliminar)" :aria-label="`${textoAccion(a, textoEliminar)}: ${p.name}`" @click="emit('accion', a, p)">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="TRAZOS[a]" /></svg>
              </button>
            </div>
          </td>
        </tr>
      </tbody>
    </table>
  </div>

  <ul v-else class="lp-tarjetas">
    <li v-for="(p, i) in personas" :id="i === 0 ? 'tutorial-step-1' : undefined" :key="p.id" class="lp-tarjeta" :style="{ '--tono': p.tono }">
      <button type="button" class="lp-persona" :aria-label="`${textoAccion('editar', '')}: ${p.name}`" @click="emit('accion', 'editar', p)">
        <span class="lp-foto"><img v-if="conFoto(p)" :src="p.foto!" alt="" loading="lazy" @error="rotas.add(p.foto!)" /><template v-else>{{ iniciales(p.name) }}</template></span>
        <span class="lp-nombre">
          <strong>{{ p.name }}</strong>
          <small v-if="p.detalle">{{ p.detalle }}</small>
        </span>
        <span class="lp-estado"><i aria-hidden="true"></i>{{ p.estado }}</span>
      </button>
      <dl class="lp-datos">
        <div v-if="p.phone"><dt>{{ tx('Celular', 'Phone') }}</dt><dd>{{ p.phone }}</dd></div>
        <div v-if="tituloExtra && p.extra"><dt>{{ tituloExtra }}</dt><dd>{{ p.extra }}</dd></div>
        <div v-if="p.email" class="ancho"><dt>{{ tx('Correo', 'Email') }}</dt><dd>{{ p.email }}</dd></div>
      </dl>
      <div :id="i === 0 ? 'tutorial-step-2' : undefined" class="lp-chips" :style="{ '--n': acciones.length }">
        <button v-for="a in acciones" :key="a" type="button" class="lp-chip" :class="`es-${a}`" :aria-label="`${textoAccion(a, textoEliminar)}: ${p.name}`" @click="emit('accion', a, p)">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="TRAZOS[a]" /></svg><span>{{ textoAccion(a, textoEliminar) }}</span>
        </button>
      </div>
    </li>
  </ul>
</template>

<style scoped>
.lp-persona { display: flex; align-items: center; gap: 14px; width: 100%; min-width: 0; padding: 0; border: 0; background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; }
.lp-persona:hover strong { color: var(--ui-accent); }
.lp-foto { width: 46px; height: 46px; flex: none; display: grid; place-items: center; overflow: hidden; border: 2px solid var(--tono); border-radius: 50%; background: color-mix(in srgb, var(--tono) 16%, var(--ui-surface)); color: var(--ui-title); font-family: var(--ff-font-heading); font-size: 0.95rem; font-weight: 500; }
.lp-foto img { width: 100%; height: 100%; object-fit: cover; }
.lp-nombre { min-width: 0; flex: 1; display: grid; gap: 2px; }
.lp-nombre strong { color: var(--ui-title); font-size: 0.95rem; font-weight: 600; line-height: 1.3; overflow-wrap: break-word; transition: color var(--ui-dur) var(--ui-ease); }
.lp-nombre small { color: var(--ui-muted); font-size: 0.79rem; line-height: 1.3; }
.lp-estado { flex: none; display: inline-flex; align-items: center; gap: 7px; min-height: 28px; padding: 4px 11px; border-radius: 999px; background: color-mix(in srgb, var(--tono) 15%, transparent); color: var(--ui-title); font-size: 0.76rem; font-weight: 600; white-space: nowrap; }
.lp-estado i { width: 7px; height: 7px; flex: none; border-radius: 50%; background: var(--tono); }

.lp-tabla { overflow-x: auto; border: 1px solid var(--ui-border); border-radius: var(--ui-radius-lg); background: var(--ui-surface); }
.lp-tabla table { width: 100%; border-collapse: collapse; }
.lp-tabla th { padding: 14px 18px; background: color-mix(in srgb, var(--ui-table-head) 60%, transparent); color: var(--ui-muted); font-size: 0.78rem; font-weight: 600; text-align: left; white-space: nowrap; }
.lp-tabla th.fin { text-align: right; }
.lp-tabla td { padding: 11px 18px; border-top: 1px solid var(--ui-border); vertical-align: middle; }
.lp-tabla tbody tr { transition: background-color var(--ui-dur) var(--ui-ease); }
.lp-tabla tbody tr:hover { background: color-mix(in srgb, var(--tono) 6%, transparent); }
.lp-contacto span { display: block; color: var(--ui-text); font-size: 0.86rem; overflow-wrap: anywhere; }
.lp-contacto small { color: var(--ui-muted); font-size: 0.8rem; white-space: nowrap; font-variant-numeric: tabular-nums; }
.lp-extra { font-size: 0.86rem; white-space: nowrap; font-variant-numeric: tabular-nums; }
.lp-acciones { display: flex; justify-content: flex-end; gap: 2px; }
.lp-ico { width: 40px; height: 40px; flex: none; display: grid; place-items: center; border: 0; border-radius: var(--ui-radius); background: transparent; color: var(--ui-muted); cursor: pointer; transition: background-color var(--ui-dur) var(--ui-ease), color var(--ui-dur) var(--ui-ease); }
.lp-ico svg, .lp-chip svg { width: 19px; height: 19px; flex: none; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
.lp-ico:hover { background: color-mix(in srgb, var(--ui-accent) 15%, transparent); color: var(--ui-title); }
.lp-ico.es-whatsapp:hover { background: color-mix(in srgb, var(--ui-success) 15%, transparent); color: var(--ui-success); }
.lp-ico.es-eliminar:hover { background: color-mix(in srgb, var(--ui-danger) 14%, transparent); color: var(--ui-danger); }

.lp-tarjetas { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 330px), 1fr)); gap: 12px; margin: 0; padding: 0; list-style: none; }
.lp-tarjeta { min-width: 0; display: flex; flex-direction: column; gap: 12px; padding: 14px; border: 1px solid var(--ui-border); border-radius: var(--ui-radius-lg); background: linear-gradient(180deg, color-mix(in srgb, var(--tono) 9%, var(--ui-surface)), var(--ui-surface) 84px); }
.lp-tarjeta .lp-foto { width: 50px; height: 50px; }
.lp-datos { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px 14px; margin: 0; }
.lp-datos .ancho { grid-column: 1 / -1; }
.lp-datos dt { color: var(--ui-muted); font-size: 0.72rem; }
.lp-datos dd { margin: 1px 0 0; color: var(--ui-text); font-size: 0.85rem; line-height: 1.35; overflow-wrap: anywhere; }
.lp-chips { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; margin-top: auto; }
.lp-chip { min-width: 0; min-height: 46px; display: inline-flex; align-items: center; justify-content: center; gap: 7px; padding: 0 6px; border: 0; border-radius: var(--ui-radius); background: color-mix(in srgb, var(--ui-text) 7%, transparent); color: var(--ui-text); font: inherit; font-size: 0.78rem; font-weight: 600; cursor: pointer; }
.lp-chip span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.lp-chip.es-editar { background: color-mix(in srgb, var(--ui-primary) 24%, transparent); color: var(--ui-title); }
.lp-chip.es-whatsapp svg { color: var(--ui-success); }
.lp-chip.es-eliminar, .lp-chip.es-eliminar svg { color: var(--ui-danger); }
.lp-chip:active { background: color-mix(in srgb, var(--ui-text) 14%, transparent); }
:is(.lp-chip, .lp-ico, .lp-persona):focus-visible { outline: 2px solid var(--ui-accent); outline-offset: 2px; border-radius: var(--ui-radius); }
@media (max-width: 359px) { .lp-chip { flex-direction: column; gap: 2px; padding: 6px 2px; font-size: 0.7rem; } }

/* Teléfono: una sola lista. Cada persona ocupa lo justo y sus acciones van en una línea. */
.lp-tarjetas { gap: 0; overflow: hidden; border: 1px solid var(--ui-border); border-radius: var(--ui-radius-lg); background: var(--ui-surface); }
.lp-tarjeta { gap: 10px; padding: 14px; border: 0; border-radius: 0; background: none; }
.lp-tarjeta + .lp-tarjeta { border-top: 1px solid var(--ui-border); }
.lp-tarjeta .lp-foto { width: 44px; height: 44px; }
.lp-datos { display: flex; flex-wrap: wrap; gap: 2px 14px; }
.lp-datos div { display: flex; gap: 5px; min-width: 0; }
.lp-datos dt { font-size: .84rem; }
.lp-datos dd { margin: 0; font-size: .84rem; }
.lp-datos .ancho dt { display: none; }
.lp-chips { display: flex; gap: 4px; }
.lp-chip { flex: 1 1 0; min-height: 44px; background: none; }
.lp-chip:not(.es-editar) span { display: none; }
.lp-chip.es-editar { flex: 0 0 auto; padding: 0 16px; margin-right: 4px; border-radius: 999px; }
.lp-chip.es-editar svg { display: none; }
@media (max-width: 359px) { .lp-chip { padding: 0; } .lp-chip.es-editar { padding: 0 12px; } }
@media (min-width: 700px) {
  .lp-tarjetas { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .lp-tarjeta + .lp-tarjeta { border-top: 0; }
  .lp-tarjeta:nth-child(n + 3) { border-top: 1px solid var(--ui-border); }
  .lp-tarjeta:nth-child(even) { border-left: 1px solid var(--ui-border); }
}
</style>
