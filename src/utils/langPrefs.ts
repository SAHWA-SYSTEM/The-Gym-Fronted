// Cambio de idioma desde cualquier header (todos los roles).
// Guarda el idioma local del rol, avisa a toda la app con `idioma-changed` y lo
// persiste en los endpoints existentes (sin campos nuevos):
//  - GYM:    GET/PUT /api/gym/mis-preferencias  (requiere la apariencia guardada)
//  - Member: GET/POST /api/member/configuracion (requiere la configuración completa)
import { API_BASE, getGymToken, isGymRole } from '@/utils/gymSession';
import { cambiarIdioma, type UiLang } from '@/composables/useUiLang';
import { idioma, idiomaBase, type Idioma } from '@/i18n/traducir';
// @ts-ignore: módulo JS con declaraciones en memberSesion.d.ts
import { solicitudMiembro } from '@/components/Member/memberSesion.js';
// @ts-ignore: módulo JS sin tipos
import { useLang as useGymLang } from '@/components/GYM/Settings/useLang.js';
// @ts-ignore: módulo JS sin tipos
import { useLang as useMemberLang } from '@/components/Member/useLang.js';

const activeRole = () => (sessionStorage.getItem('user_role') || localStorage.getItem('user_role') || '').trim();

function avisar(lang: UiLang) {
  // Refs compartidos de los módulos useLang (componentes que no escuchan el evento).
  useGymLang().setLang(lang);
  useMemberLang().setLang(lang);
  window.dispatchEvent(new CustomEvent('idioma-changed', { detail: { idioma: lang } }));
  window.dispatchEvent(new CustomEvent('language-changed', { detail: { idioma: lang } }));
}

async function persistirGym(lang: UiLang) {
  const token = getGymToken();
  if (!token) return;
  const url = `${API_BASE}/api/gym/mis-preferencias`;
  const headers = { Authorization: `Bearer ${token}`, Accept: 'application/json' };
  const res = await fetch(url, { headers, cache: 'no-store' });
  if (!res.ok) return;
  const actual = await res.json();
  // Sin apariencia guardada el servidor tampoco tiene idioma: basta el valor local.
  if (!actual?.apariencia?.colors) return;
  const body: Record<string, unknown> = { apariencia: actual.apariencia, idioma: lang };
  if (typeof actual.tutorial === 'boolean') body.tutorial = actual.tutorial;
  await fetch(url, { method: 'PUT', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
}

async function persistirMember(lang: UiLang) {
  const data = (await solicitudMiembro('/api/member/configuracion')) as Record<string, unknown> | null;
  if (!data || !data.colors || typeof data.colors !== 'object') return;
  const payload = {
    idioma: lang,
    densidad: data.densidad || 'normal',
    borderRadius: data.borderRadius || '16px',
    escala: data.escala || 'normal',
    colors: data.colors,
    tutorial: typeof data.tutorial === 'boolean' ? data.tutorial : true,
    notificaciones: typeof data.notificaciones === 'boolean' ? data.notificaciones : false,
  };
  await solicitudMiembro('/api/member/configuracion', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export async function setUiLang(nuevo: Idioma): Promise<void> {
  if (nuevo === idioma.value) return;
  await cambiarIdioma(nuevo);
  const lang = idiomaBase(nuevo);
  avisar(lang);
  const role = activeRole();
  try {
    if (isGymRole(role)) await persistirGym(lang);
    else if (role.toLowerCase() === 'member') await persistirMember(lang);
  } catch (error) {
    console.warn('El idioma se cambió localmente; no se pudo guardar en el servidor.', error);
  }
}
