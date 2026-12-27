<script setup lang="ts">
// Ubicación de la sucursal: datos de la dirección y Google Maps de solo lectura.
import { ref } from 'vue';
import DashPanel from './DashPanel.vue';
import type { DashInfoRow } from './dashTypes';

const expanded = ref(false);

defineProps<{
  title: string;
  branchName: string;
  rows: DashInfoRow[];
  embedUrl: string;
  directionsUrl: string;
  directionsLabel: string;
  emptyText: string;
  /** Cambia cuando cambia la sede para recargar el mapa. */
  frameKey: string | number;
  /** Textos del botón para agrandar el mapa; sin ellos no se muestra. */
  expandLabels?: [string, string];
}>();
</script>

<template>
  <DashPanel :title="title" :detalle="branchName" tag="section">
    <div class="map-caja"><div class="map-grid">
      <div class="details">
        <slot name="before" />
        <dl>
          <div v-for="row in rows" :key="row.label">
            <dt>{{ row.label }}</dt>
            <dd :class="{ mono: row.mono }">{{ row.value }}</dd>
          </div>
        </dl>
        <div class="actions">
          <a v-if="directionsUrl" class="go" :href="directionsUrl" target="_blank" rel="noopener noreferrer">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11l19-9-9 19-2-8-8-2z" /></svg>{{ directionsLabel }}
          </a>
          <slot name="actions" />
        </div>
      </div>
      <div class="frame" :class="{ expanded }">
        <iframe
          v-if="embedUrl"
          :key="frameKey"
          :src="embedUrl"
          :title="`${branchName} · Google Maps`"
          loading="lazy"
          allowfullscreen
          referrerpolicy="no-referrer-when-downgrade"
        ></iframe>
        <p v-else>{{ emptyText }}</p>
        <button
          v-if="expandLabels && embedUrl"
          type="button"
          class="expand"
          :aria-pressed="expanded"
          :title="expanded ? expandLabels[1] : expandLabels[0]"
          @click="expanded = !expanded"
        >{{ expanded ? '−' : '+' }}</button>
      </div>
    </div></div>
  </DashPanel>
</template>

<style scoped>
.map-caja { flex: 1; display: grid; container-type: inline-size; }
.map-grid { display: grid; grid-template-columns: minmax(240px, 340px) minmax(0, 1fr); gap: 18px; }
.details { display: flex; flex-direction: column; gap: 14px; min-width: 0; }
dl { display: flex; flex-direction: column; gap: 10px; margin: 0; }
dl > div { display: flex; flex-direction: column; gap: 2px; padding-bottom: 10px; border-bottom: 1px solid var(--db-line); }
dt { color: var(--db-muted); font-size: 0.8rem; }
dd { margin: 0; color: var(--db-title); font-size: 0.92rem; line-height: 1.4; overflow-wrap: anywhere; }
dd.mono { font-variant-numeric: tabular-nums; }
.actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: auto; }
.go {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  padding: 0 16px;
  border-radius: var(--db-radius-sm);
  background: var(--db-btn);
  color: var(--db-btn-ink);
  font-size: 0.84rem;
  font-weight: 600;
  text-decoration: none;
  transition: transform 0.2s var(--db-ease), filter 0.2s var(--db-ease);
}
.go:hover { transform: translateY(-1px); filter: brightness(1.08); }
.go:active { transform: scale(0.98); }
.go svg { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linejoin: round; }
.frame {
  position: relative;
  min-height: 260px;
  overflow: hidden;
  border: 1px solid var(--db-line);
  border-radius: var(--db-radius-sm);
  background: var(--db-hover);
}
.frame.expanded { min-height: min(560px, 70vh); }
.expand {
  position: absolute;
  top: 10px;
  right: 10px;
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  border: 1px solid var(--db-line-2);
  border-radius: 10px;
  background: color-mix(in srgb, color-mix(in srgb, var(--ui-bg) 55%, #000) 85%, transparent);
  color: var(--db-title);
  font-size: 1.2rem;
  font-weight: 700;
  cursor: pointer;
}
.expand:hover { border-color: var(--db-accent); }
.frame { transition: min-height 0.35s var(--db-ease); }
.frame iframe { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; filter: saturate(0.85); }
.frame p { display: grid; place-items: center; height: 100%; min-height: 260px; margin: 0; padding: 20px; color: var(--db-muted); font-size: 0.875rem; text-align: center; }
/* Según el espacio del panel, no de la pantalla: en media columna el mapa va debajo */
@container (max-width: 640px) {
  .map-grid { grid-template-columns: minmax(0, 1fr); grid-template-rows: auto minmax(0, 1fr); }
  .frame, .frame p { min-height: 200px; }
}
</style>
