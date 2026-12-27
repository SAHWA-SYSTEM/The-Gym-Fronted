<script setup lang="ts">
// Estado vacío del panel del entrenador: ilustración SVG propia (trazo de la misma familia de iconos),
// un mensaje y un botón opcional hacia el siguiente paso.
import { RouterLink, type RouteLocationRaw } from 'vue-router'

defineProps<{ ilustracion: 'calendario' | 'todo-bien' | 'rutina' | 'socios'; titulo: string; texto?: string; accion?: string; a?: RouteLocationRaw }>()
defineEmits<{ accion: [] }>()
</script>

<template>
  <div class="c-vacio">
    <svg class="c-vacio-ill c-ill" viewBox="0 0 120 96" aria-hidden="true">
      <ellipse cx="60" cy="86" rx="40" ry="5" class="piso" />
      <template v-if="ilustracion === 'calendario'">
        <rect x="26" y="18" width="68" height="60" rx="10" class="base" />
        <path d="M26 36h68M44 12v12M76 12v12" class="linea" />
        <path d="M42 50h8M56 50h8M70 50h8M42 62h8M56 62h8" class="tenue" />
        <circle cx="88" cy="70" r="13" class="acento-f" /><path d="M83 70h10" class="acento" />
      </template>
      <template v-else-if="ilustracion === 'todo-bien'">
        <circle cx="60" cy="46" r="30" class="base" />
        <path d="m46 47 10 10 19-21" class="ok" />
        <path d="M22 22l4 4M98 22l-4 4M60 6v6" class="tenue" />
      </template>
      <template v-else-if="ilustracion === 'rutina'">
        <path d="M30 48h60" class="linea" />
        <rect x="20" y="34" width="10" height="28" rx="3" class="base" /><rect x="90" y="34" width="10" height="28" rx="3" class="base" />
        <rect x="12" y="40" width="8" height="16" rx="2" class="base" /><rect x="100" y="40" width="8" height="16" rx="2" class="base" />
        <circle cx="60" cy="22" r="9" class="acento-f" /><path d="M60 18v8M56 22h8" class="acento" />
      </template>
      <template v-else>
        <circle cx="48" cy="34" r="12" class="base" /><path d="M26 74c0-13 10-22 22-22s22 9 22 22" class="base" />
        <circle cx="80" cy="40" r="9" class="tenue-f" /><path d="M66 74c1-10 7-17 14-17s14 7 15 17" class="tenue" />
      </template>
    </svg>
    <strong>{{ titulo }}</strong>
    <span v-if="texto">{{ texto }}</span>
    <RouterLink v-if="accion && a" class="c-btn sm soft" :to="a">{{ accion }}</RouterLink>
    <button v-else-if="accion" type="button" class="c-btn sm soft" @click="$emit('accion')">{{ accion }}</button>
  </div>
</template>

<style scoped>
.c-vacio { display: grid; justify-items: center; gap: var(--c-sp-2); padding: var(--c-sp-5) var(--c-sp-4); text-align: center; }
.c-vacio-ill { width: 120px; height: 96px; margin-bottom: var(--c-sp-1); fill: none; stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round; }
.c-vacio strong { color: var(--c-titulo); font-size: var(--c-fs-md); }
.c-vacio span { max-width: 34ch; color: var(--c-texto-3); font-size: var(--c-fs-sm); line-height: 1.45; }
.c-vacio .c-btn { margin-top: var(--c-sp-2); }
.piso { fill: var(--c-s3); stroke: none; }
.base { fill: var(--c-s3); stroke: var(--c-borde-fuerte); }
.linea { stroke: var(--c-borde-fuerte); }
.tenue { stroke: var(--c-borde); }
.tenue-f { fill: var(--c-s2); stroke: var(--c-borde); }
.acento { stroke: var(--c-acento); }
.acento-f { fill: color-mix(in srgb, var(--c-acento) 16%, transparent); stroke: var(--c-acento); }
.ok { stroke: var(--c-ok); stroke-width: 4; }
</style>
