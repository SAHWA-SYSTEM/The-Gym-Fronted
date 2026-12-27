<script setup lang="ts">
// Panel del inicio: título, detalle opcional y acciones a la derecha.
withDefaults(defineProps<{ title: string; detalle?: string; tag?: 'article' | 'section' }>(), { detalle: '', tag: 'article' });
</script>

<template>
  <component :is="tag" class="panel">
    <header class="panel-head">
      <div class="panel-titles">
        <h2>{{ title }}</h2>
        <p v-if="detalle">{{ detalle }}</p>
      </div>
      <div v-if="$slots.actions" class="panel-actions"><slot name="actions" /></div>
    </header>
    <div class="panel-body"><slot /></div>
  </component>
</template>

<style scoped>
.panel { display: flex; flex-direction: column; min-width: 0; padding: clamp(16px, 1.9vw, 24px); border: 1px solid var(--db-line); border-radius: var(--db-radius); background: var(--db-card); position: relative; background: radial-gradient(90% 130px at 0 0, color-mix(in srgb, var(--db-accent) 7%, transparent), transparent) var(--db-card); transition: border-color var(--ui-dur) var(--db-ease); }
.panel:hover { border-color: color-mix(in srgb, var(--db-accent) 34%, var(--db-line)); }
.panel-head { display: flex; align-items: center; justify-content: space-between; gap: 8px 14px; margin-bottom: 16px; }
.panel-titles { min-width: 0; }
.panel-titles h2 { margin: 0; color: var(--db-title); font-size: 1.25rem; font-weight: 600; line-height: 1.25; }
.panel-titles p { margin: 3px 0 0; color: var(--db-muted); font-size: 0.84rem; line-height: 1.4; }
.panel-actions { display: flex; flex: none; margin-block: -8px; align-items: center; gap: 8px; }
.panel-body { display: flex; flex: 1; flex-direction: column; min-width: 0; }
</style>
