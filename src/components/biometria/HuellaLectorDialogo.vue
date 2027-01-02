<script setup lang="ts">
/**
 * Registra la huella del socio con el lector USB de recepción.
 *
 * El navegador no ve el lector: lo maneja "SAHWA Lector" (utils/lectorHuella.ts), que toma el dedo tres veces y
 * guarda la huella en esa computadora. Al servidor solo va el identificador del socio (se guarda su HMAC).
 * Los torniquetes con memoria propia se siguen vinculando escribiendo el número que asignan.
 */
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue';
import FfDialogo from '@/components/ui/FfDialogo.vue';
import FfButton from '@/components/ui/FfButton.vue';
import FfAlert from '@/components/ui/FfAlert.vue';
import EstadoVista from '@/components/ui/EstadoVista.vue';
import { apiFetch } from '@/utils/apiCliente';
import { invalidarCompartido, obtenerCompartido } from '@/utils/peticionCompartida';
import { getGymToken } from '@/utils/gymSession';
import { textoSeguro } from '@/utils/erroresApi';
import { PATRON_ID_HUELLA } from '@/utils/lectorBiometrico';
import { DESCARGA_LECTOR, equipoConLector, estadoLector, lectorActivado, pedirLector, type EstadoLector, type SituacionLector } from '@/utils/lectorHuella';
import { tx } from '@/composables/useUiLang';

const props = withDefaults(defineProps<{ idInscripto: number; nombre?: string }>(), { nombre: '' });
const emit = defineEmits<{ cerrar: []; cambio: [registrado: boolean] }>();

type Estado = { huella: { disponible: boolean; registrado: boolean; pista: string | null }; identificador_lector?: string };
const estado = ref<Estado | null>(null);
const cargando = ref(true);
const error = ref('');
const exito = ref('');
const fase = ref<'resumen' | 'consentimiento' | 'registrar' | 'numero'>('resumen');
const consiento = ref(false);
const identificador = ref('');
const ocupado = ref(false);
const confirmarBorrado = ref(false);
const campo = ref<HTMLInputElement | null>(null);
/* Lector USB: situación en este equipo y avance del registro. */
const windows = equipoConLector();
const situacion = ref<SituacionLector | 'buscando'>('buscando');
const registro = ref<EstadoLector['registro']>(null);
/** La huella está en el servidor, pero ¿también en esta computadora? (null = no se sabe) */
const enEsteEquipo = ref<boolean | null>(null);
let turno = 0;
const idLector = computed(() => estado.value?.identificador_lector || '');

const base = computed(() => `/api/gym/clientes/${props.idInscripto}`);
const valido = computed(() => PATRON_ID_HUELLA.test(identificador.value.trim()));

const cargar = async () => {
  cargando.value = true;
  error.value = '';
  try {
    const ruta = `${base.value}/biometria`;
    estado.value = await obtenerCompartido(`GET ${ruta}`, () => apiFetch<Estado>(ruta, { token: getGymToken(), cache: 'no-store' }));
  } catch (e) {
    error.value = textoSeguro(e, tx('No se pudo consultar la huella.', 'Could not check the fingerprint.'));
  } finally {
    cargando.value = false;
  }
  if (windows && lectorActivado() && estado.value?.huella.registrado && idLector.value) {
    enEsteEquipo.value = await pedirLector<{ tiene: boolean }>('/tiene', { id: idLector.value }).then((r) => r.tiene).catch(() => null);
  }
};

const vincular = async (id: string): Promise<boolean> => {
  if (ocupado.value || !PATRON_ID_HUELLA.test(id)) return false;
  ocupado.value = true;
  error.value = '';
  try {
    await apiFetch(`${base.value}/huella`, { method: 'POST', token: getGymToken(), body: { identificador: id, consentimiento: true } });
    invalidarCompartido(`GET ${base.value}/`);
    exito.value = tx('Huella registrada. Ya puede entrar con el lector.', 'Fingerprint saved. The reader can now check them in.');
    identificador.value = '';
    fase.value = 'resumen';
    emit('cambio', true);
    await cargar();
    return true;
  } catch (e) {
    error.value = textoSeguro(e, tx('No se pudo registrar la huella.', 'Could not save the fingerprint.'));
    return false;
  } finally {
    ocupado.value = false;
  }
};

const escribirNumero = async () => {
  void dejarRegistro();
  fase.value = 'numero';
  error.value = '';
  await nextTick();
  campo.value?.focus();
};

const esperar = (ms: number) => new Promise((r) => window.setTimeout(r, ms));
const dejarRegistro = async () => {
  turno++;
  registro.value = null;
  if (fase.value === 'registrar' && windows && lectorActivado()) await pedirLector('/cancelar', {}).catch(() => {});
};
const volver = () => { void dejarRegistro(); fase.value = 'resumen'; };

/** Espera a que el programa y el lector estén listos, pide el dedo tres veces y vincula al socio. */
const registrar = async () => {
  const limpio = dejarRegistro();
  const mio = turno;
  fase.value = 'registrar';
  error.value = '';
  exito.value = '';
  if (!windows) return;
  situacion.value = 'buscando';
  await limpio; // sin esto podría leerse todavía el resultado del intento anterior
  while (mio === turno) {
    const e = await estadoLector();
    if (mio !== turno) return;
    situacion.value = !e ? 'sin-programa' : !e.sdk ? 'sin-driver' : !e.lector ? 'sin-lector' : 'listo';
    if (!e?.lector) { registro.value = null; await esperar(1500); continue; }
    if (e.registro?.id !== idLector.value) {
      registro.value = (await pedirLector('/registrar', { id: idLector.value }).catch(() => null))?.registro ?? null;
      await esperar(300);
      continue;
    }
    registro.value = e.registro;
    if (e.registro.fase === 'listo') {
      await esperar(700); // deja ver el tercer paso completo
      if (mio !== turno) return;
      const bien = await vincular(idLector.value);
      // Si el servidor no la aceptó, no debe quedar en el equipo una huella que nadie reconoce.
      if (!bien) await pedirLector('/borrar', { id: idLector.value }).catch(() => {});
      turno++;
      registro.value = null;
      void pedirLector('/cancelar', {}).catch(() => {});
      if (!bien) fase.value = 'resumen';
      return;
    }
    if (e.registro.fase !== 'esperando') return;
    await esperar(350);
  }
};
const guia = computed(() => {
  const r = registro.value;
  if (!r) return tx('Preparando el lector…', 'Getting the reader ready…');
  if (r.fase === 'duplicada') return tx('Ese dedo ya está registrado con otro socio.', 'That finger is already saved for another member.');
  if (r.fase === 'vencido') return tx('Pasó mucho tiempo sin leer el dedo.', 'It took too long to read the finger.');
  if (r.fase === 'fallo') return tx('No se pudo unir la lectura. Limpia el lector e inténtalo de nuevo.', 'Could not combine the readings. Clean the reader and try again.');
  if (r.fase === 'listo') return tx('¡Listo! Guardando…', 'Done! Saving…');
  if (r.aviso === 'distinto') return tx('Ese es otro dedo. Usa el mismo.', 'That is another finger. Use the same one.');
  return r.tomas ? tx('Bien. Levanta el dedo y vuelve a ponerlo.', 'Good. Lift the finger and place it again.') : tx('Pon el dedo en el lector.', 'Place the finger on the reader.');
});
const fallida = computed(() => !!registro.value && ['duplicada', 'vencido', 'fallo'].includes(registro.value.fase));

const eliminar = async () => {
  if (ocupado.value) return;
  ocupado.value = true;
  try {
    await apiFetch(`${base.value}/huella`, { method: 'DELETE', token: getGymToken() });
    if (windows && lectorActivado() && idLector.value) await pedirLector('/borrar', { id: idLector.value }).catch(() => {});
    invalidarCompartido(`GET ${base.value}/`);
    exito.value = tx('Huella eliminada.', 'Fingerprint deleted.');
    confirmarBorrado.value = false;
    emit('cambio', false);
    await cargar();
  } catch (e) {
    error.value = textoSeguro(e, tx('No se pudo eliminar.', 'Could not remove it.'));
  } finally {
    ocupado.value = false;
  }
};

onMounted(cargar);
onUnmounted(dejarRegistro);
</script>

<template>
  <FfDialogo :titulo="tx('Huella con lector', 'Fingerprint reader')" :subtitulo="nombre" ancho="sm" :ocupado="ocupado" @cerrar="emit('cerrar')">
    <EstadoVista v-if="cargando" estado="cargando" compacto />
    <EstadoVista v-else-if="!estado" estado="error" :detalle="error" compacto @reintentar="cargar" />

    <div v-else class="huella">
      <FfAlert v-if="exito" tono="exito" compacto>{{ exito }}</FfAlert>
      <FfAlert v-if="error" tono="peligro" compacto>{{ error }}</FfAlert>
      <FfAlert v-if="!estado.huella.disponible" tono="advertencia" compacto :titulo="tx('No disponible', 'Unavailable')">
        {{ tx('El servidor aún no tiene habilitada la huella con lector.', 'The fingerprint reader is not enabled on the server yet.') }}
      </FfAlert>

      <template v-if="fase === 'resumen'">
        <div class="huella__estado">
          <span class="huella__icono" :class="{ ok: estado.huella.registrado }" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 11v3a8 8 0 0 1-1.5 4.7M8.5 21a12 12 0 0 0 .5-3.5V11a3 3 0 0 1 6 0v1M17.6 19a16 16 0 0 0 .4-3.5V11a6 6 0 0 0-9-5.2M4.5 8.6A8 8 0 0 0 4 11v4.5M20 15v-4a8 8 0 0 0-1.1-4" /></svg></span>
          <strong>{{ estado.huella.registrado ? tx('Huella registrada', 'Fingerprint saved') : tx('Entrar con el dedo', 'Check in with a finger') }}</strong>
          <p v-if="enEsteEquipo === false">{{ tx('Está registrada en otra computadora. Para que entre también aquí, regístrala en este lector.', 'It is saved on another computer. To check in here too, save it on this reader.') }}</p>
          <p v-else-if="estado.huella.registrado">{{ tx('Ya puede entrar poniendo su dedo en el lector.', 'They can check in by placing their finger on the reader.') }}</p>
          <p v-else>{{ tx('Se registra con el lector USB de la computadora de recepción.', 'Saved with the USB reader on the front desk computer.') }}</p>
        </div>
        <div v-if="confirmarBorrado" class="huella__confirmar">
          <p>{{ tx('Ya no podrá entrar con su dedo; su QR sigue funcionando. ¿Continuar?', 'They will no longer check in by finger; the QR keeps working. Continue?') }}</p>
          <div class="huella__acciones">
            <FfButton variante="secundario" :disabled="ocupado" @click="confirmarBorrado = false">{{ tx('Cancelar', 'Cancel') }}</FfButton>
            <FfButton variante="peligro" :cargando="ocupado" @click="eliminar">{{ tx('Eliminar huella', 'Delete fingerprint') }}</FfButton>
          </div>
        </div>
        <div v-else class="huella__acciones">
          <FfButton v-if="estado.huella.registrado" variante="fantasma" @click="confirmarBorrado = true">{{ tx('Eliminar huella', 'Delete fingerprint') }}</FfButton>
          <FfButton v-if="estado.huella.disponible" @click="fase = 'consentimiento'; consiento = false; exito = ''">
            {{ estado.huella.registrado ? tx('Volver a registrar', 'Save again') : tx('Registrar huella', 'Save fingerprint') }}
          </FfButton>
        </div>
      </template>

      <template v-else-if="fase === 'consentimiento'">
        <p class="huella__texto">{{ tx('La huella se queda cifrada en esta computadora; no se envía a internet. Es voluntario y se puede borrar cuando el socio lo pida.', 'The fingerprint stays encrypted on this computer; it is not sent online. It is optional and can be deleted at the member’s request.') }}</p>
        <label class="huella__check">
          <input v-model="consiento" type="checkbox" />
          <span>{{ tx('El socio está presente y acepta registrar su huella.', 'The member is present and consents to saving their fingerprint.') }}</span>
        </label>
        <div class="huella__acciones">
          <FfButton variante="secundario" @click="fase = 'resumen'">{{ tx('Cancelar', 'Cancel') }}</FfButton>
          <FfButton :disabled="!consiento" motivo="Marca la casilla de consentimiento" @click="registrar">{{ tx('Continuar', 'Continue') }}</FfButton>
        </div>
      </template>

      <!-- Registro con el lector USB -->
      <template v-else-if="fase === 'registrar'">
        <div v-if="!windows" class="huella__estado">
          <strong>{{ tx('Hazlo en la computadora de recepción', 'Do it on the front desk computer') }}</strong>
          <p>{{ tx('El lector de huella se conecta por USB a una computadora con Windows.', 'The fingerprint reader connects by USB to a Windows computer.') }}</p>
        </div>
        <div v-else-if="!idLector" class="huella__estado">
          <strong>{{ tx('Falta actualizar el servidor', 'The server needs an update') }}</strong>
          <p>{{ tx('En cuanto se publique la versión nueva podrás registrar huellas.', 'You can save fingerprints once the new version is live.') }}</p>
        </div>
        <div v-else-if="situacion === 'listo'" class="huella__estado" aria-live="polite">
          <span class="huella__icono huella__icono--lee" :class="{ ok: registro?.fase === 'listo', mal: fallida }" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 11v3a8 8 0 0 1-1.5 4.7M8.5 21a12 12 0 0 0 .5-3.5V11a3 3 0 0 1 6 0v1M17.6 19a16 16 0 0 0 .4-3.5V11a6 6 0 0 0-9-5.2M4.5 8.6A8 8 0 0 0 4 11v4.5M20 15v-4a8 8 0 0 0-1.1-4" /></svg></span>
          <strong>{{ guia }}</strong>
          <span class="huella__pasos" role="progressbar" aria-valuemin="0" :aria-valuemax="registro?.total ?? 3" :aria-valuenow="registro?.tomas ?? 0" :aria-label="tx('Lecturas', 'Readings')">
            <i v-for="n in registro?.total ?? 3" :key="n" :class="{ hecho: n <= (registro?.tomas ?? 0) }"></i>
          </span>
        </div>
        <div v-else class="huella__estado" aria-live="polite">
          <span class="huella__icono" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 11v3a8 8 0 0 1-1.5 4.7M8.5 21a12 12 0 0 0 .5-3.5V11a3 3 0 0 1 6 0v1M17.6 19a16 16 0 0 0 .4-3.5V11a6 6 0 0 0-9-5.2M4.5 8.6A8 8 0 0 0 4 11v4.5M20 15v-4a8 8 0 0 0-1.1-4" /></svg></span>
          <template v-if="situacion === 'buscando'">
            <strong>{{ tx('Buscando el lector…', 'Looking for the reader…') }}</strong>
            <p>{{ tx('Si el navegador pide permiso para conectarse a este equipo, toca Permitir.', 'If the browser asks to connect to this device, allow it.') }}</p>
          </template>
          <template v-else-if="situacion === 'sin-programa'">
            <strong>{{ tx('Abre SAHWA Lector en esta computadora', 'Open SAHWA Lector on this computer') }}</strong>
            <p>{{ tx('Es un programa pequeño que conecta el lector con esta página. Descárgalo una sola vez, ábrelo y vuelve aquí: seguirá solo. Si ya está abierto, toca Permitir cuando el navegador lo pida.', 'A small program that connects the reader to this page. Download it once, open it and come back: it continues by itself. If it is already open, allow access when the browser asks.') }}</p>
            <a class="huella__descarga" :href="DESCARGA_LECTOR" download>{{ tx('Descargar SAHWA Lector', 'Download SAHWA Lector') }}</a>
          </template>
          <template v-else-if="situacion === 'sin-driver'">
            <strong>{{ tx('Instala el programa del lector', 'Install the reader software') }}</strong>
            <p>{{ tx('Instala el controlador ZKFinger de ZKTeco que viene con el lector y vuelve a abrir SAHWA Lector.', 'Install the ZKTeco ZKFinger driver that comes with the reader and reopen SAHWA Lector.') }}</p>
          </template>
          <template v-else>
            <strong>{{ tx('Conecta el lector al USB', 'Plug in the USB reader') }}</strong>
            <p>{{ tx('Funciona con ZKTeco ZK9500, ZK8500R, ZK6500 y SLK20R. Seguirá solo al detectarlo.', 'Works with ZKTeco ZK9500, ZK8500R, ZK6500 and SLK20R. It continues once detected.') }}</p>
          </template>
        </div>
        <div class="huella__acciones">
          <FfButton variante="secundario" :disabled="ocupado" @click="volver">{{ tx('Cancelar', 'Cancel') }}</FfButton>
          <FfButton v-if="fallida" @click="registrar">{{ tx('Intentar de nuevo', 'Try again') }}</FfButton>
        </div>
        <button v-if="situacion !== 'listo' || !windows" type="button" class="huella__otro" @click="escribirNumero">{{ tx('Mi lector o torniquete me da un número', 'My reader or turnstile gives me a number') }}</button>
      </template>

      <!-- Equipos con memoria propia: se escribe el número que asignan -->
      <template v-else>
        <form class="huella__manual" @submit.prevent="vincular(identificador.trim())">
          <label for="huella-id">{{ tx('Número que el equipo asignó al socio', 'Number the device assigned to the member') }}</label>
          <input id="huella-id" ref="campo" v-model="identificador" class="ff-input" inputmode="text" autocomplete="off" maxlength="128" :placeholder="tx('Ej. 0042', 'e.g. 0042')" />
          <div class="huella__acciones">
            <FfButton variante="secundario" @click="volver">{{ tx('Cancelar', 'Cancel') }}</FfButton>
            <FfButton type="submit" :disabled="!valido" :cargando="ocupado">{{ tx('Vincular', 'Link') }}</FfButton>
          </div>
        </form>
      </template>
    </div>
  </FfDialogo>
</template>

<style scoped>
.huella { display: flex; flex-direction: column; gap: 18px; }
.huella__estado { display: grid; justify-items: center; gap: 6px; padding: 10px 8px 2px; text-align: center; }
.huella__icono { display: grid; place-items: center; width: 92px; height: 92px; margin-bottom: 10px; border-radius: 50%; background: color-mix(in srgb, var(--ui-accent) 14%, transparent); color: var(--ui-accent); }
.huella__icono svg { width: 50px; height: 50px; fill: none; stroke: currentColor; stroke-width: 1.5; stroke-linecap: round; }
.huella__icono.ok { background: color-mix(in srgb, var(--ui-success) 14%, transparent); color: var(--ui-success); }
.huella__icono.mal { background: color-mix(in srgb, var(--ui-danger) 14%, transparent); color: var(--ui-danger); }
.huella__icono--lee:not(.ok, .mal) { animation: huella-pulso 1.6s ease-out infinite; }
@keyframes huella-pulso { from { box-shadow: 0 0 0 0 color-mix(in srgb, var(--ui-accent) 40%, transparent); } to { box-shadow: 0 0 0 20px transparent; } }
.huella__estado strong { color: var(--ui-title); font-size: 1.1rem; line-height: 1.3; }
.huella__estado p { max-width: 38ch; margin: 0; color: var(--ui-muted); font-size: var(--ui-fs-body); line-height: 1.5; }
.huella__pasos { display: flex; gap: 8px; margin-top: 10px; }
.huella__pasos i { width: 44px; height: 8px; border-radius: 99px; background: var(--ui-border-strong); transition: background-color 0.3s; }
.huella__pasos i.hecho { background: var(--ui-success); }
.huella__descarga { margin-top: 10px; color: var(--ui-accent); font-weight: 700; text-decoration: underline; text-underline-offset: 3px; }
.huella__otro { align-self: center; padding: 4px; border: 0; background: none; color: var(--ui-muted); font: inherit; font-size: var(--ui-fs-small); text-decoration: underline; text-underline-offset: 3px; cursor: pointer; }
.huella__acciones { display: flex; flex-wrap: wrap; gap: 10px; }
.huella__acciones > * { flex: 1 1 140px; }
.huella__confirmar p { margin: 0 0 12px; color: var(--ui-text); font-size: var(--ui-fs-body); line-height: 1.5; text-align: center; }
.huella__texto { margin: 0; color: var(--ui-text); font-size: var(--ui-fs-body); line-height: 1.55; }
.huella__check { display: flex; align-items: flex-start; gap: 12px; padding: 14px; border-radius: var(--ui-radius); background: var(--ui-surface-2); color: var(--ui-title); font-size: var(--ui-fs-body); line-height: 1.45; cursor: pointer; }
.huella__check input { width: 20px; height: 20px; flex: none; margin-top: 1px; accent-color: var(--ui-primary); }
.huella__manual { display: grid; gap: 10px; }
.huella__manual label { color: var(--ui-text); font-size: var(--ui-fs-body); }
@media (prefers-reduced-motion: reduce) { .huella__icono--lee:not(.ok, .mal) { animation: none; } }
</style>
