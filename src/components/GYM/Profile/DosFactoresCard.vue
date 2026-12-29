<script setup lang="ts">
/**
 * Verificación en dos pasos (TOTP) para dueño y Admin: /api/auth/2fa, /iniciar, /confirmar, /desactivar.
 * El QR se dibuja en el navegador con la librería qrcode: el secreto nunca sale a un servicio externo.
 */
import { onMounted, ref } from 'vue';
import QRCode from 'qrcode';
import { apiFetch } from '@/utils/apiCliente';
import { getGymToken } from '@/utils/gymSession';
import { textoSeguro } from '@/utils/erroresApi';
import { tx } from '@/composables/useUiLang';

interface Estado { disponible: boolean; activo: boolean; codigos_respaldo_restantes: number }

const estado = ref<Estado | null>(null);
const qr = ref('');
const secreto = ref('');
const codigo = ref('');
const password = ref('');
const respaldo = ref<string[]>([]);
const ocupado = ref(false);
const mensaje = ref<{ texto: string; error: boolean } | null>(null);
const desactivando = ref(false);

const pedir = <T,>(ruta: string, body?: Record<string, unknown>) =>
  apiFetch<T>(ruta, { token: getGymToken(), ...(body ? { method: 'POST', body } : {}) });

async function cargar() {
  try { estado.value = await pedir<Estado>('/api/auth/2fa'); } catch { estado.value = null; }
}
onMounted(cargar);

async function ejecutar(fn: () => Promise<void>) {
  if (ocupado.value) return;
  ocupado.value = true;
  mensaje.value = null;
  try { await fn(); } catch (e) { mensaje.value = { texto: textoSeguro(e), error: true }; } finally { ocupado.value = false; }
}

const iniciar = () => ejecutar(async () => {
  const r = await pedir<{ secreto: string; uri: string }>('/api/auth/2fa/iniciar', {});
  secreto.value = r.secreto;
  qr.value = await QRCode.toDataURL(r.uri, { margin: 1, width: 200 });
});

const confirmar = () => ejecutar(async () => {
  const r = await pedir<{ codigos_respaldo: string[] }>('/api/auth/2fa/confirmar', { codigo: codigo.value.trim() });
  respaldo.value = r.codigos_respaldo || [];
  qr.value = ''; secreto.value = ''; codigo.value = '';
  mensaje.value = { texto: tx('Verificación en dos pasos activada.', 'Two-step verification enabled.'), error: false };
  await cargar();
});

const desactivar = () => ejecutar(async () => {
  await pedir('/api/auth/2fa/desactivar', { password: password.value, codigo: codigo.value.trim() });
  password.value = ''; codigo.value = ''; desactivando.value = false;
  mensaje.value = { texto: tx('Verificación en dos pasos desactivada.', 'Two-step verification disabled.'), error: false };
  await cargar();
});
</script>

<template>
  <section v-if="estado?.disponible" id="dos-factores" class="settings-card df">
    <header class="df__cab">
      <span class="df__eyebrow">{{ tx('SEGURIDAD', 'SECURITY') }}</span>
      <h2>{{ tx('Verificación en dos pasos', 'Two-step verification') }}</h2>
      <p>{{ tx('Además de tu contraseña, pide un código de tu app de autenticación (Google Authenticator, Microsoft Authenticator, 1Password…) al iniciar sesión.', 'Besides your password, ask for a code from your authenticator app when signing in.') }}</p>
    </header>

    <p v-if="mensaje" class="df__msg" :class="{ error: mensaje.error }" role="status">{{ mensaje.texto }}</p>

    <div v-if="respaldo.length" class="df__respaldo">
      <strong>{{ tx('Guarda estos códigos de respaldo', 'Save these backup codes') }}</strong>
      <p>{{ tx('Cada uno sirve una sola vez si pierdes tu teléfono. No se volverán a mostrar.', 'Each works once if you lose your phone. They will not be shown again.') }}</p>
      <ul><li v-for="c in respaldo" :key="c" class="mono">{{ c }}</li></ul>
      <button type="button" class="df__btn" @click="respaldo = []">{{ tx('Ya los guardé', 'I saved them') }}</button>
    </div>

    <template v-else-if="estado.activo">
      <p class="df__ok">✓ {{ tx('Activa', 'Enabled') }} · {{ estado.codigos_respaldo_restantes }} {{ tx('códigos de respaldo disponibles', 'backup codes left') }}</p>
      <button v-if="!desactivando" type="button" class="df__btn df__btn--sec" @click="desactivando = true">{{ tx('Desactivar', 'Disable') }}</button>
      <!-- Sin <form>: esta tarjeta vive dentro del formulario del Perfil y un form anidado es HTML inválido
           (Enter podía enviar el perfil completo). Enter se maneja aquí. -->
      <div v-else class="df__form" role="group" @keydown.enter.prevent="!ocupado && password && codigo.trim() && desactivar()">
        <input v-model="password" type="password" autocomplete="current-password" required :placeholder="tx('Tu contraseña', 'Your password')" />
        <input v-model="codigo" inputmode="numeric" autocomplete="one-time-code" maxlength="12" required :placeholder="tx('Código actual', 'Current code')" />
        <div class="df__acciones">
          <button type="button" class="df__btn df__btn--sec" @click="desactivando = false">{{ tx('Cancelar', 'Cancel') }}</button>
          <button type="button" class="df__btn" :disabled="ocupado || !password || !codigo.trim()" @click="desactivar">{{ tx('Desactivar', 'Disable') }}</button>
        </div>
      </div>
    </template>

    <template v-else>
      <button v-if="!qr" type="button" class="df__btn" :disabled="ocupado" @click="iniciar">{{ tx('Activar', 'Enable') }}</button>
      <div v-else class="df__form" role="group" @keydown.enter.prevent="!ocupado && codigo.trim().length === 6 && confirmar()">
        <img :src="qr" width="200" height="200" :alt="tx('Código QR para tu app de autenticación', 'QR code for your authenticator app')" />
        <small>{{ tx('¿No puedes escanear? Escribe esta clave:', "Can't scan? Enter this key:") }} <code class="mono">{{ secreto }}</code></small>
        <input v-model="codigo" inputmode="numeric" autocomplete="one-time-code" maxlength="6" required :placeholder="tx('Código de 6 dígitos', '6-digit code')" />
        <button type="button" class="df__btn" :disabled="ocupado || codigo.trim().length !== 6" @click="confirmar">{{ tx('Confirmar', 'Confirm') }}</button>
      </div>
    </template>
  </section>
</template>

<style scoped>
.df { display: grid; align-content: start; gap: 12px; }
.df__cab h2 { margin: 2px 0 4px; font-size: 1.05rem; }
.df__cab p, .df__respaldo p { margin: 0; font-size: 0.82rem; color: var(--ff-text-3, currentColor); }
.df__eyebrow { font-size: 0.7rem; letter-spacing: 0.08em; font-weight: 700; color: var(--color-botones, currentColor); }
.df__msg { margin: 0; font-size: 0.82rem; }
.df__msg.error { color: var(--ff-danger, currentColor); }
.df__ok { margin: 0; font-weight: 600; color: var(--ff-success, currentColor); }
.df__form { display: grid; gap: 8px; max-width: 320px; }
.df__form img { border-radius: 12px; background: #fff; padding: 6px; }
.df__form input {
  min-height: 44px; padding: 0 12px; border-radius: 12px; border: 1px solid var(--ff-border, currentColor);
  background: transparent; color: inherit; font: inherit;
}
.df__form code { word-break: break-all; }
.df__acciones { display: flex; gap: 8px; }
.df__btn {
  align-self: start;
  justify-self: start; min-height: 44px; padding: 0 20px; border-radius: 999px; border: 1px solid var(--color-botones, currentColor);
  background: var(--color-botones, transparent); color: var(--ff-on-primary, #fff); font: inherit; font-weight: 650; cursor: pointer;
}
.df__btn--sec { background: transparent; color: var(--ff-text, currentColor); border-color: var(--ff-border, currentColor); }
.df__btn:disabled { opacity: 0.55; cursor: default; }
.df__respaldo ul { list-style: none; padding: 0; margin: 8px 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; }
.df__respaldo li { padding: 6px 8px; border-radius: 8px; border: 1px dashed var(--ff-border, currentColor); text-align: center; }
</style>
