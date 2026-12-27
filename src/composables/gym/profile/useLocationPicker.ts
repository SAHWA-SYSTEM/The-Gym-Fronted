// Ubicación de la sede en el perfil: mapa Leaflet con pin arrastrable, búsqueda y
// geocodificación inversa (Nominatim), «usar mi ubicación» y vista de Google Maps.
// Escribe directamente en los campos de dirección del formulario que recibe.
import { computed, onMounted, onUnmounted, ref, watch, type Ref } from 'vue';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

export interface PickerForm {
  calle: string;
  numExt: string;
  colonia: string;
  municipio: string;
  entidad: string;
  cp: string;
  latitud: string;
  longitud: string;
  mapZoomLevel: number;
}

type Notify = (message: string, type: 'success' | 'warning' | 'info' | 'error') => void;
type MapStyle = 'calles' | 'satelite';
export type LocationStatus = 'idle' | 'ok' | 'partial' | 'error';

interface Options {
  lang: Ref<string>;
  tx: (es: string, en: string) => string;
  tr: (key: string, fallback: string) => string;
  notify: Notify;
  /** Título del popup del pin (nombre del gimnasio). */
  title: () => string;
}

const TILE_LAYERS: Record<MapStyle, { url: string; attribution: string; maxZoom: number; subdomains?: string }> = {
  calles: { url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', attribution: '&copy; OpenStreetMap contributors', subdomains: 'abc', maxZoom: 19 },
  satelite: { url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', attribution: 'Tiles &copy; Esri', maxZoom: 19 },
};

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));

export function useLocationPicker(form: PickerForm, { lang, tx, tr, notify, title }: Options) {
  /* ---------- Google Maps (vista visible) ---------- */
  // Primero las coordenadas guardadas; si no hay, la dirección registrada (nunca una sede inventada).
  const googleQuery = computed(() => {
    const lat = Number(form.latitud);
    const lng = Number(form.longitud);
    if (String(form.latitud).trim() && String(form.longitud).trim() && Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) return `${lat},${lng}`;
    return [form.calle, form.numExt, form.colonia, form.municipio, form.entidad, form.cp, 'México'].map((x) => String(x || '').trim()).filter(Boolean).join(', ');
  });
  const googleMapUrl = computed(() => (googleQuery.value ? `https://www.google.com/maps?q=${encodeURIComponent(googleQuery.value)}&output=embed` : ''));
  const googleMapsOpenUrl = computed(() => (googleQuery.value ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(googleQuery.value)}` : ''));

  /* ---------- Estado ---------- */
  const mapContainer = ref<HTMLElement | null>(null);
  const mapLoading = ref(true);
  const searchText = ref('');
  const searching = ref(false);
  const locating = ref(false);
  const resolving = ref(false);
  const status = ref<LocationStatus>('idle');
  const message = ref('');
  const mapStyle = ref<MapStyle>('calles');

  let map: L.Map | null = null;
  let marker: L.Marker | null = null;
  let accuracyCircle: L.Circle | null = null;
  let baseLayer: L.TileLayer | null = null;
  let resizeObserver: ResizeObserver | null = null;
  let geocodeTimer: ReturnType<typeof setTimeout> | null = null;
  let geocodeToken = 0;

  const onWindowResize = () => map?.invalidateSize();

  const applyBaseLayer = () => {
    if (!map) return;
    if (baseLayer) map.removeLayer(baseLayer);
    const cfg = TILE_LAYERS[mapStyle.value];
    baseLayer = L.tileLayer(cfg.url, { attribution: cfg.attribution, maxZoom: cfg.maxZoom, ...(cfg.subdomains ? { subdomains: cfg.subdomains } : {}) }).addTo(map);
    baseLayer.bringToBack();
  };
  const setMapStyle = (id: MapStyle) => {
    if (mapStyle.value === id) return;
    mapStyle.value = id;
    applyBaseLayer();
  };

  const updatePopup = (open = false) => {
    if (!marker) return;
    const line = [form.calle && `${form.calle}${form.numExt ? ` #${form.numExt}` : ''}`, form.colonia].filter(Boolean).join(', ');
    const html = `<strong>${escapeHtml(title())}</strong>${line ? `<br>${escapeHtml(line)}` : ''}`;
    if (marker.getPopup()) marker.setPopupContent(html);
    else marker.bindPopup(html);
    if (open) marker.openPopup();
  };
  watch(() => [title(), form.calle, form.numExt, form.colonia], () => updatePopup());

  const clearAccuracy = () => {
    accuracyCircle?.remove();
    accuracyCircle = null;
  };
  const drawAccuracy = (lat: number, lng: number, radius: number) => {
    clearAccuracy();
    if (!map || !radius) return;
    accuracyCircle = L.circle([lat, lng], { radius, color: '#60a5fa', weight: 1, fillColor: '#3b82f6', fillOpacity: 0.12 }).addTo(map);
  };

  /* ---------- Geocodificación inversa ---------- */
  const reverseGeocode = async (lat: number, lng: number): Promise<Exclude<LocationStatus, 'idle'> | null> => {
    const token = ++geocodeToken;
    resolving.value = true;
    try {
      const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&zoom=18&accept-language=${lang.value === 'en' ? 'en' : 'es'}&lat=${lat}&lon=${lng}`;
      const response = await fetch(url, { headers: { Accept: 'application/json' } });
      if (!response.ok) throw new Error('Reverse geocoding error');
      const data = await response.json();
      if (token !== geocodeToken) return null;
      const a: Record<string, string> = data.address || {};
      form.entidad = a.state || a.region || a.state_district || form.entidad;
      form.municipio = a.municipality || a.city_district || a.city || a.town || a.village || a.county || form.municipio;
      form.colonia = a.neighbourhood || a.suburb || a.quarter || a.hamlet || '';
      form.calle = a.road || a.pedestrian || a.footway || a.path || '';
      form.cp = a.postcode || '';
      form.numExt = a.house_number || '';
      return form.entidad && form.municipio && form.colonia && form.calle && form.cp ? 'ok' : 'partial';
    } catch {
      return token === geocodeToken ? 'error' : null;
    } finally {
      if (token === geocodeToken) resolving.value = false;
    }
  };

  const resolveAddress = async (lat: number, lng: number, accuracy = 0) => {
    const result = await reverseGeocode(lat, lng);
    if (result === null) return;
    status.value = result;
    let text = result === 'ok'
      ? tx('Dirección completada. Verifica los datos.', 'Address completed. Please verify the details.')
      : result === 'partial'
        ? tx('Dirección incompleta: revisa los campos vacíos.', 'Incomplete address: check any empty fields.')
        : tx('No se pudo obtener la dirección. Captúrala manualmente.', 'Could not retrieve the address. Enter it manually.');
    if (accuracy > 100) text += tx(` Precisión ±${Math.round(accuracy)} m: ajusta el pin si es necesario.`, ` Accuracy ±${Math.round(accuracy)} m: adjust the pin if needed.`);
    message.value = text;
    updatePopup(true);
  };

  /** Fija coordenadas desde el mapa y completa la dirección (con pausa para no saturar Nominatim). */
  const saveCoordinates = (lat: number, lng: number) => {
    form.latitud = lat.toFixed(6);
    form.longitud = lng.toFixed(6);
    marker?.setLatLng([lat, lng]);
    clearAccuracy();
    if (geocodeTimer) clearTimeout(geocodeTimer);
    geocodeTimer = setTimeout(() => resolveAddress(lat, lng), 500);
  };

  /** Coordenadas escritas a mano; solo actúa si cambiaron (un blur no sobrescribe la dirección). */
  const applyManualCoordinates = () => {
    const lat = parseFloat(form.latitud);
    const lng = parseFloat(form.longitud);
    if (Number.isNaN(lat) || Number.isNaN(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
      notify(tr('toastInvalidCoords', 'Coordenadas inválidas'), 'warning');
      return;
    }
    const current = marker?.getLatLng();
    if (current && Math.abs(current.lat - lat) < 1e-6 && Math.abs(current.lng - lng) < 1e-6) return;
    map?.setView([lat, lng], Math.max(form.mapZoomLevel, 16));
    saveCoordinates(lat, lng);
  };

  /** Mueve el pin a las coordenadas cargadas del servidor (sin geocodificar). */
  const showStoredPosition = () => {
    const lat = Number(form.latitud);
    const lng = Number(form.longitud);
    if (!form.latitud || !form.longitud || !Number.isFinite(lat) || !Number.isFinite(lng)) return;
    marker?.setLatLng([lat, lng]);
    map?.setView([lat, lng], form.mapZoomLevel);
    updatePopup(true);
  };

  const centerOnBranch = () => {
    if (!map || !marker) return;
    map.setView(marker.getLatLng(), Math.max(form.mapZoomLevel, 16));
    marker.openPopup();
  };
  const zoomIn = () => map?.zoomIn();
  const zoomOut = () => map?.zoomOut();

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      status.value = 'error';
      message.value = tx('Tu navegador no soporta geolocalización.', 'Your browser does not support geolocation.');
      notify(tr('toastGeoNotSupported', 'Tu navegador no soporta geolocalización'), 'warning');
      return;
    }
    locating.value = true;
    status.value = 'idle';
    message.value = '';
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude, accuracy } = pos.coords;
        map?.setView([latitude, longitude], accuracy > 500 ? 15 : 17);
        marker?.setLatLng([latitude, longitude]);
        form.latitud = latitude.toFixed(6);
        form.longitud = longitude.toFixed(6);
        drawAccuracy(latitude, longitude, accuracy);
        locating.value = false;
        await resolveAddress(latitude, longitude, accuracy);
        notify(tr('toastLocationUpdated', 'Ubicación detectada'), 'success');
      },
      (err) => {
        locating.value = false;
        status.value = 'error';
        message.value = err.code === err.PERMISSION_DENIED
          ? tx('Permiso de ubicación denegado. Actívalo en el navegador o marca el punto en el mapa.', 'Location permission denied. Enable it in the browser or place the pin on the map.')
          : tx('No se pudo obtener tu ubicación. Búscala o márcala en el mapa.', 'Could not retrieve your location. Search for it or place the pin on the map.');
        notify(tr('toastGeoDenied', 'No se pudo obtener tu ubicación'), 'warning');
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  };

  const searchAddress = async () => {
    const query = searchText.value.trim();
    if (!query) return;
    searching.value = true;
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=mx&q=${encodeURIComponent(query)}`;
      const results = await (await fetch(url, { headers: { Accept: 'application/json' } })).json();
      if (results?.length) {
        const lat = parseFloat(results[0].lat);
        const lng = parseFloat(results[0].lon);
        map?.setView([lat, lng], 17);
        saveCoordinates(lat, lng);
      } else {
        notify(tr('toastAddressNotFound', 'No se encontró esa dirección'), 'warning');
      }
    } catch {
      notify(tr('toastAddressSearchError', 'No se pudo buscar la dirección'), 'warning');
    } finally {
      searching.value = false;
    }
  };

  /* ---------- Ciclo de vida del mapa ---------- */
  const initMap = () => {
    if (!mapContainer.value) return;
    const lat = Number(form.latitud) || 0;
    const lng = Number(form.longitud) || 0;
    map = L.map(mapContainer.value, { center: [lat, lng], zoom: form.mapZoomLevel, zoomControl: false, attributionControl: false });
    L.control.attribution({ position: 'bottomleft', prefix: false }).addTo(map);
    applyBaseLayer();
    const icon = L.divIcon({
      className: 'gym-pin',
      html: '<span class="gym-pin-body"><span class="gym-pin-dot"></span></span>',
      iconSize: [36, 42],
      iconAnchor: [18, 40],
      popupAnchor: [0, -38],
    });
    marker = L.marker([lat, lng], { draggable: true, icon }).addTo(map);
    updatePopup(true);
    marker.on('dragend', () => {
      const pos = marker!.getLatLng();
      saveCoordinates(pos.lat, pos.lng);
    });
    map.on('click', (e: L.LeafletMouseEvent) => saveCoordinates(e.latlng.lat, e.latlng.lng));
    map.on('zoomend', () => { form.mapZoomLevel = map!.getZoom(); });
    requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(() => {
      map?.invalidateSize();
      mapLoading.value = false;
    }, 250)));
    if ('ResizeObserver' in window) {
      resizeObserver = new ResizeObserver(() => map?.invalidateSize());
      resizeObserver.observe(mapContainer.value);
    }
    window.addEventListener('resize', onWindowResize);
  };

  onMounted(initMap);
  onUnmounted(() => {
    window.removeEventListener('resize', onWindowResize);
    if (geocodeTimer) clearTimeout(geocodeTimer);
    resizeObserver?.disconnect();
    resizeObserver = null;
    map?.remove();
    map = null;
  });

  return {
    googleMapUrl, googleMapsOpenUrl, mapContainer, mapLoading, searchText, searching, locating, resolving, status, message,
    mapStyle, setMapStyle, applyManualCoordinates, showStoredPosition, centerOnBranch, zoomIn, zoomOut, useMyLocation, searchAddress,
  };
}
