<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { tx } from '@/composables/useUiLang';

type Tipo = 'pago-exitoso' | 'pago-cancelado' | 'stripe-regreso' | 'stripe-reintentar';

interface Contenido {
  titulo: string;
  texto: string;
  estado: 'ok' | 'aviso';
  accion: { texto: string; to: string };
}

const route = useRoute();

// Páginas a las que Stripe regresa a la persona (sahwa-backend: src/modulos/cobro-linea.ts).
const contenido = computed<Contenido>(() => {
  const panel = { texto: tx('Ir a mi panel', 'Go to my dashboard'), to: '/login' }, inicio = { texto: tx('Ir al inicio', 'Go to the home page'), to: '/' };
  switch (route.meta.stripeResultado as Tipo) {
    case 'pago-cancelado': return { titulo: tx('Pago cancelado', 'Payment cancelled'), texto: tx('No se hizo ningún cargo. Si fue un error, vuelve a abrir el enlace o pide otro código en recepción.', 'No charge was made. If this was a mistake, open the link again or ask for a new code at the front desk.'), estado: 'aviso', accion: inicio };
    case 'stripe-regreso': return { titulo: tx('Registro enviado a Stripe', 'Sent to Stripe'), texto: tx('Vuelve a tu perfil, en Cobro con tarjeta: el estado se actualiza solo. Stripe puede tardar unos minutos en revisar tus datos.', 'Go back to your profile, under Card payments: the status updates by itself. Stripe may take a few minutes to review your details.'), estado: 'ok', accion: panel };
    case 'stripe-reintentar': return { titulo: tx('El enlace de Stripe venció', 'The Stripe link expired'), texto: tx('Por seguridad dura pocos minutos. En tu perfil, en Cobro con tarjeta, toca Continuar registro en Stripe para abrir uno nuevo.', 'For security it only lasts a few minutes. In your profile, under Card payments, tap Continue Stripe onboarding to open a new one.'), estado: 'aviso', accion: panel };
    default: return { titulo: tx('Pago recibido', 'Payment received'), texto: tx('Gracias. Tu gimnasio lo verá en unos momentos; ya puedes cerrar esta ventana.', 'Thank you. Your gym will see it in a moment; you can close this window.'), estado: 'ok', accion: inicio };
  }
});
</script>

<template>
  <main class="stripe-resultado">
    <section class="tarjeta" role="status" aria-live="polite">
      <div class="icono" :class="contenido.estado" aria-hidden="true">
        <svg v-if="contenido.estado === 'ok'" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
        <svg v-else viewBox="0 0 24 24"><path d="M12 7v6M12 16.5v.5" /></svg>
      </div>
      <h1>{{ contenido.titulo }}</h1>
      <p>{{ contenido.texto }}</p>
      <router-link :to="contenido.accion.to" class="boton">{{ contenido.accion.texto }}</router-link>
    </section>
  </main>
</template>

<style scoped>
.stripe-resultado {
  min-height: 100vh;
  min-height: 100dvh;
  display: grid;
  place-items: center;
  padding: 24px;
  color: color-mix(in srgb, var(--ff-primary) 15%, #fff);
  background:
    radial-gradient(circle at 50% 0%, color-mix(in srgb, var(--ff-accent) 28%, transparent), transparent 60%),
    var(--ff-bg);
  font-family: var(--ff-font-body);
}

.tarjeta {
  width: 100%;
  max-width: 440px;
  padding: 36px 28px;
  text-align: center;
  border-radius: 20px;
  border: 1px solid var(--ui-border);
  background: color-mix(in srgb, var(--ff-surface) 86%, transparent);
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.45);
}

.icono {
  width: 64px;
  height: 64px;
  margin: 0 auto 20px;
  display: grid;
  place-items: center;
  border-radius: 50%;
}
.icono.ok { background: color-mix(in srgb, var(--ff-success) 14%, transparent); color: var(--ff-success); }
.icono.aviso { background: color-mix(in srgb, color-mix(in srgb, var(--ff-tono-naranja) 80%, #000) 14%, transparent); color: var(--ff-warning); }
.icono svg {
  width: 32px;
  height: 32px;
  fill: none;
  stroke: currentColor;
  stroke-width: 2.4;
  stroke-linecap: round;
  stroke-linejoin: round;
}

h1 {
  margin: 0 0 10px;
  font-size: clamp(1.35rem, 4vw, 1.6rem);
  font-weight: 700;
}

p {
  margin: 0 0 26px;
  line-height: 1.6;
  color: var(--ff-text-2);
}

.boton {
  display: inline-block;
  padding: 12px 26px;
  border-radius: 12px;
  font-weight: 600;
  color: var(--ui-on-primary, #0a0a0a);
  text-decoration: none;
  background: var(--ff-accent);
  transition: filter 0.2s ease, transform 0.2s ease;
}
.boton:hover { filter: brightness(1.08); transform: translateY(-1px); }
.boton:focus-visible { outline: 2px solid var(--ff-accent); outline-offset: 3px; }

@media (prefers-reduced-motion: reduce) {
  .boton { transition: none; }
  .boton:hover { transform: none; }
}
</style>
