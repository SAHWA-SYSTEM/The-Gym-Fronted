<script setup lang="ts">
import { computed, ref } from 'vue'
import { tx } from '@/composables/useUiLang'
import { useAparecer } from './useAparecer'

const el = ref<HTMLElement | null>(null)
const { visto } = useAparecer(el, 0.08)
const preguntas = computed(() => [
  [tx('¿Necesito instalar algo?', 'Do I need to install anything?'), tx('No. Se abre en el navegador de cualquier celular, tableta o computadora. Si lo prefieres, lo instalas como aplicación con un toque.', 'No. It opens in the browser on any phone, tablet or computer. If you prefer, install it as an app with one tap.')],
  [tx('¿Funciona en mi país?', 'Does it work in my country?'), tx('Sí. Al registrarte eliges tu país y SAHWA usa su moneda, su zona horaria y su formato de teléfono. Está en español, inglés, portugués y francés.', 'Yes. You choose your country when you register and SAHWA uses its currency, time zone and phone format. It is available in Spanish, English, Portuguese and French.')],
  [tx('¿Necesito un lector especial para la entrada?', 'Do I need a special reader at the door?'), tx('No. La cámara de un celular, una tableta o una computadora lee el QR de tus socios.', 'No. The camera on a phone, tablet or computer reads your members’ QR.')],
  [tx('¿Mi personal puede ver mis ingresos?', 'Can my staff see my income?'), tx('Solo quien tú decidas. Gerente, administrador, recepción y entrenador tienen cada uno sus permisos.', 'Only those you choose. Manager, administrator, front desk and trainer each have their own permissions.')],
  [tx('¿Qué recibe el socio?', 'What does the member get?'), tx('Su propia cuenta gratis, con su QR, sus pagos, sus clases, sus rutinas y su progreso.', 'Their own free account, with their QR, payments, classes, routines and progress.')],
  [tx('¿Qué pasa cuando termina la prueba?', 'What happens when the trial ends?'), tx('Son 7 días con todo incluido y sin tarjeta. Al terminar pasas al plan Básica o eliges otro.', 'You get 7 days with everything included and no card. After that you move to the Basic plan or choose another.')],
])
</script>

<template>
  <section id="preguntas" ref="el" class="ld-sec" :class="{ visto }">
    <div class="ld-wrap pre">
      <h2 class="ld-titulo ld-in">{{ tx('Preguntas frecuentes', 'Frequently asked questions') }}</h2>
      <div class="ld-in" style="--d: 1">
        <details v-for="[p, r] in preguntas" :key="p" name="preguntas">
          <summary>{{ p }}<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg></summary>
          <p>{{ r }}</p>
        </details>
      </div>
    </div>
  </section>
</template>

<style scoped>
.pre { display: grid; grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.2fr); gap: 32px clamp(32px, 6vw, 96px); interpolate-size: allow-keywords; }
details { border-top: 1px solid var(--ff-border-strong); }
details:last-child { border-bottom: 1px solid var(--ff-border-strong); }
summary { display: flex; align-items: center; justify-content: space-between; gap: 20px; min-height: 76px; padding: 16px 0; color: #fff; font-size: clamp(1.08rem, 1rem + 0.4vw, 1.3rem); font-weight: 600; letter-spacing: -0.015em; list-style: none; cursor: pointer; }
summary::-webkit-details-marker { display: none; }
summary svg { flex: none; width: 24px; height: 24px; transition: transform 0.35s var(--ld-ease); }
details[open] summary svg { transform: rotate(45deg); }
summary:focus-visible { outline: 3px solid var(--ff-primary); outline-offset: 4px; border-radius: 8px; }
details p { margin: 0; max-width: 60ch; padding: 0 44px 26px 0; color: var(--ff-text-2); line-height: 1.65; }
details::details-content { block-size: 0; overflow: hidden; transition: block-size 0.35s ease, content-visibility 0.35s allow-discrete; }
details[open]::details-content { block-size: auto; }
@media (max-width: 860px) { .pre { grid-template-columns: minmax(0, 1fr); } }
</style>
