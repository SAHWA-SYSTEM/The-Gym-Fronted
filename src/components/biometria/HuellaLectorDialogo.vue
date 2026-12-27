<script setup lang="ts">
/**
 * Vincula la huella del socio con el lector biométrico de recepción/torniquete.
 *
 * El socio registra su huella en el lector (según el equipo); al ponerla, el lector entrega su identificador
 * por el evento sahwa:lector { huella } o escribiéndolo como teclado. Aquí solo se envía ese identificador
 * (el servidor guarda su HMAC). Sin lector conectado, el alta no se bloquea: queda "Pendiente de huella".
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
import { escucharLector, PATRON_ID_HUELLA } from '@/utils/lectorBiometrico';
import { tx } from '@/composables/useUiLang';

const props = withDefaults(defineProps<{ idInscripto: number; nombre?: string }>(), { nombre: '' });
const emit = defineEmits<{ cerrar: []; cambio: [registrado: boolean] }>();

type Estado = { huella: { disponible: boolean; registrado: boolean; pista: string | null } };
const estado = ref<Estado | null>(null);
const cargando = ref(true);
const error = ref('');
const exito = ref('');
const fase = ref<'resumen' | 'consentimiento' | 'esperando'>('resumen');
const consiento = ref(false);
const identificador = ref('');
const ocupado = ref(false);
const confirmarBorrado = ref(false);
const campo = ref<HTMLInputElement | null>(null);
let dejarDeEscuchar: (() => void) | null = null;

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
};

const vincular = async (id: string) => {
  if (ocupado.value || !PATRON_ID_HUELLA.test(id)) return;
  ocupado.value = true;
  error.value = '';
  try {
    await apiFetch(`${base.value}/huella`, { method: 'POST', token: getGymToken(), body: { identificador: id, consentimiento: true } });
    invalidarCompartido(`GET ${base.value}/`);
    exito.value = tx('Huella vinculada. Ya puede entrar con el lector.', 'Fingerprint linked. The reader can now check them in.');
    identificador.value = '';
    fase.value = 'resumen';
    emit('cambio', true);
    await cargar();
  } catch (e) {
    error.value = textoSeguro(e, tx('No se pudo vincular la huella.', 'Could not link the fingerprint.'));
  } finally {
    ocupado.value = false;
  }
};

const esperarLector = async () => {
  fase.value = 'esperando';
  error.value = '';
  exito.value = '';
  await nextTick();
  campo.value?.focus();
};

const eliminar = async () => {
  if (ocupado.value) return;
  ocupado.value = true;
  try {
    await apiFetch(`${base.value}/huella`, { method: 'DELETE', token: getGymToken() });
    invalidarCompartido(`GET ${base.value}/`);
    exito.value = tx('Vínculo de huella eliminado.', 'Fingerprint link removed.');
    confirmarBorrado.value = false;
    emit('cambio', false);
    await cargar();
  } catch (e) {
    error.value = textoSeguro(e, tx('No se pudo eliminar.', 'Could not remove it.'));
  } finally {
    ocupado.value = false;
  }
};

onMounted(() => {
  void cargar();
  dejarDeEscuchar = escucharLector((l) => {
    if (fase.value === 'esperando' && l.huella) void vincular(l.huella);
  });
});
onUnmounted(() => dejarDeEscuchar?.());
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
        <div class="huella__estado" :class="{ 'huella__estado--activo': estado.huella.registrado }">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 11v3a8 8 0 0 1-1.5 4.7M8.5 21a12 12 0 0 0 .5-3.5V11a3 3 0 0 1 6 0v1M17.6 19a16 16 0 0 0 .4-3.5V11a6 6 0 0 0-9-5.2M4.5 8.6A8 8 0 0 0 4 11v4.5M20 15v-4a8 8 0 0 0-1.1-4" /></svg>
          <div>
            <strong>{{ estado.huella.registrado ? tx('Huella vinculada', 'Fingerprint linked') : tx('Pendiente de huella', 'Fingerprint pending') }}</strong>
            <span v-if="estado.huella.registrado">{{ tx('Identificador del lector', 'Reader ID') }} {{ estado.huella.pista }}</span>
            <span v-else>{{ tx('Mientras tanto entra con su QR, rostro o registro manual.', 'Meanwhile they check in with QR, face or manually.') }}</span>
          </div>
        </div>
        <div v-if="confirmarBorrado" class="huella__confirmar">
          <p>{{ tx('Se quitará el vínculo con el lector. Bórrala también en la memoria del equipo. ¿Continuar?', 'The reader link will be removed. Also delete it from the device memory. Continue?') }}</p>
          <div class="huella__acciones">
            <FfButton variante="secundario" tamano="sm" :disabled="ocupado" @click="confirmarBorrado = false">{{ tx('Cancelar', 'Cancel') }}</FfButton>
            <FfButton variante="peligro" tamano="sm" :cargando="ocupado" @click="eliminar">{{ tx('Quitar vínculo', 'Remove link') }}</FfButton>
          </div>
        </div>
        <div v-else class="huella__acciones">
          <FfButton v-if="estado.huella.registrado" variante="fantasma" tamano="sm" @click="confirmarBorrado = true">{{ tx('Quitar vínculo', 'Remove link') }}</FfButton>
          <FfButton v-if="estado.huella.disponible" tamano="sm" @click="fase = 'consentimiento'; consiento = false">
            {{ estado.huella.registrado ? tx('Volver a vincular', 'Link again') : tx('Vincular huella', 'Link fingerprint') }}
          </FfButton>
        </div>
      </template>

      <template v-else-if="fase === 'consentimiento'">
        <div class="huella__aviso">
          <strong>{{ tx('Antes de vincular', 'Before linking') }}</strong>
          <ul>
            <li>{{ tx('La huella se queda en el lector; SAHWA solo guarda, cifrado, el identificador que el lector le asigna.', 'The fingerprint stays in the reader; SAHWA only stores, hashed, the ID the reader assigns.') }}</li>
            <li>{{ tx('Es voluntario y se puede quitar cuando el socio lo pida. El QR sigue funcionando.', 'It is optional and can be removed at the member’s request. The QR keeps working.') }}</li>
          </ul>
        </div>
        <label class="huella__check">
          <input v-model="consiento" type="checkbox" />
          <span>{{ tx('El socio está presente y acepta vincular su huella.', 'The member is present and consents to linking their fingerprint.') }}</span>
        </label>
        <div class="huella__acciones">
          <FfButton variante="secundario" tamano="sm" @click="fase = 'resumen'">{{ tx('Cancelar', 'Cancel') }}</FfButton>
          <FfButton tamano="sm" :disabled="!consiento" motivo="Marca la casilla de consentimiento" @click="esperarLector">{{ tx('Continuar', 'Continue') }}</FfButton>
        </div>
      </template>

      <template v-else>
        <div class="huella__espera" aria-live="polite">
          <span class="huella__pulso" aria-hidden="true"></span>
          <strong>{{ tx('Pide al socio que ponga su dedo en el lector', 'Ask the member to place their finger on the reader') }}</strong>
          <span>{{ tx('Se vincula en cuanto el lector la reconozca.', 'It links as soon as the reader recognizes it.') }}</span>
        </div>
        <form class="huella__manual" @submit.prevent="vincular(identificador.trim())">
          <label for="huella-id">{{ tx('O escribe el número que el lector asignó al socio', 'Or type the number the reader assigned to the member') }}</label>
          <div>
            <input id="huella-id" ref="campo" v-model="identificador" class="ff-input" inputmode="text" autocomplete="off" maxlength="128" :placeholder="tx('Ej. 0042', 'e.g. 0042')" />
            <FfButton type="submit" tamano="sm" :disabled="!valido" :cargando="ocupado">{{ tx('Vincular', 'Link') }}</FfButton>
          </div>
        </form>
        <div class="huella__acciones">
          <FfButton variante="secundario" tamano="sm" @click="fase = 'resumen'">{{ tx('Hacerlo después', 'Do it later') }}</FfButton>
        </div>
      </template>
    </div>
  </FfDialogo>
</template>

<style scoped>
.huella { display: flex; flex-direction: column; gap: 14px; }
.huella__estado { display: flex; align-items: center; gap: 12px; padding: 14px; border: 1px solid var(--ui-border); border-radius: var(--ui-radius); background: var(--ui-surface-2); }
.huella__estado svg { width: 34px; height: 34px; flex: none; fill: none; stroke: var(--ui-warning); stroke-width: 1.7; stroke-linecap: round; }
.huella__estado--activo svg { stroke: var(--ui-success); }
.huella__estado strong { display: block; color: var(--ui-title); font-size: var(--ui-fs-body); }
.huella__estado span { color: var(--ui-muted); font-size: var(--ui-fs-small); }
.huella__acciones { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 8px; }
.huella__confirmar { padding: 12px; border: 1px solid color-mix(in srgb, var(--ui-danger) 40%, transparent); border-radius: var(--ui-radius); background: color-mix(in srgb, var(--ui-danger) 8%, transparent); }
.huella__confirmar p { margin: 0 0 10px; font-size: var(--ui-fs-small); }
.huella__aviso { padding: 14px; border: 1px solid var(--ui-border); border-radius: var(--ui-radius); background: var(--ui-surface-2); }
.huella__aviso strong { color: var(--ui-title); font-size: var(--ui-fs-body); }
.huella__aviso ul { margin: 8px 0 0; padding-left: 18px; color: var(--ui-text); font-size: var(--ui-fs-small); line-height: 1.55; }
.huella__check { display: flex; align-items: flex-start; gap: 10px; font-size: var(--ui-fs-body); cursor: pointer; }
.huella__check input { width: 18px; height: 18px; margin-top: 2px; accent-color: var(--ui-primary); }
.huella__espera { display: grid; justify-items: center; gap: 6px; padding: 22px 14px; border: 1px dashed var(--ui-border-strong); border-radius: var(--ui-radius-lg); text-align: center; }
.huella__espera strong { color: var(--ui-title); font-size: var(--ui-fs-body); }
.huella__espera span { color: var(--ui-muted); font-size: var(--ui-fs-small); }
.huella__pulso { width: 54px; height: 54px; margin-bottom: 6px; border-radius: 50%; background: color-mix(in srgb, var(--ui-primary) 22%, transparent); box-shadow: 0 0 0 0 color-mix(in srgb, var(--ui-primary) 45%, transparent); animation: huella-pulso 1.6s ease-out infinite; }
@keyframes huella-pulso { to { box-shadow: 0 0 0 18px transparent; } }
@media (prefers-reduced-motion: reduce) { .huella__pulso { animation: none; } }
.huella__manual { display: grid; gap: 6px; }
.huella__manual label { color: var(--ui-muted); font-size: var(--ui-fs-small); }
.huella__manual div { display: flex; gap: 8px; }
.huella__manual input { flex: 1; min-width: 0; }
</style>
