<script setup lang="ts">
// Alta de un gimnasio: datos del gimnasio, cuenta del propietario y plan.
// Nunca pide tarjeta: los planes de pago se cobran después, en la página segura del proveedor de pagos.
// Horarios y tarifas se completan dentro del panel («Prepara tu gimnasio»).
import { computed, nextTick, onBeforeUnmount, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import FondoVivo from '@/landing/components/FondoVivo.vue';
import FfAlert from '@/components/ui/FfAlert.vue';
import FfButton from '@/components/ui/FfButton.vue';
import FfField from '@/components/ui/FfField.vue';
import FfSelector from '@/components/ui/FfSelector.vue';
import LangSwitch from '@/components/ui/LangSwitch.vue';
import PasswordRules from '@/components/ui/PasswordRules.vue';
import { tx, uiLang } from '@/composables/useUiLang';
import { idioma } from '@/i18n/traducir';
import { esTelefono, listaPaises, paisProbable } from '@/utils/paises';
import { esCorreo, pareceNombre } from '@/utils/escribir';
import { PLANES, periodoTexto, precioTexto } from '../planes';
import RegistroCambio from './RegistroCambio.vue';

const API = String(import.meta.env.VITE_API_URL || '').replace(/\/+$/, '').replace(/\/api$/i, '');
const pedido = String(useRoute().query.plan ?? '');
const form = reactive({
  gimnasio: '', pais: paisProbable(), estado: '', ciudad: '',
  propietario: '', email: '', celular: '', password: '', confirmar: '',
  plan: PLANES.some((p) => p.id === pedido) ? pedido : 'prueba',
});
const plan = computed(() => PLANES.find((p) => p.id === form.plan)!);
const paises = computed(() => listaPaises(idioma.value));

/* Logotipo */
const logo = ref<File | null>(null), logoUrl = ref(''), entrada = ref<HTMLInputElement | null>(null), errorLogo = ref('');
function elegirLogo(e: Event) {
  const f = (e.target as HTMLInputElement).files?.[0];
  if (!f) return;
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(f.type) || f.size > 3 * 1024 * 1024) {
    errorLogo.value = tx('Usa una imagen JPG, PNG o WebP de menos de 3 MB.', 'Use a JPG, PNG or WebP image under 3 MB.');
    return;
  }
  errorLogo.value = '';
  URL.revokeObjectURL(logoUrl.value);
  logo.value = f; logoUrl.value = URL.createObjectURL(f);
}
onBeforeUnmount(() => URL.revokeObjectURL(logoUrl.value));

/* Ubicación */
const ubicando = ref(false), avisoUbicacion = ref('');
function usarUbicacion() {
  avisoUbicacion.value = '';
  const aMano = () => { ubicando.value = false; avisoUbicacion.value = tx('No pudimos obtener tu ubicación. Escríbela a mano.', 'We could not get your location. Type it in.'); };
  if (!('geolocation' in navigator)) { aMano(); return; }
  ubicando.value = true;
  navigator.geolocation.getCurrentPosition(async ({ coords }) => {
    try {
      const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&accept-language=${idioma.value}&lat=${coords.latitude}&lon=${coords.longitude}`);
      const a = (await r.json()).address ?? {};
      const codigo = String(a.country_code ?? '').toUpperCase();
      if (paises.value.some((p) => p.valor === codigo)) form.pais = codigo;
      form.estado = a.state ?? a.region ?? form.estado;
      form.ciudad = a.city ?? a.town ?? a.municipality ?? a.village ?? a.county ?? form.ciudad;
      ubicando.value = false;
    } catch { aMano(); }
  }, aMano, { enableHighAccuracy: true, timeout: 12000 });
}

/* Validación: aparece al salir de cada campo (o al enviar) y se quita al corregirlo */
const intentado = ref(false);
const visitado = reactive<Record<string, boolean>>({});
const salir = (k: keyof typeof form) => { if (form[k]) visitado[k] = true; };
const del = reactive<Record<string, string>>({}); // errores que devuelve el servidor
const errores = computed(() => {
  const falta = tx('Completa este dato.', 'Fill in this field.');
  const e: Record<string, string> = {};
  for (const k of ['gimnasio', 'estado', 'ciudad', 'propietario'] as const) {
    if (!form[k].trim()) e[k] = falta;
    else if (!pareceNombre(form[k])) e[k] = tx('Escribe un nombre real.', 'Enter a real name.');
  }
  if (!esCorreo(form.email)) e.email = tx('Ingresa un correo válido.', 'Enter a valid email.');
  if (!esTelefono(form.celular) || /^(\d)\1+$/.test(form.celular.replace(/\D/g, ''))) e.celular = tx('Ingresa un teléfono válido, con la clave de tu país.', 'Enter a valid phone number, with your country code.');
  if (form.password.length < 8) e.password = tx('Usa al menos 8 caracteres.', 'Use at least 8 characters.');
  if (form.confirmar !== form.password) e.confirmar = tx('Las contraseñas no coinciden.', 'Passwords do not match.');
  return e;
});
const error = (k: string) => ((intentado.value || visitado[k]) && errores.value[k]) || del[k] || '';

const enviando = ref(false), fallo = ref(''), listo = ref(false);
const inicial = computed(() => form.gimnasio.trim().charAt(0).toUpperCase());
const pasos = computed(() => [
  [tx('Horarios', 'Hours'), tx('Cuándo abre tu sucursal', 'When your location opens')],
  [tx('Tarifas', 'Rates'), tx('Cuánto paga cada socio', 'What each member pays')],
  [tx('Personal', 'Staff'), tx('Quién cobra y quién da clases', 'Who takes payments and who coaches')],
]);
const router = useRouter();
// El correo pasa por el historial del navegador, nunca en la dirección.
const irAEntrar = () => router.push({ name: 'login', state: { correo: form.email.trim().toLowerCase() } });
const tarjeta = ref<HTMLElement | null>(null);
async function enviar() {
  if (enviando.value) return;
  intentado.value = true; fallo.value = '';
  for (const k of Object.keys(del)) delete del[k];
  if (Object.keys(errores.value).length) {
    await nextTick();
    tarjeta.value?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
    return;
  }
  enviando.value = true;
  const noDisponible = () => tx('El registro de gimnasios no está disponible en este momento. No se creó ninguna cuenta; inténtalo más tarde.', 'Gym sign-up is not available right now. No account was created; try again later.');
  try {
    const datos = new FormData();
    for (const [k, v] of Object.entries(form)) if (k !== 'confirmar') datos.append(k, k === 'password' ? v : v.trim());
    datos.append('idioma', idioma.value);
    datos.append('zona_horaria', Intl.DateTimeFormat().resolvedOptions().timeZone);
    if (logo.value) datos.append('logo', logo.value);
    const r = await fetch(`${API}/api/public/registro-gimnasio`, { method: 'POST', headers: { Accept: 'application/json' }, body: datos });
    const j = await r.json().catch(() => null) as { success?: boolean; message?: string; errors?: Record<string, string[]> } | null;
    if (r.ok && j?.success) { listo.value = true; form.password = form.confirmar = ''; window.scrollTo(0, 0); return; }
    for (const [k, v] of Object.entries(j?.errors ?? {})) del[k] = v[0] ?? '';
    fallo.value = r.status === 422 && j ? j.message || tx('Revisa los campos marcados.', 'Check the marked fields.') : noDisponible();
  } catch { fallo.value = noDisponible(); } finally { enviando.value = false; }
}
</script>

<template>
  <div class="ff-auth">
    <FondoVivo :tono="['azul', 'menta']" />
    <header class="topbar">
      <router-link :to="{ name: 'home' }" class="brand" :aria-label="tx('SAHWA - Inicio', 'SAHWA - Home')">
        <img src="@/assets/logo-sahwa.svg" alt="" class="brand-logo"><span>SAHWA</span>
      </router-link>
      <LangSwitch class="auth-lang" />
      <router-link :to="{ name: 'login' }" class="back-link" :aria-label="tx('Volver a iniciar sesión', 'Back to sign in')">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m14.5 17-5-5 5-5" /></svg>
        <span>{{ tx('Volver a iniciar sesión', 'Back to sign in') }}</span>
      </router-link>
    </header>

    <main class="auth-main">
      <div ref="tarjeta" class="auth-panel gim" :class="{ listo }">
        <div v-if="listo" class="gim__listo" role="status">
          <div class="gim__sello">
            <i v-for="k in 3" :key="k" :style="{ animationDelay: `${k * 0.9}s` }" aria-hidden="true"></i>
            <span><img v-if="logoUrl" :src="logoUrl" alt=""><b v-else aria-hidden="true">{{ inicial }}</b></span>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 12.5 4 4 8-9" pathLength="1" /></svg>
          </div>
          <h1>{{ tx('Tu gimnasio ya está registrado', 'Your gym is registered') }}</h1>
          <p class="gim__quien"><strong>{{ form.gimnasio }}</strong><span>{{ plan.nombre() }}</span></p>
          <div class="gim__sigue">
            <h2>{{ tx('Ya adentro, prepáralo en tres pasos', 'Once inside, set it up in three steps') }}</h2>
            <ol>
              <li v-for="(p, k) in pasos" :key="k"><b>{{ k + 1 }}</b><div><strong>{{ p[0] }}</strong><small>{{ p[1] }}</small></div></li>
            </ol>
          </div>
          <button type="button" class="auth-submit" @click="irAEntrar">
            {{ tx('Iniciar sesión', 'Sign in') }}
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14m-5-5 5 5-5 5" /></svg>
          </button>
          <small class="gim__con">{{ tx('Entras con', 'You sign in with') }} <b>{{ form.email.trim().toLowerCase() }}</b></small>
        </div>

        <template v-else>
          <div class="gim__cab">
            <RegistroCambio />
            <h1>{{ tx('Registra tu gimnasio', 'Register your gym') }}</h1>
          </div>

          <form class="gim__form" novalidate @submit.prevent="enviar">
            <div class="gim__datos">
              <fieldset>
                <legend>{{ tx('Tu gimnasio', 'Your gym') }}</legend>
                <div class="gim__logo">
                  <button type="button" :aria-label="logoUrl ? tx('Cambiar logotipo', 'Change logo') : tx('Subir logotipo', 'Upload logo')" @click="entrada?.click()">
                    <img v-if="logoUrl" :src="logoUrl" alt="">
                    <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 16V5m-4 4 4-4 4 4M5 16v2a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-2" /></svg>
                  </button>
                  <div><strong>{{ tx('Logotipo', 'Logo') }}</strong><small :class="{ mal: errorLogo }" :role="errorLogo ? 'alert' : undefined">{{ errorLogo || tx('Opcional. JPG, PNG o WebP, máx. 3 MB', 'Optional. JPG, PNG or WebP, max. 3 MB') }}</small></div>
                  <input ref="entrada" type="file" accept="image/jpeg,image/png,image/webp" hidden @change="elegirLogo">
                </div>
                <FfField v-model="form.gimnasio" formato="titulo" @focusout="salir('gimnasio')" :label="tx('Nombre del gimnasio', 'Gym name')" :placeholder="tx('Ej. Atlas Gym', 'E.g. Atlas Gym')" autocomplete="organization" autocapitalize="words" :maxlength="120" required :error="error('gimnasio')" />
                <div class="gim__pais">
                  <span>{{ tx('País', 'Country') }}</span>
                  <FfSelector v-model="form.pais" :opciones="paises" :etiqueta="tx('País', 'Country')" buscador />
                </div>
                <div class="gim__dos">
                  <FfField v-model="form.estado" formato="lugar" @focusout="salir('estado')" :label="tx('Estado o provincia', 'State or province')" autocomplete="address-level1" autocapitalize="words" :maxlength="100" required :error="error('estado')" />
                  <FfField v-model="form.ciudad" formato="lugar" @focusout="salir('ciudad')" :label="tx('Ciudad', 'City')" autocomplete="address-level2" autocapitalize="words" :maxlength="100" required :error="error('ciudad')" />
                </div>
                <div class="gim__ubi">
                  <FfButton variante="secundario" tamano="sm" :cargando="ubicando" :texto-cargando="tx('Buscando...', 'Finding...')" @click="usarUbicacion">{{ tx('Usar mi ubicación', 'Use my location') }}</FfButton>
                  <small v-if="avisoUbicacion" role="status">{{ avisoUbicacion }}</small>
                </div>
              </fieldset>

              <fieldset>
                <legend>{{ tx('Cuenta del propietario', 'Owner account') }}</legend>
                <FfField v-model="form.propietario" formato="persona" @focusout="salir('propietario')" :label="tx('Nombre completo', 'Full name')" autocomplete="name" autocapitalize="words" :maxlength="150" required :error="error('propietario')" />
                <div class="gim__dos">
                  <FfField v-model="form.email" formato="correo" @focusout="salir('email')" type="email" :label="tx('Correo electrónico', 'Email')" :placeholder="tx('tu@correo.com', 'you@email.com')" autocomplete="email" autocapitalize="none" inputmode="email" :maxlength="150" required :error="error('email')" />
                  <FfField v-model="form.celular" formato="telefono" @focusout="salir('celular')" type="tel" :label="tx('Teléfono celular', 'Mobile phone')" :placeholder="tx('Ej. +52 481 000 0000', 'E.g. +1 555 000 0000')" autocomplete="tel" inputmode="tel" :maxlength="20" required :error="error('celular')" />
                  <FfField v-model="form.password" @focusout="salir('password')" type="password" :label="tx('Contraseña', 'Password')" autocomplete="new-password" required :error="error('password')" />
                  <FfField v-model="form.confirmar" @focusout="salir('confirmar')" type="password" :label="tx('Confirmar contraseña', 'Confirm password')" autocomplete="new-password" required :error="error('confirmar')" />
                </div>
                <PasswordRules :password="form.password" :confirm="form.confirmar" :lang="uiLang" />
              </fieldset>
            </div>

            <aside class="gim__plan">
              <h2 id="gim-plan">{{ tx('Tu plan', 'Your plan') }}</h2>
              <div role="radiogroup" aria-labelledby="gim-plan" class="gim__lista">
                <label v-for="p in PLANES" :key="p.id" :class="{ activo: form.plan === p.id }">
                  <input v-model="form.plan" type="radio" name="plan" :value="p.id">
                  <span>{{ p.nombre() }}</span><b>{{ precioTexto(p) }}<small>{{ periodoTexto(p) }}</small></b>
                </label>
              </div>
              <FfAlert v-if="fallo" tono="peligro" compacto>{{ fallo }}</FfAlert>
              <button type="submit" class="auth-submit" :disabled="enviando">{{ enviando ? tx('Registrando...', 'Signing up...') : plan.tipo === 'prueba' ? tx('Empezar mis 7 días gratis', 'Start my 7 free days') : tx('Registrar gimnasio', 'Register a gym') }}</button>
              <p>{{ plan.tipo === 'prueba' ? tx('No necesitas tarjeta.', 'No card needed.') : tx('Primero creas tu cuenta. El pago se hace después en una página segura; aquí no pedimos tu tarjeta.', 'First you create your account. Payment happens later on a secure page; we never ask for your card here.') }}</p>
            </aside>
          </form>
        </template>
      </div>
    </main>
  </div>
</template>

<style scoped>
.ff-auth .topbar { max-width: calc(1120px + 2 * var(--ff-gutter)); }
.ff-auth .gim { max-width: 1120px; }
.gim__cab { display: grid; gap: 22px; margin-bottom: 30px; }
.gim h1 { margin: 0; font: 400 clamp(2.4rem, 5vw, 3.8rem) / 1.18 var(--ff-font-display); text-transform: uppercase; text-wrap: balance; }
.gim__form { display: grid; gap: 36px clamp(28px, 4.5vw, 60px); align-items: start; }
.gim__datos { display: grid; gap: 34px; min-width: 0; }
fieldset { display: grid; gap: 18px; min-width: 0; margin: 0; padding: 0; border: 0; }
legend, .gim h2 { margin: 0 0 16px; padding: 0; color: var(--ff-text); font: 700 1.25rem/1.2 var(--ff-font-body); letter-spacing: -0.015em; }
.gim__dos { display: grid; gap: 18px; align-items: start; }
.gim__logo { display: flex; align-items: center; gap: 16px; }
.gim__logo button { display: grid; place-items: center; flex: none; width: 76px; height: 76px; padding: 0; overflow: hidden; border: 1px dashed var(--ff-border-strong); border-radius: 18px; color: var(--ff-text-2); background: var(--ff-bg); cursor: pointer; }
.gim__logo button:hover { border-color: var(--ff-primary); color: var(--ff-text); }
.gim__logo button:focus-visible { outline: 2px solid var(--ff-primary); outline-offset: 3px; }
.gim__logo img { width: 100%; height: 100%; object-fit: cover; }
.gim__logo svg { width: 26px; }
.gim__logo div { display: grid; gap: 3px; }
.gim small { color: var(--ff-text-2); font-size: 0.86rem; line-height: 1.4; }
.gim small.mal { color: var(--ff-danger); }
.gim__pais { display: grid; gap: 8px; }
.gim__pais > span { color: var(--ui-label); font-size: var(--ui-fs-small); font-weight: 600; line-height: 1.3; }
.gim__ubi { display: flex; align-items: center; flex-wrap: wrap; gap: 12px; }
.gim__plan { display: grid; gap: 18px; min-width: 0; padding: clamp(18px, 2vw, 26px); border: 1px solid var(--ff-border); border-radius: 22px; background: var(--ff-bg); }
.gim__plan h2 { margin: 0; }
.gim__plan p { margin: 0; color: var(--ff-text-2); font-size: 0.9rem; line-height: 1.5; }
.gim__lista { display: grid; gap: 8px; }
.gim__lista label { display: flex; align-items: center; gap: 12px; min-height: 58px; padding: 8px 14px; border: 1px solid var(--ff-border); border-radius: 14px; cursor: pointer; }
.gim__lista label:hover { border-color: var(--ff-border-strong); }
.gim__lista label:has(:focus-visible) { outline: 2px solid var(--ff-primary); outline-offset: 2px; }
.gim__lista input { flex: none; width: 18px; height: 18px; margin: 0; accent-color: var(--ff-primary); }
.gim__lista span { flex: 1; font-weight: 600; }
.gim__lista b { text-align: right; font-weight: 700; font-variant-numeric: tabular-nums; }
.gim__lista b small { display: block; font-size: 0.76rem; font-weight: 500; }
.gim__lista .activo, .gim__lista .activo small { color: var(--ff-on-primary); }
.gim__lista .activo { border-color: var(--ff-primary); background: var(--ff-primary); }
.gim__lista .activo input { accent-color: var(--ff-on-primary); }
/* Registro terminado: el logotipo o la inicial con su palomita y lo que sigue */
.ff-auth .gim.listo { --luz: var(--ld-menta); max-width: 540px; overflow: hidden; background: radial-gradient(90% 300px at 50% 0%, color-mix(in srgb, var(--luz) 24%, transparent), transparent), color-mix(in srgb, var(--luz) 4%, var(--ff-bg-raised)); }
.gim__listo { display: grid; justify-items: center; gap: 14px; text-align: center; }
.gim__listo > * { animation: gim-sube 0.7s var(--ff-ease-out) both; }
.gim__listo > :nth-child(n + 2) { animation-delay: 0.15s; }
.gim__listo > :nth-child(n + 4) { animation-delay: 0.3s; }
.gim__sello { position: relative; display: grid; place-items: center; width: 108px; height: 108px; margin: 14px 0 12px; }
.gim__sello i { position: absolute; inset: 0; border: 2px solid var(--luz); border-radius: 34px; opacity: 0; animation: gim-onda 2.7s ease-out infinite; }
.gim__sello span { display: grid; place-items: center; width: 100%; height: 100%; overflow: hidden; border-radius: 34px; color: var(--ld-tinta); background: linear-gradient(150deg, var(--ld-menta), var(--ld-azul)); }
.gim__sello span b { font: 400 3.6rem/1 var(--ff-font-display); }
.gim__sello img { width: 100%; height: 100%; object-fit: cover; }
.gim__sello svg { position: absolute; right: -12px; bottom: -10px; padding: 9px; border: 4px solid var(--ff-bg-raised); border-radius: 50%; color: var(--ld-tinta); background: #fff; box-sizing: content-box; width: 20px; }
.gim__sello path { stroke-dasharray: 1; animation: gim-traza 0.5s 0.6s ease-out both; }
.gim .gim__listo h1 { font-size: clamp(2.1rem, 8.4vw, 3rem); }
.gim__quien { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 8px 12px; margin: 0; }
.gim__quien strong { font-size: 1.15rem; overflow-wrap: anywhere; }
.gim__quien span { padding: 6px 12px; border-radius: 99px; color: var(--luz); background: color-mix(in srgb, var(--luz) 15%, transparent); font-size: 0.88rem; font-weight: 600; }
.gim__sigue { width: 100%; margin: 12px 0 8px; padding: 20px; border-radius: 22px; background: color-mix(in srgb, var(--ff-bg) 62%, transparent); text-align: left; }
.gim .gim__sigue h2 { margin: 0 0 16px; font-size: 1.02rem; }
.gim__sigue ol { display: grid; margin: 0; padding: 0; list-style: none; }
.gim__sigue li { position: relative; display: flex; align-items: center; gap: 14px; padding-bottom: 16px; }
.gim__sigue li:last-child { padding: 0; }
.gim__sigue li:not(:last-child)::before { content: ''; position: absolute; left: 18px; top: 38px; bottom: 0; width: 2px; background: color-mix(in srgb, var(--luz) 34%, transparent); }
.gim__sigue li > b { display: grid; place-items: center; flex: none; width: 38px; height: 38px; border-radius: 13px; color: var(--luz); background: color-mix(in srgb, var(--luz) 16%, transparent); font-weight: 700; }
.gim__sigue li div { display: grid; gap: 1px; min-width: 0; }
.gim__con { overflow-wrap: anywhere; }
.gim__con b { color: var(--ff-text); font-weight: 600; }
@keyframes gim-sube { from { opacity: 0; transform: translateY(22px); } to { opacity: 1; transform: none; } }
@keyframes gim-onda { from { opacity: 0.7; transform: none; } to { opacity: 0; transform: scale(1.7); } }
@keyframes gim-traza { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }
@media (min-width: 620px) { .gim__dos { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (min-width: 960px) { .gim__form { grid-template-columns: minmax(0, 1.25fr) minmax(320px, 0.75fr); } .gim__plan { position: sticky; top: 20px; } }
</style>
