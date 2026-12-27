import { escapeHtml } from '@/utils/security';
import { getCurrentPushEndpoint } from '@/composables/useWebPush';
import { peticionLogout } from '@/utils/equipoCompartido';

export type GymRoleKey = 'GYM_ACCOUNT' | 'GYM_ADMIN' | 'GYM_MANAGER' | 'GYM_RECEPCIONIST';

export const GYM_ROLES: readonly GymRoleKey[] = [
  'GYM_ACCOUNT',
  'GYM_ADMIN',
  'GYM_MANAGER',
  'GYM_RECEPCIONIST',
] as const;

export const API_BASE = String(import.meta.env.VITE_API_URL || '')
  .replace(/\/+$/, '')
  .replace(/\/api$/i, '');

const TOKEN_KEYS = [
  'auth_token',
  'token',
  'access_token',
  'gym_token',
  'GYM_ACCOUNT_token',
  'gymAccountToken',
];

const ACCOUNT_JSON_KEYS = ['gym_account', 'gymAccount', 'user', 'auth', 'session'];

export function isGymRole(value: unknown): value is GymRoleKey {
  return typeof value === 'string' && (GYM_ROLES as readonly string[]).includes(value.trim());
}

export function normalizeGymRole(value: unknown, fallback: GymRoleKey = 'GYM_ACCOUNT'): GymRoleKey {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  return isGymRole(trimmed) ? trimmed : fallback;
}

export function getActiveGymRole(fallback: GymRoleKey = 'GYM_ACCOUNT'): GymRoleKey {
  const raw = (sessionStorage.getItem('user_role') || localStorage.getItem('user_role') || '').trim();
  return isGymRole(raw) ? raw : fallback;
}

export function getGymToken(): string {
  for (const store of [sessionStorage, localStorage]) {
    for (const key of TOKEN_KEYS) {
      const val = store.getItem(key);
      if (val && val.trim()) return val.trim().replace(/^Bearer\s+/i, '');
    }
    for (const key of ACCOUNT_JSON_KEYS) {
      try {
        const raw = store.getItem(key);
        if (!raw) continue;
        const parsed = JSON.parse(raw);
        const found = parsed?.token || parsed?.auth_token || parsed?.access_token;
        if (typeof found === 'string' && found.trim()) {
          return found.trim().replace(/^Bearer\s+/i, '');
        }
      } catch {
        // Ignorar JSON inválido
      }
    }
  }
  return '';
}

export function readGymAccount(): Record<string, any> {
  for (const store of [sessionStorage, localStorage]) {
    for (const key of ['gym_account', 'gymAccount', 'user']) {
      try {
        const raw = store.getItem(key);
        if (!raw) continue;
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') return parsed;
      } catch {
        // Ignorar JSON inválido
      }
    }
  }
  return {};
}

export interface StoredBranch {
  ID_Sede: number;
  Sede_Colonia: string;
  [key: string]: any;
}

export function getStoredBranches(): StoredBranch[] {
  const acc = readGymAccount();
  const sedes = Array.isArray(acc.sedes) ? acc.sedes : [];
  if (sedes.length > 0) {
    return sedes
      .map((s: any) => ({
        ...s,
        ID_Sede: Number(s?.ID_Sede ?? s?.sede_id ?? s?.id ?? 0),
        Sede_Colonia: String(s?.Sede_Colonia ?? s?.nombre ?? s?.name ?? `Sucursal ${s?.ID_Sede ?? ''}`).trim(),
      }))
      .filter((s: StoredBranch) => Number.isInteger(s.ID_Sede) && s.ID_Sede > 0);
  }
  const singleId = Number(acc.sede_id ?? acc.ID_Sede ?? 0);
  if (Number.isInteger(singleId) && singleId > 0) {
    return [{
      ID_Sede: singleId,
      Sede_Colonia: String(acc.sede_nombre ?? acc.Sede_Colonia ?? acc.sucursal ?? `Sucursal ${singleId}`).trim(),
    }];
  }
  return [];
}

export function getActiveSedeId(): number {
  const candidates = [
    sessionStorage.getItem('selected_sede_id'),
    localStorage.getItem('selected_sede_id'),
    sessionStorage.getItem('sede_id'),
    localStorage.getItem('sede_id'),
  ];
  for (const c of candidates) {
    const n = Number(c);
    if (Number.isInteger(n) && n > 0) return n;
  }
  const branches = getStoredBranches();
  return branches[0]?.ID_Sede || 0;
}

export function setActiveSedeId(sedeId: number, branchName?: string): void {
  if (!Number.isInteger(sedeId) || sedeId <= 0) return;
  const val = String(sedeId);
  sessionStorage.setItem('selected_sede_id', val);
  localStorage.setItem('selected_sede_id', val);
  if (branchName) {
    localStorage.setItem('GYM_ACCOUNT-selected-gym', branchName);
  }
  const detail = { sede_id: sedeId, ID_Sede: sedeId, id: sedeId, sedeId, nombre: branchName || '' };
  window.dispatchEvent(new CustomEvent('sahwa:branch-changed', { detail }));
  window.dispatchEvent(new CustomEvent('sede-changed', { detail }));
}

export function getRoleLang(role?: GymRoleKey): 'es' | 'en' {
  const r = role || getActiveGymRole();
  const val = (
    localStorage.getItem(`${r}-idioma`) ||
    localStorage.getItem('GYM_ACCOUNT-idioma') ||
    localStorage.getItem('appLang') ||
    'es'
  ).toLowerCase();
  return val === 'en' ? 'en' : 'es';
}

export async function gymFetch<T = any>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getGymToken();
  const url = path.startsWith('http') ? path : `${API_BASE}${path}`;
  const isJsonBody = typeof options.body === 'string';
  const res = await fetch(url, {
    ...options,
    cache: 'no-store',
    headers: {
      Accept: 'application/json',
      ...(isJsonBody ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(String((json as any)?.message || `Error HTTP ${res.status}`)) as Error & {
      status?: number;
      data?: any;
    };
    err.status = res.status;
    err.data = json;
    throw err;
  }
  return json as T;
}

export async function logoutGymSession(): Promise<void> {
  const token = getGymToken();
  // Se conserva la suscripción del navegador: el backend la deja en modo "solo avisos generales".
  const pushEndpoint = await getCurrentPushEndpoint().catch(() => null);
  try {
    if (token && API_BASE) {
      // En un equipo compartido también desvincula el push del usuario (utils/equipoCompartido).
      await fetch(`${API_BASE}/api/auth/logout`, peticionLogout(token, pushEndpoint));
    }
  } catch {
    // Continuar con limpieza local aunque el servidor no responda
  } finally {
    const keys = [
      'auth_token', 'token', 'access_token', 'gym_token', 'member_token',
      'user_role', 'gym_account', 'user', 'auth', 'session',
      'selected_sede_id', 'last_activity_timestamp',
    ];
    keys.forEach((k) => {
      sessionStorage.removeItem(k);
      localStorage.removeItem(k);
    });
    localStorage.removeItem('GYM_ACCOUNT-selected-gym');
  }
}

export async function downloadQrImage(imgUrl: string, filename = 'SAHWA-QR.png'): Promise<void> {
  try {
    const res = await fetch(imgUrl);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch {
    window.open(imgUrl, '_blank', 'noopener,noreferrer');
  }
}

export function printBranchAttendanceQr(sedeName: string, qrImgUrl: string): void {
  const sede = escapeHtml(sedeName || 'Sucursal');
  const qrSrc = escapeHtml(qrImgUrl);
  const w = window.open('', '_blank', 'width=520,height=680');
  if (!w) return;
  w.document.write(`<!doctype html><html lang="es"><head><meta charset="utf-8"><title>QR Asistencia - ${sede}</title>
    <style>body{font-family:Inter,Arial,sans-serif;text-align:center;padding:36px;color:#0a0a0a}
    h1{margin:0 0 6px;font-size:28px;letter-spacing:2px}h2{margin:0 0 18px;color:#d4506e;font-size:18px}
    img{width:280px;height:280px;border:10px solid #0a0a0a;border-radius:18px}
    p{margin:18px auto 0;max-width:340px;font-size:14px;color:#444;line-height:1.5}</style></head>
    <body><h1>SAHWA</h1><h2>${sede}</h2>
    <img src="${qrSrc}" alt="QR Asistencia" />
    <p>Escanea este código con la cámara de tu celular para registrar tu asistencia en esta sucursal.</p></body></html>`);
  w.document.close();
  // Se imprime al cargar la imagen sin manejadores inline (la CSP bloquea onload="…").
  const img = w.document.querySelector('img');
  const imprimir = () => { try { w.focus(); w.print(); } catch { /* ventana cerrada */ } };
  if (!img || img.complete) imprimir();
  else { img.addEventListener('load', imprimir, { once: true }); img.addEventListener('error', imprimir, { once: true }); }
}
