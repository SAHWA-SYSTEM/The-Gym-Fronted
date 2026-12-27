<script setup lang="ts">
// Un solo registro con dos caminos: socio o gimnasio.
import { tx } from '@/composables/useUiLang';
</script>

<template>
  <nav class="cambio" :aria-label="tx('Tipo de registro', 'Type of sign-up')">
    <router-link :to="{ name: 'record' }">{{ tx('Soy socio', 'I am a member') }}</router-link>
    <router-link :to="{ name: 'registrar-gimnasio' }">{{ tx('Tengo un gimnasio', 'I have a gym') }}</router-link>
  </nav>
</template>

<style scoped>
.cambio { display: grid; grid-template-columns: 1fr 1fr; width: min(100%, 400px); padding: 4px; border: 1px solid var(--ff-border); border-radius: 15px; background: var(--ff-bg-raised); }
.cambio a { display: grid; place-items: center; min-height: 44px; padding: 0 12px; border-radius: 11px; color: var(--ff-text-2); font-size: 0.93rem; font-weight: 600; text-align: center; text-decoration: none; }
.cambio a:hover { color: var(--ff-text); }
.cambio a.router-link-active { color: var(--ff-on-primary); background: var(--ff-primary); }
.cambio a:focus-visible { outline: 2px solid var(--ff-primary); outline-offset: 2px; }
</style>
