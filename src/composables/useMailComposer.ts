// Utilidades compartidas por Correo individual (Mail.vue) y Envío masivo (BulkEmail.vue):
// plantillas, tono del saludo, firma con el gimnasio/sede y los datos de marca del gimnasio.
// Solo usa endpoints que el frontend ya consume (/api/auth/perfil, /api/gym/clientes).
import { reactive } from 'vue';
import { getActiveSedeId, getStoredBranches } from '@/utils/gymSession';

export type MailLang = 'es' | 'en' | string;
export interface MailTemplate { id: string; label: string; subject: string; body: string }
export type MailTone = 'none' | 'friendly' | 'formal' | 'important';

const API = String(import.meta.env.VITE_API_URL || '').replace(/\/+$/, '').replace(/\/api$/i, '');

export const getMailToken = (): string => {
  for (const storage of [sessionStorage, localStorage]) {
    for (const key of ['auth_token', 'token', 'access_token', 'gym_token', 'GYM_ACCOUNT_token', 'gymAccountToken']) {
      const value = storage.getItem(key);
      if (value) return value.replace(/^Bearer\s+/i, '');
    }
    for (const key of ['auth', 'user', 'session', 'gymAccount', 'gym_account']) {
      try {
        const data = JSON.parse(storage.getItem(key) || 'null');
        const value = data?.token || data?.access_token || data?.accessToken;
        if (value) return String(value).replace(/^Bearer\s+/i, '');
      } catch { /* entrada sin JSON */ }
    }
  }
  return '';
};

const escapeHtml = (value: string): string =>
  value.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));

/* ---------- Plantillas ---------- */
export const buildTemplates = (lang: MailLang): MailTemplate[] => lang === 'en'
  ? [
      { id: 'payment', label: 'Payment reminder', subject: 'Payment reminder', body: '<p>This is a friendly reminder that your membership payment is pending.</p><p>Stop by the front desk or pay online to keep enjoying your training without interruptions.</p>' },
      { id: 'promo', label: 'Promotion', subject: 'Special promotion this month', body: '<p>This month we have a <strong>special promotion</strong> on memberships.</p><ul><li>Valid until the end of the month</li><li>Ask at the front desk for details</li></ul><p>Don\'t miss it!</p>' },
      { id: 'schedule', label: 'Schedule change', subject: 'Schedule change notice', body: '<p>We want to let you know that our opening hours will change:</p><ul><li>Mon - Fri: 6:00 AM - 10:00 PM</li><li>Sat: 8:00 AM - 2:00 PM</li></ul><p>Thank you for your understanding.</p>' },
      { id: 'welcome', label: 'Welcome', subject: 'Welcome to the gym!', body: '<p>We are very happy to have you with us.</p><p>Remember you can check your membership, classes and routines from the app. If you have any questions, our team will be glad to help you at the front desk.</p><p>Let\'s get started!</p>' },
      { id: 'closure', label: 'Closure / maintenance', subject: 'Temporary closure notice', body: '<p>We inform you that the gym will be <strong>closed for maintenance</strong> on the following date:</p><ul><li>Date: [day and month]</li><li>Schedule: [hours]</li></ul><p>We apologize for the inconvenience and appreciate your patience.</p>' },
      { id: 'renewal', label: 'Renewal', subject: 'Your membership is about to expire', body: '<p>Your membership is about to expire. Renew it in time to keep your access active.</p><p>You can renew at the front desk or ask us about our current plans.</p>' },
      { id: 'classes', label: 'New class', subject: 'New class available', body: '<p>We have a <strong>new class</strong> in our weekly schedule.</p><p>Book your spot from the app; places are limited.</p>' },
    ]
  : [
      { id: 'payment', label: 'Recordatorio de pago', subject: 'Recordatorio de pago', body: '<p>Te recordamos que el pago de tu membresía está pendiente.</p><p>Pasa a recepción o realiza tu pago para seguir disfrutando de tu entrenamiento sin interrupciones.</p>' },
      { id: 'promo', label: 'Promoción', subject: 'Promoción especial de este mes', body: '<p>Este mes tenemos una <strong>promoción especial</strong> en membresías.</p><ul><li>Válida hasta fin de mes</li><li>Pregunta en recepción por los detalles</li></ul><p>¡No te la pierdas!</p>' },
      { id: 'schedule', label: 'Cambio de horario', subject: 'Aviso de cambio de horario', body: '<p>Te informamos que nuestro horario cambiará:</p><ul><li>Lun - Vie: 6:00 AM - 10:00 PM</li><li>Sáb: 8:00 AM - 2:00 PM</li></ul><p>Gracias por tu comprensión.</p>' },
      { id: 'welcome', label: 'Bienvenida', subject: '¡Bienvenido(a) al gimnasio!', body: '<p>Nos da mucho gusto tenerte con nosotros.</p><p>Recuerda que desde la app puedes consultar tu membresía, clases y rutinas. Si tienes dudas, nuestro equipo te ayudará con gusto en recepción.</p><p>¡A entrenar!</p>' },
      { id: 'closure', label: 'Cierre / mantenimiento', subject: 'Aviso de cierre temporal', body: '<p>Te informamos que el gimnasio permanecerá <strong>cerrado por mantenimiento</strong> en la siguiente fecha:</p><ul><li>Fecha: [día y mes]</li><li>Horario: [horas]</li></ul><p>Lamentamos las molestias y agradecemos tu paciencia.</p>' },
      { id: 'renewal', label: 'Renovación', subject: 'Tu membresía está por vencer', body: '<p>Tu membresía está próxima a vencer. Renuévala a tiempo para mantener tu acceso activo.</p><p>Puedes hacerlo en recepción o preguntarnos por los planes vigentes.</p>' },
      { id: 'classes', label: 'Nueva clase', subject: 'Nueva clase disponible', body: '<p>Agregamos una <strong>nueva clase</strong> a nuestro horario semanal.</p><p>Reserva tu lugar desde la app; los cupos son limitados.</p>' },
    ];

/* ---------- Tono del saludo y firma ---------- */
export const toneOptions = (lang: MailLang): { id: MailTone; label: string }[] => lang === 'en'
  ? [
      { id: 'none', label: 'No greeting' },
      { id: 'friendly', label: 'Friendly' },
      { id: 'formal', label: 'Formal' },
      { id: 'important', label: 'Important notice' },
    ]
  : [
      { id: 'none', label: 'Sin saludo' },
      { id: 'friendly', label: 'Amigable' },
      { id: 'formal', label: 'Formal' },
      { id: 'important', label: 'Aviso importante' },
    ];

export const greetingHtml = (tone: MailTone, lang: MailLang): string => {
  const en = lang === 'en';
  switch (tone) {
    case 'friendly': return `<p>${en ? 'Hi there!' : '¡Hola!'}</p>`;
    case 'formal': return `<p>${en ? 'Dear member,' : 'Estimado(a) miembro:'}</p>`;
    case 'important': return `<p><strong>${en ? 'Important notice:' : 'Aviso importante:'}</strong></p>`;
    default: return '';
  }
};

export interface GymBrand { nombre: string; logo: string; sede: string }

export const signatureHtml = (brand: GymBrand, lang: MailLang): string => {
  const team = lang === 'en' ? `The ${brand.nombre || 'gym'} team` : `Equipo ${brand.nombre || 'del gimnasio'}`;
  const sede = brand.sede ? `<br><span style="color:#6b7280;">${escapeHtml(brand.sede)}</span>` : '';
  return `<p style="margin-top:18px;">${lang === 'en' ? 'Best regards,' : 'Saludos,'}<br><strong>${escapeHtml(team)}</strong>${sede}</p>`;
};

/** Mensaje final: saludo + cuerpo + firma (lo que se envía y lo que muestra la vista previa). */
export const composeMessage = (body: string, opts: { tone: MailTone; signature: boolean; brand: GymBrand; lang: MailLang }): string =>
  `${greetingHtml(opts.tone, opts.lang)}${body}${opts.signature ? signatureHtml(opts.brand, opts.lang) : ''}`;

/* ---------- Marca del gimnasio (nombre, logo y sede actual) ---------- */
const brand = reactive<GymBrand>({ nombre: '', logo: '', sede: '' });
let brandLoaded = false;

const activeBranchName = (): string => {
  const id = getActiveSedeId();
  const match = getStoredBranches().find(b => b.ID_Sede === id);
  return String(match?.Sede_Colonia || localStorage.getItem('GYM_ACCOUNT-selected-gym') || '').trim();
};

export const useGymBrand = () => {
  brand.sede = activeBranchName();
  if (!brandLoaded && API) {
    brandLoaded = true;
    const token = getMailToken();
    if (token) {
      fetch(`${API}/api/auth/perfil`, { headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' } })
        .then(r => (r.ok ? r.json() : null))
        .then((data) => {
          if (!data) return;
          const gym = data.gimnasio || data.usuario || data;
          brand.nombre = String(gym.nombre || gym.Nombre_Gym || data.nombre || data.Nombre_Gym || '').trim();
          brand.logo = String(gym.logo_url || gym.logo || gym.Img_Logo || data.logo_url || data.logo || data.Img_Logo || '').trim();
        })
        .catch(() => { brandLoaded = false; });
    } else {
      brandLoaded = false;
    }
  }
  return brand;
};

/* ---------- Grupos de destinatarios (clientes de la sede activa) ---------- */
export interface RecipientGroup { id: string; label: string; emails: string[] }
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const loadRecipientGroups = async (lang: MailLang): Promise<RecipientGroup[]> => {
  const token = getMailToken();
  const sedeId = getActiveSedeId();
  if (!API || !token || !sedeId) return [];
  const response = await fetch(`${API}/api/gym/clientes?sede_id=${sedeId}`, {
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
  });
  if (!response.ok) return [];
  const body = await response.json().catch(() => null);
  const rows: Record<string, unknown>[] = Array.isArray(body) ? body : (Array.isArray(body?.data) ? body.data : []);
  const clients = rows
    .map(row => ({
      email: String(row.Correo_Electronico || row.email || '').trim().toLowerCase(),
      status: String(row.Estatus || row.status || ''),
    }))
    .filter(c => EMAIL_RE.test(c.email) && c.status !== 'Eliminado temporal');
  const pick = (statuses: string[] | null) =>
    Array.from(new Set(clients.filter(c => !statuses || statuses.includes(c.status)).map(c => c.email)));
  const en = lang === 'en';
  return [
    { id: 'all', label: en ? 'All clients' : 'Todos los clientes', emails: pick(null) },
    { id: 'active', label: en ? 'Active' : 'Activos', emails: pick(['Activo']) },
    { id: 'expiring', label: en ? 'Expiring soon' : 'Por vencer', emails: pick(['Próximo a vencer', 'En tolerancia']) },
    { id: 'pending', label: en ? 'Pending' : 'Pendientes', emails: pick(['Pendiente']) },
    { id: 'inactive', label: en ? 'Inactive' : 'Inactivos', emails: pick(['Inactivo']) },
  ];
};
