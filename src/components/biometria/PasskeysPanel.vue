<script setup lang="ts">
import { regionActual } from '@/utils/region';
/**
 * Passkeys de la cuenta (huella, rostro o PIN del dispositivo): registrar, probar y revocar.
 * Solo para roles operativos (dueño, admin, gerente, recepción); los socios y coaches no lo ven.
 * El registro completo aparece únicamente si hay lector/detector (huella, rostro o PIN del equipo) o passkeys ya
 * registradas (para poder revocarlas). Si no, queda una nota compacta y el acceso sigue con QR o registro manual.
 */
import { computed, onMounted, ref } from 'vue';
import FfButton from '@/components/ui/FfButton.vue';
import FfAlert from '@/components/ui/FfAlert.vue';
import EstadoVista from '@/components/ui/EstadoVista.vue';
import { apiFetch } from '@/utils/apiCliente';
import { getGymToken } from '@/utils/gymSession';
import { textoSeguro } from '@/utils/erroresApi';
import { autenticadorDelDispositivo, firmarConPasskey, mensajeErrorPasskey, nombreDispositivo, passkeysSoportadas, registrarPasskey } from '@/utils/passkeys';
import { tx } from '@/composables/useUiLang';

type Passkey = { id: number; nombre: string; creada_en: string | null; ultimo_uso_en: string | null };

const soportadas = passkeysSoportadas();
const conLector = ref(false);
const lista = ref<Passkey[]>([]);
const disponible = ref(true);
const cargando = ref(true);
const error = ref('');
const exito = ref('');
const ocupado = ref<'' | 'agregar' | 'probar' | number>('');
const porRevocar = ref<number | null>(null);
const detectando = ref(true);
/** Sin lector/detector ni passkeys previas no hay nada que registrar aquí: solo se muestra una nota. */
const compacto = computed(() => !detectando.value && !cargando.value && (!soportadas || !conLector.value) && lista.value.length === 0);

const fecha = (v: string | null) => {
  if (!v) return tx('Nunca', 'Never');
  const f = new Date(v.replace(' ', 'T'));
  return Number.isNaN(f.getTime()) ? v : f.toLocaleString(regionActual(), { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};

const cargar = async () => {
  cargando.value = true;
  try {
    const d = await apiFetch<{ disponible: boolean; passkeys: Passkey[] }>('/api/passkeys', { token: getGymToken(), cache: 'no-store' });
    disponible.value = d.disponible;
    lista.value = d.passkeys || [];
    error.value = '';
  } catch (e) {
    error.value = textoSeguro(e, tx('No se pudieron cargar tus passkeys.', 'Could not load your passkeys.'));
  } finally {
    cargando.value = false;
  }
};

const agregar = async () => {
  if (ocupado.value) return;
  ocupado.value = 'agregar';
  error.value = exito.value = '';
  try {
    await registrarPasskey(getGymToken(), nombreDispositivo());
    exito.value = tx('Passkey registrada en este dispositivo.', 'Passkey saved on this device.');
    await cargar();
  } catch (e) {
    error.value = e instanceof DOMException ? mensajeErrorPasskey(e) : textoSeguro(e, mensajeErrorPasskey(e));
  } finally {
    ocupado.value = '';
  }
};

const probar = async () => {
  if (ocupado.value) return;
  ocupado.value = 'probar';
  error.value = exito.value = '';
  try {
    const token = getGymToken();
    const opciones = await apiFetch<{ publicKey: Record<string, unknown> }>('/api/passkeys/verificacion/opciones', { method: 'POST', token });
    const firma = await firmarConPasskey(opciones);
    await apiFetch('/api/passkeys/verificacion', { method: 'POST', token, body: firma });
    exito.value = tx('Identidad confirmada correctamente.', 'Identity confirmed.');
    await cargar();
  } catch (e) {
    error.value = e instanceof DOMException ? mensajeErrorPasskey(e) : textoSeguro(e, mensajeErrorPasskey(e));
  } finally {
    ocupado.value = '';
  }
};

const revocar = async (id: number) => {
  if (ocupado.value) return;
  ocupado.value = id;
  error.value = exito.value = '';
  try {
    await apiFetch(`/api/passkeys/${id}`, { method: 'DELETE', token: getGymToken() });
    exito.value = tx('Passkey revocada. Ese dispositivo ya no podrá confirmar tu identidad.', 'Passkey revoked. That device can no longer confirm your identity.');
    porRevocar.value = null;
    await cargar();
  } catch (e) {
    error.value = textoSeguro(e, tx('No se pudo revocar.', 'Could not revoke.'));
  } finally {
    ocupado.value = '';
  }
};

onMounted(async () => {
  conLector.value = soportadas ? await autenticadorDelDispositivo() : false;
  detectando.value = false;
  await cargar();
});
</script>

<template>
  <section v-if="compacto" class="passkeys passkeys--compacto" :aria-label="tx('Huella y passkeys', 'Fingerprint and passkeys')">
    <header class="passkeys__cabecera">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 11c0 3.5-1 6.5-3 9M8 6.5A6 6 0 0 1 18 11c0 2-.2 4-.8 6M6 9.5A6 6 0 0 0 6 11c0 1.6-.4 3-1.2 4.3M12 11c0 4-.8 7-2 9.5M15 13c0 2.6-.5 5-1.4 7" /></svg>
      <div>
        <h3>{{ tx('Huella y passkeys', 'Fingerprint & passkeys') }}</h3>
        <p>{{ tx('No detectamos un lector de huella, rostro o PIN en este equipo. Conecta uno o abre tu perfil desde un dispositivo que lo tenga para vincular tu huella.', 'No fingerprint, face or PIN reader detected on this device. Connect one or open your profile from a device that has it to link your fingerprint.') }}</p>
      </div>
    </header>
  </section>
  <section v-else class="passkeys" :aria-label="tx('Huella y passkeys', 'Fingerprint and passkeys')">
    <header class="passkeys__cabecera">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 11c0 3.5-1 6.5-3 9M8 6.5A6 6 0 0 1 18 11c0 2-.2 4-.8 6M6 9.5A6 6 0 0 0 6 11c0 1.6-.4 3-1.2 4.3M12 11c0 4-.8 7-2 9.5M15 13c0 2.6-.5 5-1.4 7" /></svg>
      <div>
        <h3>{{ tx('Huella y passkeys', 'Fingerprint & passkeys') }}</h3>
        <p>{{ tx('Confirma tu identidad con la huella, el rostro o el PIN de tu dispositivo. Tu biometría nunca sale del teléfono.', 'Confirm your identity with your device’s fingerprint, face or PIN. Your biometrics never leave the phone.') }}</p>
      </div>
    </header>

    <ul class="passkeys__aclaracion">
      <li>{{ tx('Es opcional y solo para tu propia sesión en este navegador o teléfono. Puedes seguir entrando con tu contraseña y tu QR.', 'It is optional and only for your own session on this browser or phone. You can keep using your password and QR.') }}</li>
      <li>{{ tx('No sustituye un lector biométrico de torniquete o de recepción: esos equipos tienen su propio registro. La huella del navegador no se comparte con el gimnasio.', 'It does not replace a turnstile or front-desk biometric reader: those devices have their own enrollment. Your browser fingerprint is never shared with the gym.') }}</li>
      <li>{{ tx('El rostro para la asistencia (escáner con cámara del gimnasio) es otra cosa: se registra aparte, con consentimiento, y lo compara el servidor de la sucursal.', 'Face check-in (the gym’s camera scanner) is separate: it is enrolled on its own, with consent, and matched by the branch server.') }}</li>
    </ul>

    <FfAlert v-if="!soportadas" tono="info" compacto :titulo="tx('No disponible aquí', 'Not available here')">
      {{ tx('Este navegador o la app instalada no admite passkeys. Abre SAHWA en el navegador del teléfono (HTTPS) para registrarlas. El acceso con QR sigue funcionando.', 'This browser or the installed app does not support passkeys. Open SAHWA in your phone’s browser (HTTPS) to add one. QR access keeps working.') }}
    </FfAlert>
    <FfAlert v-else-if="!conLector" tono="advertencia" compacto>
      {{ tx('No detectamos huella, rostro o PIN en este equipo. Puedes usar una llave de seguridad o registrar la passkey desde tu teléfono.', 'No fingerprint, face or PIN detected on this device. You can use a security key or add the passkey from your phone.') }}
    </FfAlert>
    <FfAlert v-if="!disponible" tono="advertencia" compacto>{{ tx('El servidor aún no tiene habilitadas las passkeys.', 'Passkeys are not enabled on the server yet.') }}</FfAlert>
    <FfAlert v-if="exito" tono="exito" compacto cerrable @cerrar="exito = ''">{{ exito }}</FfAlert>
    <FfAlert v-if="error" tono="peligro" compacto cerrable @cerrar="error = ''">{{ error }}</FfAlert>

    <EstadoVista v-if="cargando" estado="cargando" compacto />
    <ul v-else-if="lista.length" class="passkeys__lista">
      <li v-for="p in lista" :key="p.id">
        <div class="passkeys__dato">
          <strong>{{ p.nombre }}</strong>
          <span>{{ tx('Registrada', 'Added') }} {{ fecha(p.creada_en) }} · {{ tx('Último uso', 'Last used') }} {{ fecha(p.ultimo_uso_en) }}</span>
        </div>
        <template v-if="porRevocar === p.id">
          <FfButton variante="secundario" tamano="sm" :disabled="Boolean(ocupado)" @click="porRevocar = null">{{ tx('No', 'No') }}</FfButton>
          <FfButton variante="peligro" tamano="sm" :cargando="ocupado === p.id" :disabled="Boolean(ocupado)" @click="revocar(p.id)">{{ tx('Revocar', 'Revoke') }}</FfButton>
        </template>
        <FfButton v-else variante="fantasma" tamano="sm" :disabled="Boolean(ocupado)" @click="porRevocar = p.id">{{ tx('Revocar', 'Revoke') }}</FfButton>
      </li>
    </ul>
    <p v-else class="passkeys__vacio">{{ tx('Aún no tienes passkeys registradas.', 'You have no passkeys yet.') }}</p>

    <div v-if="soportadas && disponible" class="passkeys__acciones">
      <FfButton v-if="lista.length" variante="secundario" tamano="sm" :cargando="ocupado === 'probar'" :disabled="Boolean(ocupado)" @click="probar">{{ tx('Probar', 'Test') }}</FfButton>
      <FfButton tamano="sm" :cargando="ocupado === 'agregar'" :disabled="Boolean(ocupado)" :texto-cargando="tx('Esperando al dispositivo…', 'Waiting for device…')" @click="agregar">
        {{ tx('Agregar este dispositivo', 'Add this device') }}
      </FfButton>
    </div>
  </section>
</template>

<style scoped>
.passkeys { display: flex; flex-direction: column; gap: 12px; padding: 18px; border: 1px solid var(--ui-border); border-radius: var(--ui-radius-lg); background: var(--ui-surface); color: var(--ui-text); }
.passkeys--compacto { padding: 14px 18px; }
.passkeys__cabecera { display: flex; gap: 12px; }
.passkeys__cabecera svg { box-sizing: border-box; width: 40px; height: 40px; flex: none; padding: 9px; border-radius: 12px; background: color-mix(in srgb, var(--ui-accent) 14%, transparent); fill: none; stroke: var(--ui-accent); stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
.passkeys__cabecera h3 { margin: 0; color: var(--ui-title); font-size: 1.25rem; font-weight: 700; }
.passkeys__cabecera p { margin: 4px 0 0; color: var(--ui-muted); font-size: .88rem; line-height: 1.5; }
.passkeys__aclaracion { list-style: disc; margin: 0; padding: 12px 14px 12px 30px; border-radius: var(--ui-radius); background: var(--ui-surface-2); color: var(--ui-muted); font-size: var(--ui-fs-small); line-height: 1.5; }
.passkeys__lista { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 8px; }
.passkeys__lista li { display: flex; align-items: center; gap: 8px; padding: 10px 12px; border: 1px solid var(--ui-border); border-radius: var(--ui-radius); background: var(--ui-surface-2); }
.passkeys__dato { flex: 1; min-width: 0; display: flex; flex-direction: column; }
.passkeys__dato strong { font-size: var(--ui-fs-body); }
.passkeys__dato span { color: var(--ui-muted); font-size: var(--ui-fs-small); }
.passkeys__vacio { margin: 0; color: var(--ui-muted); font-size: var(--ui-fs-small); }
.passkeys__acciones { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 8px; }
</style>
