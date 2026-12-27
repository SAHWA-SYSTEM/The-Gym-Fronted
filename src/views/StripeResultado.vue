<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from 'vue-router';

type Tipo = 'pago-exitoso' | 'pago-cancelado' | 'stripe-regreso' | 'stripe-reintentar';

interface Contenido {
  titulo: string;
  texto: string;
  estado: 'ok' | 'aviso';
  accion: { texto: string; to: string };
}

const route = useRoute();

// Páginas de retorno configuradas en StripeGymController (success_url, cancel_url, return_url, refresh_url).
const CONTENIDO: Record<Tipo, Contenido> = {
  'pago-exitoso': {
    titulo: 'Pago recibido',
    texto: 'Stripe procesó tu pago correctamente. El gimnasio lo verá reflejado en unos momentos; ya puedes cerrar esta ventana.',
    estado: 'ok',
    accion: { texto: 'Ir al inicio', to: '/' },
  },
  'pago-cancelado': {
    titulo: 'Pago cancelado',
    texto: 'No se realizó ningún cargo. Si fue un error, pide en recepción un nuevo código QR de pago.',
    estado: 'aviso',
    accion: { texto: 'Ir al inicio', to: '/' },
  },
  'stripe-regreso': {
    titulo: 'Configuración de Stripe enviada',
    texto: 'Regresa a SAHWA: en Perfil → Cobro con tarjeta el estado se actualiza solo. Stripe puede tardar unos minutos en habilitar los cobros.',
    estado: 'ok',
    accion: { texto: 'Ir a mi panel', to: '/login' },
  },
  'stripe-reintentar': {
    titulo: 'El enlace de Stripe expiró',
    texto: 'Por seguridad, el enlace de configuración caducó. Vuelve a Perfil → Cobro con tarjeta y presiona "Continuar registro en Stripe" para generar uno nuevo.',
    estado: 'aviso',
    accion: { texto: 'Ir a mi panel', to: '/login' },
  },
};

const contenido = computed<Contenido>(() => CONTENIDO[(route.meta.stripeResultado as Tipo) ?? 'pago-exitoso']);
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
  border: 1px solid color-mix(in srgb, var(--ff-danger) 18%, transparent);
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
  transition: background 0.2s ease, transform 0.2s ease;
}
.boton:hover { background: var(--ff-tono-coral); transform: translateY(-1px); }
.boton:focus-visible { outline: 2px solid var(--ff-danger); outline-offset: 3px; }

@media (prefers-reduced-motion: reduce) {
  .boton { transition: none; }
  .boton:hover { transform: none; }
}
</style>
