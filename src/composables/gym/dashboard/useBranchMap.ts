// Dirección y mapa de Google de la sucursal (coordenadas guardadas o dirección).
import { computed, type Ref } from 'vue';

export interface BranchLocation {
  branchName: string;
  street: string;
  number: string;
  interior?: string;
  neighborhood: string;
  city: string;
  state: string;
  zip: string;
  lat: number | string | null;
  lng: number | string | null;
}

export const emptyLocation = (): BranchLocation => ({
  branchName: '', street: '', number: '', interior: '', neighborhood: '', city: '', state: '', zip: '', lat: null, lng: null,
});

/** Convierte la sede que devuelve /api/gym/identidad-visual en una ubicación. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const locationFromSede = (sede: any, fallbackName: string): BranchLocation => ({
  branchName: String(sede?.nombre || fallbackName),
  street: String(sede?.calle || ''),
  number: String(sede?.numero_ext || ''),
  interior: String(sede?.numero_int || ''),
  neighborhood: String(sede?.colonia || ''),
  city: String(sede?.municipio || ''),
  state: String(sede?.entidad || ''),
  zip: String(sede?.codigo_postal || ''),
  lat: sede?.latitud ?? null,
  lng: sede?.longitud ?? null,
});

const toNumber = (value: number | string | null) => (value === null || value === '' ? NaN : Number(value));

export function useBranchMap(location: Ref<BranchLocation>) {
  const coords = computed(() => ({ lat: toNumber(location.value.lat), lng: toNumber(location.value.lng) }));
  const validCoords = computed(() => {
    const { lat, lng } = coords.value;
    return Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && !(lat === 0 && lng === 0);
  });
  const street = computed(() => [
    location.value.street,
    location.value.number && `#${location.value.number}`,
    location.value.interior && `Int. ${location.value.interior}`,
  ].filter(Boolean).join(' '));
  const cityLine = computed(() => [location.value.city, location.value.state].filter(Boolean).join(', '));
  const fullAddress = computed(() => [street.value, location.value.neighborhood, location.value.city, location.value.state, location.value.zip, 'México']
    .filter(Boolean).join(', '));
  const query = computed(() => {
    if (validCoords.value) return `${coords.value.lat},${coords.value.lng}`;
    return location.value.city || location.value.street ? fullAddress.value : '';
  });
  const hasLocation = computed(() => !!query.value);
  const coordsText = computed(() => (validCoords.value ? `${coords.value.lat.toFixed(6)}, ${coords.value.lng.toFixed(6)}` : ''));
  const embedUrl = computed(() => (query.value ? `https://maps.google.com/maps?q=${encodeURIComponent(query.value)}&z=16&output=embed` : ''));
  const directionsUrl = computed(() => (query.value ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query.value)}` : ''));

  return { street, cityLine, fullAddress, hasLocation, coordsText, embedUrl, directionsUrl };
}
