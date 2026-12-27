// Imágenes de los paneles para la portada: en español y, para los demás idiomas, en inglés.
// Se generan con datos inventados: npm run ui:capturas -- --solo web-dueno,... (plan.json).
import { idioma } from '@/i18n/traducir';

const archivos = import.meta.glob<string>('../assets/portada/*/*.webp', { eager: true, query: '?url', import: 'default' });
export type Captura = 'dueno' | 'dueno-movil' | 'pos-movil' | 'coach-movil' | 'socio-movil' | 'pagos' | 'asistencia' | 'agenda' | 'pos' | 'ingresos' | 'avisos' | 'rutinas' | 'estadisticas';
export const captura = (n: Captura) => archivos[`../assets/portada/${idioma.value === 'es' ? 'es' : 'en'}/${n}.webp`] ?? '';
