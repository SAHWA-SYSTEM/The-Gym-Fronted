// Fechas del gimnasio para la agenda de clases (ClassesBooking.vue y ClassCalendarModal.vue).
import { ahoraLocal } from '@/utils/region';
export const dayKeys = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
export const todayStart = () => { const d = ahoraLocal(); d.setHours(0, 0, 0, 0); return d; };
export const localIso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const parseIso = iso => { const [y, m, d] = String(iso).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); };
export const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
export const mondayOf = d => addDays(d, -((d.getDay() + 6) % 7));
export const jsDayToKey = day => dayKeys[(day + 6) % 7];
export const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
