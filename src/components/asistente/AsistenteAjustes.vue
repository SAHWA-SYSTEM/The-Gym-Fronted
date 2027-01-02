<script setup lang="ts">
/**
 * Sección "Asistente" de Configuración, igual para todos los roles (cada pantalla pone su tarjeta y título).
 * Dueño y Admin encienden el asistente por rol en la sede activa; cada persona puede apagarlo para sí misma.
 * Se guarda al instante: el botón "Guardar cambios" de la pantalla no aplica aquí.
 */
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import FfButton from '@/components/ui/FfButton.vue';
import FfDialogo from '@/components/ui/FfDialogo.vue';
import AsistenteMascota from './AsistenteMascota.vue';
import AsistenteVoz from './AsistenteVoz.vue';
import { aquietarFito, asistente, asistenteApi, cargarAsistente, elegirModoFito, fito, lugarFito, modoFito, ocultarFito, regresarFito, type GestoFito, type Interruptores, type ModoFito, type OpcionAsistente } from '@/composables/useAsistente';
import { hablaDisponible } from '@/composables/useVozAsistente';
import { tx } from '@/composables/useUiLang';
import { textoSeguro } from '@/utils/erroresApi';

type FilaRol = Interruptores & { rol: string };
const roles = ref<FilaRol[]>([]);
const cargando = ref(true);
const error = ref('');
const ocupado = ref('');
/** Las demás sedes del gimnasio; solo se las manda el servidor al dueño. */
const otrasSedes = ref<string[]>([]);
const confirmarSedes = ref(false);
const sedesListas = ref(false);
const codigo = ref<{ codigo: string; vence_minutos: number; enlace: string } | null>(null);

const estado = computed(() => asistente.estado);
const gestiona = computed(() => ['GYM_ACCOUNT', 'GYM_ADMIN'].includes(estado.value?.rol ?? ''));
/** WhatsApp solo se ofrece si SAHWA ya tiene su número conectado. */
const SUB = computed<Exclude<OpcionAsistente, 'activo'>[]>(() => (estado.value?.whatsapp.configurado ? ['voz', 'proactivos', 'whatsapp'] : ['voz', 'proactivos']));
const nombreSub = (o: OpcionAsistente) => (o === 'voz' ? tx('Voz', 'Voice') : o === 'proactivos' ? tx('Avisos', 'Alerts') : 'WhatsApp');
const nombreRol = (r: string) => ({
  GYM_ACCOUNT: tx('Dueño', 'Owner'), GYM_ADMIN: 'Admin', GYM_MANAGER: tx('Gerente', 'Manager'), GYM_RECEPCIONIST: tx('Recepción', 'Front desk'),
  GYM_COACH: tx('Entrenadores', 'Coaches'), MEMBER: tx('Socios', 'Members'),
}[r] ?? r);

let turno = 0;
async function cargar() {
  const mio = ++turno;
  error.value = '';
  codigo.value = null;
  await cargarAsistente();
  let filas: FilaRol[] = [];
  let otras: string[] = [];
  sedesListas.value = false;
  try {
    if (gestiona.value) {
      const r = await asistenteApi<{ roles: FilaRol[]; otras_sedes?: string[] }>('/configuracion');
      filas = r.roles;
      otras = r.otras_sedes ?? [];
    }
  } catch (e) {
    if (mio === turno) error.value = textoSeguro(e, tx('No se pudo cargar esta sección.', "Couldn't load this section."));
  }
  if (mio !== turno) return;
  roles.value = filas;
  otrasSedes.value = otras;
  cargando.value = false;
}
onMounted(cargar);
// El dueño cambió de sucursal en el encabezado: los interruptores son por sede.
const alCambiarSede = () => { void cargar(); };
onMounted(() => window.addEventListener('sahwa:branch-changed', alCambiarSede));
onUnmounted(() => window.removeEventListener('sahwa:branch-changed', alCambiarSede));

async function guardar(llave: string, peticion: () => Promise<unknown>) {
  if (ocupado.value) return;
  ocupado.value = llave;
  error.value = '';
  try { await peticion(); } catch (e) { error.value = textoSeguro(e, tx('No se pudo guardar. Inténtalo de nuevo.', "Couldn't save. Try again.")); } finally { ocupado.value = ''; }
}
const cambiarRol = (f: FilaRol, o: OpcionAsistente) => guardar(f.rol, async () => {
  sedesListas.value = false;
  Object.assign(f, await asistenteApi<Interruptores>('/configuracion', { method: 'PUT', body: { rol: f.rol, [o]: !f[o] } }));
  if (f.rol === estado.value?.rol) await cargarAsistente();
});
const cambiarMia = (o: OpcionAsistente) => guardar('mia', async () => {
  sedesListas.value = false;
  await asistenteApi('/preferencias', { method: 'PUT', body: { [o]: !estado.value!.mias[o] } });
  await cargarAsistente();
});
const copiarASedes = () => guardar('sedes', async () => {
  try { await asistenteApi('/configuracion/todas-las-sedes', { method: 'POST', body: {} }); sedesListas.value = true; } finally { confirmarSedes.value = false; }
});
const vincular = () => guardar('whatsapp', async () => { codigo.value = await asistenteApi('/whatsapp', { method: 'POST', body: {} }); });
const desvincular = () => guardar('whatsapp', async () => { await asistenteApi('/whatsapp', { method: 'DELETE' }); codigo.value = null; await cargarAsistente(); });
const revisarVinculo = () => guardar('whatsapp', async () => {
  await cargarAsistente();
  if (!estado.value?.whatsapp.vinculado) error.value = tx('Aún no llega tu mensaje. Envíalo y vuelve a revisar.', "Your message hasn't arrived yet. Send it and check again.");
});
watch(() => estado.value?.whatsapp.vinculado, (si) => { if (si) codigo.value = null; });

const detalleMio = (o: OpcionAsistente) => ({
  activo: tx('Consulta, te lleva a las pantallas y prepara cambios por ti.', 'It looks things up, takes you to screens and prepares changes for you.'),
  voz: tx('Te escucha y contesta hablando. Tu dispositivo hace la conversión: SAHWA no recibe ni guarda el audio.', 'It listens and answers out loud. Your device does the conversion: SAHWA never receives or stores the audio.'),
  proactivos: tx('Al entrar te dice lo que tienes pendiente.', 'When you open the app, it tells you what is pending.'),
  whatsapp: tx('Pregúntale y recibe avisos desde tu chat.', 'Ask it and get alerts from your chat.'),
}[o]);

/* ── Fito en este dispositivo: la escena de arriba reacciona a lo que se elige ── */
const MODOS: [ModoFito, string, string, string, string][] = [
  ['mini', 'Globo', 'Bubble', 'Contesta ahí mismo, sin tapar la pantalla', 'Answers right there, without covering the screen'],
  ['panel', 'Chat completo', 'Full chat', 'Abre la plática con todo su historial', 'Opens the chat with the whole conversation'],
];
const hablaMuestra = ref(false);
const gesto = ref<GestoFito | null>('saluda');
let calma = 0;
function sentir(g: GestoFito) {
  gesto.value = g;
  window.clearTimeout(calma);
  calma = window.setTimeout(() => { gesto.value = null; }, 2600);
}
onMounted(() => sentir('saluda'));
onUnmounted(() => window.clearTimeout(calma));
function mostrar() { ocultarFito(!fito.oculto); if (!fito.oculto) sentir('feliz'); }
function mover() { aquietarFito(!fito.quieto); sentir(fito.quieto ? 'guino' : 'feliz'); }

/** El navegador ya movió el interruptor: se regresa al valor guardado y solo cambia si el servidor acepta. */
const alMover = (e: Event, valor: boolean, accion: () => unknown) => { (e.target as HTMLInputElement).checked = valor; accion(); };
</script>

<template>
  <div class="asa" :aria-busy="cargando">
    <p v-if="cargando" class="asa-nota">{{ tx('Cargando…', 'Loading…') }}</p>
    <p v-else-if="!estado" class="asa-nota">{{ tx('El asistente no está disponible por ahora.', 'The assistant is not available right now.') }}</p>
    <p v-else-if="estado.plan?.asistente === false" class="asa-nota">{{ estado.rol === 'GYM_ACCOUNT'
      ? tx('Tu plan no incluye a Fito. Viene en los planes Avanzada, Pro y Sistema avanzado.', "Your plan doesn't include Fito. He comes with the Advanced, Pro and Advanced system plans.")
      : tx('El plan de tu gimnasio no incluye a Fito.', "Your gym's plan doesn't include Fito.") }}</p>
    <template v-else>
      <p v-if="estado.plan?.consultas" class="asa-nota">{{ tx(`Hoy te quedan ${estado.plan.quedan} de ${estado.plan.consultas} consultas.`, `You have ${estado.plan.quedan} of ${estado.plan.consultas} questions left today.`) }}</p>
      <section v-if="estado.puede.activo" class="asa-fito" :class="{ 'es-oculto': fito.oculto }" data-grupo="dispositivo">
        <div class="asa-escena" aria-hidden="true">
          <AsistenteMascota :animo="hablaMuestra ? 'habla' : 'reposo'" :gesto="fito.oculto ? null : gesto" :ocio="fito.oculto ? 'duerme' : null" />
        </div>
        <div class="asa-control">
          <label class="asa-encender">
            <span><strong>{{ fito.oculto ? tx('Fito está descansando', 'Fito is resting') : tx('Fito está contigo', 'Fito is with you') }}</strong>
              <small>{{ fito.oculto ? tx('Enciéndelo para verlo en la pantalla de este dispositivo.', 'Turn him on to see him on this device.') : tx('Arrástralo a donde te acomode. Tócalo para hablarle.', 'Drag him wherever you like. Tap to talk.') }}</small></span>
            <span class="aj-interruptor">
              <input type="checkbox" role="switch" :checked="!fito.oculto" :aria-label="tx('Mostrar a Fito', 'Show Fito')" @change="mostrar" />
              <i aria-hidden="true"></i>
            </span>
          </label>
          <template v-if="!fito.oculto">
            <div class="asa-modos" role="group" :aria-label="tx('Al tocarlo', 'When tapped')">
              <button v-for="[modo, es, en, des, den] in MODOS" :key="modo" type="button" :aria-pressed="modoFito() === modo" @click="elegirModoFito(modo); sentir('feliz')">
                <svg viewBox="0 0 72 48" aria-hidden="true"><rect class="pantalla" x="1" y="1" width="70" height="46" rx="7" />
                  <template v-if="modo === 'mini'"><rect class="pieza" x="30" y="13" width="34" height="16" rx="5" /><circle class="cara" cx="58" cy="37" r="5" /></template>
                  <template v-else><rect class="pieza" x="36" y="6" width="29" height="36" rx="5" /><circle class="cara" cx="50.5" cy="15" r="4.5" /><path class="renglon" d="M42 26h17M42 32h11" /></template></svg>
                <span><strong>{{ tx(es, en) }}</strong><small>{{ tx(des, den) }}</small></span>
              </button>
            </div>
            <label class="asa-encender">
              <span><strong>{{ tx('Que se mueva solo', 'Let him move around') }}</strong><small>{{ tx('Pasea, hace pesas y se duerme cuando no lo usas.', 'He strolls, lifts weights and naps when idle.') }}</small></span>
              <span class="aj-interruptor">
                <input type="checkbox" role="switch" :checked="!fito.quieto" :aria-label="tx('Que se mueva solo', 'Let him move around')" @change="mover" />
                <i aria-hidden="true"></i>
              </span>
            </label>
            <button v-if="lugarFito" type="button" class="asa-enlace" @click="regresarFito(); sentir('saluda')">{{ tx('Regresarlo a su esquina', 'Send him back to his corner') }}</button>
          </template>
        </div>
        <AsistenteVoz v-if="estado.puede.voz && !fito.oculto && hablaDisponible()" class="asa-voz" @habla="hablaMuestra = $event" />
      </section>

      <section v-if="estado.gimnasio.activo" class="asa-grupo" data-rol="mia">
        <h3>{{ tx('Para mí', 'For me') }}</h3>
        <template v-for="o in (['activo', ...SUB] as OpcionAsistente[])" :key="o">
          <div v-if="o === 'activo' || (estado.mias.activo && (estado.gimnasio[o] || (o === 'whatsapp' && estado.whatsapp.vinculado)))" class="asa-fila" :class="{ 'asa-whats': o === 'whatsapp' }">
            <div>
              <strong>{{ o === 'activo' ? tx('Usar el asistente', 'Use the assistant') : nombreSub(o) }}</strong>
              <p v-if="o !== 'whatsapp'">{{ detalleMio(o) }}</p>
              <p v-else>
                <template v-if="estado.whatsapp.vinculado">{{ tx(`Vinculado al número que termina en ${estado.whatsapp.terminacion}.`, `Linked to the number ending in ${estado.whatsapp.terminacion}.`) }}</template>
                <template v-else-if="!estado.whatsapp.configurado">{{ tx('Aún no disponible: SAHWA no tiene su número conectado.', "Not available yet: SAHWA's number isn't connected.") }}</template>
                <template v-else-if="codigo">{{ tx(`Envía este código desde tu WhatsApp. Vale ${codigo.vence_minutos} minutos.`, `Send this code from your WhatsApp. Valid for ${codigo.vence_minutos} minutes.`) }}</template>
                <template v-else>{{ detalleMio(o) }}</template>
              </p>
              <FfButton v-if="o === 'whatsapp' && estado.whatsapp.vinculado" variante="secundario" tamano="sm" :cargando="ocupado === 'whatsapp'" @click="desvincular">{{ tx('Desvincular', 'Unlink') }}</FfButton>
              <FfButton v-else-if="o === 'whatsapp' && estado.puede.whatsapp && estado.whatsapp.configurado && !codigo" variante="secundario" tamano="sm" :cargando="ocupado === 'whatsapp'" @click="vincular">{{ tx('Vincular', 'Link') }}</FfButton>
            </div>
            <label v-if="estado.gimnasio[o]" class="aj-interruptor">
              <input type="checkbox" role="switch" :checked="estado.mias[o]" :disabled="!!ocupado" :aria-label="o === 'activo' ? tx('Usar el asistente', 'Use the assistant') : nombreSub(o)" @change="alMover($event, estado!.mias[o], () => cambiarMia(o))" />
              <i aria-hidden="true"></i>
            </label>
            <div v-if="o === 'whatsapp' && codigo && !estado.whatsapp.vinculado" class="asa-codigo">
              <strong>VINCULAR {{ codigo.codigo }}</strong>
              <a :href="codigo.enlace" target="_blank" rel="noopener noreferrer">{{ tx('Abrir WhatsApp', 'Open WhatsApp') }}</a>
              <FfButton variante="secundario" tamano="sm" :cargando="ocupado === 'whatsapp'" @click="revisarVinculo">{{ tx('Ya lo envié', 'I sent it') }}</FfButton>
            </div>
          </div>
        </template>
      </section>
      <p v-else-if="!roles.length" class="asa-nota">{{ tx('Tu gimnasio aún no activa el asistente para ti en esta sucursal.', "Your gym hasn't turned on the assistant for you at this branch yet.") }}</p>

      <section v-if="roles.length" class="asa-grupo">
        <h3>{{ tx('Mi equipo y socios en esta sucursal', 'My team and members at this branch') }}</h3>
        <p class="asa-nota">{{ tx('Enciende a quién le ayuda Fito y marca lo que cada quien puede usar.', 'Turn Fito on for each role and check what they can use.') }}</p>
        <table class="asa-tabla">
          <thead><tr><th scope="col"><span class="asa-lector">{{ tx('Puesto', 'Role') }}</span></th><th scope="col">Fito</th><th v-for="o in SUB" :key="o" scope="col">{{ nombreSub(o) }}</th></tr></thead>
          <tbody>
            <tr v-for="f in roles" :key="f.rol" :data-rol="f.rol" :class="{ apagado: !f.activo }">
              <th scope="row">{{ nombreRol(f.rol) }}</th>
              <td><label class="aj-interruptor">
                <input type="checkbox" role="switch" :checked="f.activo" :disabled="!!ocupado" :aria-label="tx(`Asistente para ${nombreRol(f.rol)}`, `Assistant for ${nombreRol(f.rol)}`)" @change="alMover($event, f.activo, () => cambiarRol(f, 'activo'))" />
                <i aria-hidden="true"></i>
              </label></td>
              <td v-for="o in SUB" :key="o">
                <button type="button" class="asa-marca" :aria-pressed="f.activo && f[o]" :disabled="!!ocupado || !f.activo" :aria-label="`${nombreSub(o)}, ${nombreRol(f.rol)}`" @click="cambiarRol(f, o)">
                  <span><svg v-if="f.activo && f[o]" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 12.5 4 4 8-9" /></svg></span>
                </button>
              </td>
            </tr>
          </tbody>
        </table>
        <div v-if="estado.rol === 'GYM_ACCOUNT' && otrasSedes.length" class="asa-sedes">
          <div>
            <strong>{{ tx('Configurar todas las sedes', 'Set up all branches') }}</strong>
            <p role="status">{{ sedesListas ? tx('Listo. Todas tus sedes quedaron igual que esta.', 'Done. All your branches now match this one.') : tx('Deja a tus otras sedes igual que esta, sin entrar a cada una.', 'Make your other branches match this one, without opening each.') }}</p>
          </div>
          <FfButton variante="secundario" :disabled="!!ocupado || sedesListas" @click="confirmarSedes = true">{{ tx('Aplicar a todas', 'Apply to all') }}</FfButton>
        </div>
      </section>
      <FfDialogo v-if="confirmarSedes" :titulo="tx('¿Aplicar a todas las sedes?', 'Apply to all branches?')" ancho="sm" :ocupado="ocupado === 'sedes'" @cerrar="confirmarSedes = false">
        <p class="asa-aviso-sedes">{{ tx('Quién puede usar a Fito, su voz y sus avisos quedarán igual que aquí. Lo que tenías distinto en estas sedes se reemplaza:', 'Who can use Fito, plus voice and alerts, will match this branch. Anything different at these branches is replaced:') }}</p>
        <ul class="asa-lista-sedes"><li v-for="s in otrasSedes" :key="s">{{ s }}</li></ul>
        <template #pie>
          <FfButton variante="secundario" :disabled="ocupado === 'sedes'" @click="confirmarSedes = false">{{ tx('Cancelar', 'Cancel') }}</FfButton>
          <FfButton :cargando="ocupado === 'sedes'" @click="copiarASedes">{{ tx('Aplicar a todas', 'Apply to all') }}</FfButton>
        </template>
      </FfDialogo>
    </template>
    <p v-if="error" class="asa-error" role="alert">{{ error }}</p>
  </div>
</template>

<style scoped src="../ajustes/ajustes.css"></style>
<style scoped>
.asa { display: grid; gap: 30px; }
.asa h3:not(#ff) { margin: 0; color: var(--ui-title); font: 600 1rem/1.35 var(--ff-font-body); letter-spacing: 0; text-transform: none; }
.asa strong { color: var(--ui-title); font-weight: 600; }
.asa button:focus-visible, .asa-codigo a:focus-visible { outline: 2px solid var(--ui-accent); outline-offset: 2px; }
.asa-nota { max-width: 62ch; margin: 3px 0 0; color: var(--ui-label); font-size: .88rem; line-height: 1.5; }

/* Fito */
.asa-fito { display: grid; grid-template-columns: 210px minmax(0, 1fr); align-items: center; gap: 24px 28px; }
.asa-escena { display: grid; place-items: end center; align-self: stretch; min-height: 236px; padding: 18px 0 16px; border-radius: var(--ui-radius-lg); background: radial-gradient(90% 62% at 50% 100%, color-mix(in srgb, var(--ui-primary) 44%, transparent), transparent), color-mix(in srgb, var(--ui-text) 5%, transparent); transition: opacity .3s ease; }
.asa-escena > .fito { width: 158px; }
.es-oculto .asa-escena { opacity: .62; }
.asa-control { display: grid; gap: 18px; min-width: 0; }
.asa-encender { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 16px; cursor: pointer; }
.asa-encender .aj-interruptor > i { display: block; }
.asa-encender strong { display: block; font-size: .98rem; line-height: 1.35; }
.asa-encender:first-child strong { font-size: 1.12rem; }
.asa-encender small { display: block; margin-top: 2px; color: var(--ui-label); font-size: .87rem; line-height: 1.45; }
.asa-modos { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.asa-modos button { display: flex; align-items: center; gap: 14px; min-width: 0; padding: 12px 14px; border: 0; border-radius: var(--ui-radius); background: color-mix(in srgb, var(--ui-text) 6%, transparent); font-family: var(--ff-font-body); text-align: left; cursor: pointer; transition: background-color .16s ease; }
.asa-modos button:hover { background: color-mix(in srgb, var(--ui-text) 11%, transparent); }
.asa-modos button[aria-pressed='true'] { background: color-mix(in srgb, var(--ui-primary) 26%, var(--ui-surface)); }
.asa-modos svg { flex: none; width: 66px; fill: none; }
.asa-modos .pantalla { fill: color-mix(in srgb, var(--ui-text) 8%, transparent); stroke: color-mix(in srgb, var(--ui-text) 30%, transparent); stroke-width: 1.5; }
.asa-modos .pieza { fill: color-mix(in srgb, var(--ui-text) 34%, transparent); }
.asa-modos .cara { fill: var(--ui-label); }
.asa-modos .renglon { stroke: var(--ui-surface); stroke-width: 2.5; stroke-linecap: round; }
.asa-modos [aria-pressed='true'] .cara { fill: var(--ui-primary); }
.asa-modos [aria-pressed='true'] .pieza { fill: color-mix(in srgb, var(--ui-title) 82%, transparent); }
.asa-modos strong { display: block; font-size: .92rem; line-height: 1.3; }
.asa-modos small { display: block; margin-top: 2px; color: var(--ui-label); font-size: .8rem; line-height: 1.35; }
.asa-enlace { justify-self: start; min-height: 40px; margin: -8px 0; padding: 0; border: 0; background: transparent; color: var(--ui-accent); font: 600 .88rem/1.3 var(--ff-font-body); cursor: pointer; }
.asa-voz { grid-column: 1 / -1; }

/* Para mí */
.asa-fila { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 10px 24px; padding: 15px 0; border-bottom: 1px solid color-mix(in srgb, var(--ui-text) 9%, transparent); }
.asa-fila:last-child { padding-bottom: 0; border-bottom: 0; }
.asa-fila strong { font-size: .95rem; }
.asa-fila p { max-width: 62ch; margin: 2px 0 0; color: var(--ui-label); font-size: .87rem; line-height: 1.45; }
.asa-fila > div > .ff-ui-btn { margin-top: 10px; }
.asa .aj-interruptor { position: relative; display: block; }
.asa .aj-interruptor > i { display: block; }
.asa-codigo { grid-column: 1 / -1; display: flex; flex-wrap: wrap; align-items: center; gap: 10px 20px; padding: 12px 16px; border-radius: var(--ui-radius); background: var(--ui-surface-2); }
.asa-codigo strong { font-size: 1.05rem; letter-spacing: .06em; user-select: all; }
.asa-codigo a { color: var(--ui-accent); font-weight: 600; text-underline-offset: 3px; }

/* Equipo */
.asa-tabla { width: 100%; margin-top: 18px; border-collapse: collapse; }
.asa-tabla th, .asa-tabla td { padding: 0; border: 0; background: transparent; text-align: center; vertical-align: middle; }
.asa-tabla thead th { width: 92px; padding-bottom: 8px; color: var(--ui-label); font: 500 .82rem/1.2 var(--ff-font-body); letter-spacing: 0; text-transform: none; }
.asa-tabla thead th:first-child { width: auto; }
.asa-tabla tbody tr { height: 54px; border-top: 1px solid color-mix(in srgb, var(--ui-text) 9%, transparent); }
.asa-tabla tbody th { color: var(--ui-title); font: 600 .95rem/1.3 var(--ff-font-body); text-align: left; }
.asa-tabla td .aj-interruptor { display: inline-block; vertical-align: middle; cursor: pointer; }
.asa-marca { display: inline-grid; place-items: center; width: 44px; height: 44px; padding: 0; border: 0; border-radius: 12px; background: transparent; cursor: pointer; }
.asa-marca span { display: grid; place-items: center; width: 26px; height: 26px; border-radius: 9px; background: color-mix(in srgb, var(--ui-text) 13%, transparent); transition: background-color .16s ease; }
.asa-marca:hover:not(:disabled) span { background: color-mix(in srgb, var(--ui-text) 24%, transparent); }
.asa-marca[aria-pressed='true'] span, .asa-marca[aria-pressed='true']:hover:not(:disabled) span { background: var(--ui-primary); }
.asa-marca svg { width: 18px; height: 18px; fill: none; stroke: var(--ui-on-primary); stroke-width: 3; stroke-linecap: round; stroke-linejoin: round; }
.apagado .asa-marca { opacity: .4; cursor: not-allowed; }
.asa-sedes { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 14px 24px; margin-top: 18px; padding: 16px 18px; border-radius: var(--ui-radius); background: color-mix(in srgb, var(--ui-text) 6%, transparent); }
.asa-sedes > div { flex: 1 1 260px; }
.asa-sedes p { margin: 2px 0 0; color: var(--ui-label); font-size: .87rem; line-height: 1.45; }
.asa-aviso-sedes { margin: 0; line-height: 1.55; }
.asa-lista-sedes { max-height: 220px; margin: 14px 0 0; padding: 0; overflow-y: auto; list-style: none; color: var(--ui-title); font-weight: 600; line-height: 1.8; }
.asa-lector { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
.asa-error { margin: 0; color: var(--ui-danger); font-size: .9rem; font-weight: 600; }

@media (max-width: 900px) { .asa-modos { grid-template-columns: minmax(0, 1fr); } }
@media (max-width: 640px) {
  .asa-fito { grid-template-columns: minmax(0, 1fr); gap: 20px; }
  .asa-escena { min-height: 0; padding: 16px 0 12px; }
  .asa-escena > .fito { width: 128px; }
  .asa-tabla thead th { width: 53px; font-size: .7rem; }
  .asa-tabla thead th:nth-child(2) { width: 58px; }
  .asa-tabla thead th:last-child { width: 62px; white-space: nowrap; }
  .asa-tabla tbody th { font-size: .88rem; }
}
</style>
