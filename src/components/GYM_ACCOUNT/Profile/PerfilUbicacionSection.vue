<script setup lang="ts">
/**
 * Ubicación de la sede: dirección, Google Maps visible y el mapa Leaflet interno (useLocationPicker).
 * Expone showStoredPosition para que el perfil recoloque el pin al cargar o guardar.
 */
import { computed } from 'vue';
import { useLocationPicker } from '@/composables/gym/profile/useLocationPicker';
import { useAccountProfileTexto } from '@/composables/gym/profile/useAccountProfileTexto';
import type { PerfilForm, CamposValidados } from '@/composables/gym/profile/formPerfil';

type Tipo = 'success' | 'warning' | 'info' | 'error';
const props = defineProps<{ form: PerfilForm; lang: string; v: CamposValidados<'cp'> }>();
const emit = defineEmits<{ (e: 'notify', mensaje: string, tipo: Tipo): void }>();
const { t, tr, txt } = useAccountProfileTexto(() => props.lang);

const {
  googleMapUrl, googleMapsOpenUrl, mapContainer, mapLoading: mapCargando, searchText: direccionBusqueda,
  searching: buscandoDireccion, locating: obteniendoUbicacion, resolving: resolviendoDireccion,
  status: locationStatus, message: locationMessage, applyManualCoordinates: aplicarCoordenadasManuales,
  useMyLocation: usarMiUbicacion, searchAddress: buscarDireccion, showStoredPosition,
} = useLocationPicker(props.form, {
  lang: computed(() => props.lang), tx: txt, tr,
  notify: (m, tipo) => emit('notify', m, tipo),
  title: () => props.form.nombreGimnasio,
});

defineExpose({ showStoredPosition });
</script>

<template>
<section id="gym-location" class="settings-card">
  <header class="card-header card-header-actions">
    <div class="card-header-main">
      <div class="card-header-icon">
        <svg viewBox="0 0 24 24">
          <path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0z"/>
          <circle cx="12" cy="10" r="3"/>
        </svg>
      </div>
      <div>
        <span class="card-eyebrow">{{ tr('locationEyebrow', 'UBICACIÓN') }}</span>
        <h2>{{ t('sectionGeographicLocation') }}</h2>
        <p>{{ tr('locationDescription', 'Define la dirección y posición exacta de tu gimnasio.') }}</p>
      </div>
    </div>

    <button
      type="button"
      class="location-button"
      :disabled="obteniendoUbicacion"
      @click="usarMiUbicacion"
    >
      <span v-if="obteniendoUbicacion" class="map-spinner"></span>
      <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <circle cx="12" cy="12" r="3"/>
        <path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>
        <circle cx="12" cy="12" r="8"/>
      </svg>
      {{ obteniendoUbicacion
        ? tr('btnLocating', 'Ubicando…')
        : tr('btnUseMyLocationShort', 'Usar mi ubicación')
      }}
    </button>
  </header>

  <p v-if="locationMessage" class="location-message" :class="locationStatus">
    <span class="location-dot"></span>
    {{ locationMessage }}
  </p>

  <div class="location-layout">
    <!-- CAMPOS DE DIRECCIÓN -->
    <div class="location-fields">
      <div class="form-grid">
        <div class="input-group">
          <label for="entidad">{{ t('labelState') }}</label>
          <input id="entidad" v-model="form.entidad" type="text" required />
        </div>
        <div class="input-group">
          <label for="municipio">{{ t('labelMunicipality') }}</label>
          <input id="municipio" v-model="form.municipio" type="text" required />
        </div>
        <div class="input-group">
          <label for="colonia">{{ t('labelNeighborhood') }}</label>
          <input id="colonia" v-model="form.colonia" type="text" />
        </div>
        <div class="input-group">
          <label for="cp">{{ t('labelPostalCode') }}</label>
          <input id="cp" v-model="form.cp" v-bind="v.bind('cp')" type="text" inputmode="numeric" maxlength="5" autocomplete="postal-code" required />
          <small v-if="v.error('cp')" class="lv-msg">{{ v.error('cp') }}</small>
        </div>
      </div>

      <div class="input-group">
        <label for="calle">{{ t('labelStreet') }}</label>
        <input id="calle" v-model="form.calle" type="text" required />
      </div>

      <div class="form-grid">
        <div class="input-group">
          <label for="numExt">{{ tr('labelExteriorNumber', 'Número exterior') }}</label>
          <input id="numExt" v-model="form.numExt" type="text" />
        </div>
        <div class="input-group">
          <label for="numInt">{{ tr('labelInteriorNumber', 'Número interior') }}</label>
          <input id="numInt" v-model="form.numInt" type="text" />
        </div>
      </div>

      <div class="input-group">
        <label for="otrasCalles">{{ tr('labelReferences', 'Referencias / entre calles') }}</label>
        <input id="otrasCalles" v-model="form.otrasCalles" type="text" />
      </div>
    </div>

    <!-- MAPA -->
    <div class="map-column">
      <div class="address-search">
        <label>{{ tr('searchAddressLabel', 'Buscar dirección en el mapa') }}</label>
        <div class="address-search-row">
          <input
            v-model="direccionBusqueda"
            type="text"
            class="plain-input"
            :placeholder="tr('searchAddressPlaceholder', 'Ej. Av. Universidad 420, Ciudad Valles')"
            @keyup.enter.prevent="buscarDireccion"
          />
          <button type="button" :disabled="buscandoDireccion" @click="buscarDireccion">
            <span v-if="buscandoDireccion" class="map-spinner"></span>
            <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="11" cy="11" r="7"/>
              <path d="m20 20-3.5-3.5"/>
            </svg>
            {{ tr('searchBtn', 'Buscar') }}
          </button>
        </div>
      </div>

      <div class="map-topbar">
        <div>
          <strong>{{ tr('mapLocationTitle', 'Ubicación en el mapa') }}</strong>
          <span>{{ tr('mapLocationHint', 'Google Maps muestra la ubicación guardada; edita coordenadas o usa Buscar para ajustarla.') }}</span>
        </div>
        <span class="map-live-status" :class="{ busy: resolviendoDireccion }">
          <i></i>
          {{ resolviendoDireccion
            ? tr('mapResolving', 'Obteniendo dirección…')
            : tr('mapInteractive', 'Interactivo') }}
        </span>
      </div>

      <div class="map-stage">
        <!-- Google Maps: la búsqueda se actualiza al cargar/cambiar la sede. -->
        <iframe v-if="googleMapUrl" :key="googleMapUrl" class="google-map-embed" :src="googleMapUrl" title="Ubicación real del gimnasio en Google Maps" loading="lazy" referrerpolicy="no-referrer-when-downgrade" allowfullscreen></iframe>
        <div v-else class="google-map-empty">{{ txt('Registra la dirección o las coordenadas de la sede para ver el mapa.', 'Enter the branch address or coordinates to display the map.') }}</div>
        <!-- El mapa técnico de Leaflet permanece oculto para conservar la geocodificación, GPS y guardado existentes. -->
        <div ref="mapContainer" class="leaflet-map leaflet-map-internal" aria-hidden="true"></div>

        <a v-if="googleMapsOpenUrl" class="google-maps-link" :href="googleMapsOpenUrl" target="_blank" rel="noopener noreferrer">{{ txt('Abrir en Google Maps', 'Open in Google Maps') }}</a>
        <div v-if="mapCargando && !googleMapUrl" class="map-loading">
          <span class="map-spinner"></span>
          {{ tr('mapLoading', 'Cargando mapa…') }}
        </div>
      </div>

      <div class="coordinates-grid">
        <label class="coord-field">
          <span>LAT</span>
          <input
            v-model="form.latitud"
            type="text"
            inputmode="decimal"
            @keyup.enter.prevent="aplicarCoordenadasManuales"
            @blur="aplicarCoordenadasManuales"
          />
        </label>
        <label class="coord-field">
          <span>LNG</span>
          <input
            v-model="form.longitud"
            type="text"
            inputmode="decimal"
            @keyup.enter.prevent="aplicarCoordenadasManuales"
            @blur="aplicarCoordenadasManuales"
          />
        </label>
      </div>
    </div>
  </div>
</section>
</template>

<style scoped src="../../GYM/Profile/profile-kit-comun.css"></style>
<style scoped src="../../GYM/Profile/profile-kit-form.css"></style>

<style scoped>
.google-map-embed {position:absolute;inset:0;width:100%;height:100%;border:0;border-radius:inherit;z-index:1;background:var(--ui-bg)}
.google-map-empty {position:absolute;inset:0;display:grid;place-items:center;padding:24px;text-align:center;color:var(--ui-muted);z-index:1}
.leaflet-map-internal {position:absolute!important;inset:0;visibility:hidden!important;pointer-events:none!important}
.google-maps-link {position:absolute;bottom:12px;right:12px;z-index:3;padding:9px 13px;border-radius:8px;background:var(--ui-primary);color: var(--ui-on-primary, var(--color-texto-botones, #0a0a0a));text-decoration:none;font-size:0.75rem;font-weight:700}
.card-header > div:last-child,
.card-header-main > div:last-child { min-width: 0; }
.card-header-actions {
  justify-content: space-between;
  gap: 18px;
}
.card-header-main {
  min-width: 0;
  display: flex;
  align-items: flex-start;
  gap: 14px;
}
.input-group label,
.field-heading label,
.address-search label {
  color: var(--text);
  font-size: 0.7812rem;
  font-weight: 600;
  line-height: 1.2;
}
.input-group > input,
.input-group > textarea,
.plain-input {
  width: 100%;
  min-width: 0;
  color: var(--text);
  background: var(--field);
  border: 1px solid var(--line-strong);
  border-radius: 11px;
  outline: none;
  transition: border-color 0.2s, box-shadow 0.2s, background 0.2s;
}
.input-group > input,
.plain-input { height: 46px; padding: 0 14px; font-size: 0.875rem; }
.input-group > input:hover,
.input-group > textarea:hover,
.plain-input:hover { border-color: rgba(255, 255, 255, 0.25); }
.input-group > input:focus,
.input-group > textarea:focus,
.plain-input:focus {
  background: var(--field);
  border-color: var(--accent);
  box-shadow: 0 0 0 3px var(--accent-soft);
}
.input-group > input::placeholder,
.input-group > textarea::placeholder,
.plain-input::placeholder { color: var(--muted2); }
.location-button {
  height: 40px;
  padding: 0 14px;
  display: flex;
  align-items: center;
  gap: 8px;
  flex: none;
  color: var(--accent);
  white-space: nowrap;
  cursor: pointer;
  background: var(--accent-soft);
  border: 1px solid var(--accent-border);
  border-radius: 10px;
  font-size: 0.75rem;
  font-weight: 700;
}
.location-button svg { width: 16px; height: 16px; }
.location-button:disabled { cursor: wait; opacity: 0.65; }
.location-message {
  margin: 0 0 20px;
  padding: 10px 13px;
  display: flex;
  align-items: center;
  gap: 9px;
  color: var(--muted);
  background: rgba(255, 255, 255, 0.025);
  border: 1px solid var(--line);
  border-radius: 10px;
  font-size: 0.75rem;
  line-height: 1.45;
}
.location-dot { width: 7px; height: 7px; flex: none; background: var(--ui-success); border-radius: 50%; }
.location-message.partial .location-dot { background: var(--ui-warning); }
.location-message.error .location-dot { background: var(--ui-danger); }
.location-layout {
  display: grid;
  grid-template-columns: minmax(0, 0.85fr) minmax(0, 1.15fr);
  gap: 22px;
  align-items: start;
}
.location-fields { min-width: 0; display: flex; flex-direction: column; gap: 16px; }
.map-column {
  min-width: 0;
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  background: rgba(255, 255, 255, 0.02);
  border: 1px solid var(--line);
  border-radius: 14px;
}
.address-search { display: flex; flex-direction: column; gap: 8px; }
.address-search-row { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 8px; }
.address-search-row .plain-input { height: 44px; }
.address-search-row button {
  height: 44px;
  padding: 0 15px;
  display: flex;
  align-items: center;
  gap: 7px;
  color: var(--color-texto-botones, #0a0a0a);
  cursor: pointer;
  background: var(--color-botones, var(--accent));
  border: 0;
  border-radius: 10px;
  font-size: 0.75rem;
  font-weight: 700;
}
.address-search-row button:disabled { cursor: wait; opacity: 0.7; }
.address-search-row button svg { width: 15px; height: 15px; }
.map-topbar {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}
.map-topbar > div { min-width: 0; display: flex; flex-direction: column; gap: 3px; }
.map-topbar strong { color: var(--text); font-size: 0.8125rem; }
.map-topbar span { color: var(--muted2); font-size: 0.7188rem; }
.map-topbar .map-live-status {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--ui-success);
  font-weight: 600;
}
.map-live-status i {
  width: 7px;
  height: 7px;
  background: currentColor;
  border-radius: 50%;
  box-shadow: 0 0 6px currentColor;
}
.map-topbar .map-live-status.busy { color: var(--ui-warning); }
.map-stage { position: relative; min-width: 0; height: 380px; min-height: 380px; overflow: hidden; border-radius: 14px; background: var(--ui-bg); border: 1px solid rgba(255,255,255,.12); }
.leaflet-map {
  width: 100%;
  height: 380px;
  overflow: hidden;
  background: var(--ui-bg);
  border-radius: 12px;
  z-index: 1;
}
.map-loading {
  position: absolute;
  inset: 0;
  z-index: 6;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  color: var(--muted);
  background: var(--ui-bg);
  border-radius: 12px;
  font-size: 0.7812rem;
}
.coordinates-grid { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 8px; }
.coord-field {
  height: 40px;
  min-width: 0;
  padding: 0 11px;
  display: flex;
  align-items: center;
  gap: 10px;
  background: rgba(255, 255, 255, 0.025);
  border: 1px solid var(--line);
  border-radius: 9px;
  cursor: text;
  transition: border-color 0.2s;
}
.coord-field:focus-within { border-color: var(--accent); }
.coord-field span { color: var(--muted2); font-size: 0.625rem; font-weight: 800; letter-spacing: 0.5px; }
.coord-field input {
  width: 100%;
  min-width: 0;
  color: var(--text);
  font-family: var(--ff-font-mono);
  font-size: 0.7812rem;
  background: transparent;
  border: 0;
  outline: none;
}
.map-spinner {
  width: 14px;
  height: 14px;
  display: inline-block;
  flex: none;
  border: 2px solid rgba(255, 255, 255, 0.25);
  border-top-color: currentColor;
  border-radius: 50%;
  animation: map-spin 0.8s linear infinite;
}
@media (max-width: 1180px) {
.settings-card { padding: 24px; }
.location-layout { grid-template-columns: minmax(0, 1fr); }
}
@media (max-width: 900px) {
.form-grid,
  .security-grid { grid-template-columns: minmax(0, 1fr); }
}
@media (max-width: 650px) {
.settings-card { padding: 20px 14px; border-radius: 16px; }
.card-header { margin-bottom: 20px; }
.card-header-actions { flex-direction: column; align-items: stretch; }
.card-header-main { gap: 12px; }
.location-button { align-self: stretch; justify-content: center; }
.add-amenity-row,
  .address-search-row { grid-template-columns: minmax(0, 1fr); }
.btn-add-amenity,
  .address-search-row button { justify-content: center; }
.map-column { padding: 10px; }
.map-topbar { flex-direction: column; }
.leaflet-map { height: 300px; }
.map-stage { height: 300px; min-height: 300px; }
}
@media (max-width: 380px) {
.settings-card { padding: 18px 12px; }
}
@media (max-width: 899px) {
.settings-card { scroll-margin-bottom: calc(var(--ff-bottom-clear, 0px) + 80px); }
}
@media (prefers-reduced-motion: reduce) {
*, *::before, *::after {
    scroll-behavior: auto !important;
    transition: none !important;
    animation-duration: 0.01ms !important;
  }
}
@keyframes map-spin { to { transform: rotate(360deg); } }
</style>
