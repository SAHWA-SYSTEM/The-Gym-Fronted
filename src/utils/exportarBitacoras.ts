/**
 * Exportación unificada de bitácoras a Excel (.xlsx con formato de tabla real:
 * encabezados estilizados, fila congelada, autofiltro, anchos automáticos y moneda MXN).
 */
import { getActiveGymRole, getActiveSedeId, getGymToken } from '@/utils/gymSession';

const apiBaseUrl = () => String(import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '').replace(/\/api$/i, '');

export type HojaBitacora =
  | 'todas'
  | 'ingresos'
  | 'deudores'
  | 'asistencias'
  | 'cambios_membresia'
  | 'eventos'
  | 'renovaciones'
  | 'auditoria'
  | 'membresias';

const HOJAS_GERENTE = new Set<HojaBitacora>([
  'todas',
  'deudores',
  'asistencias',
  'renovaciones',
  'cambios_membresia',
]);

export function puedeExportarBitacora(hoja: HojaBitacora = 'todas'): boolean {
  const rol = getActiveGymRole();
  if (rol === 'GYM_ACCOUNT' || rol === 'GYM_ADMIN') return true;
  if (rol === 'GYM_MANAGER') return HOJAS_GERENTE.has(hoja);
  return false;
}

export async function exportarBitacoraExcel(opciones: {
  sedeId?: number | null;
  hoja?: HojaBitacora;
}): Promise<string> {
  const sede = Number(opciones.sedeId || getActiveSedeId() || 0);
  if (!Number.isInteger(sede) || sede <= 0) {
    throw new Error('Selecciona una sucursal válida para exportar.');
  }
  const token = getGymToken();
  if (!token) {
    throw new Error('Sesión expirada. Inicia sesión nuevamente.');
  }
  const hoja = opciones.hoja ?? 'todas';
  const base = apiBaseUrl();
  const params = new URLSearchParams({ sede_id: String(sede), hoja });

  const resp = await fetch(`${base}/api/gym/exportar/bitacoras/excel?${params.toString()}`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
      'X-Sede-ID': String(sede),
      Accept: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/json',
    },
  });

  if (!resp.ok) {
    let mensaje = `Error ${resp.status} al exportar las bitácoras.`;
    try {
      const data = await resp.json();
      if (data?.message) mensaje = String(data.message);
    } catch {
      /* respuesta no JSON */
    }
    throw new Error(mensaje);
  }

  const blob = await resp.blob();
  const disp = resp.headers.get('content-disposition') || '';
  const match = disp.match(/filename="?([^"]+)"?/i);
  const nombre = match?.[1] || `SAHWA_${hoja}_Sede_${sede}.xlsx`;

  const url = URL.createObjectURL(blob);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = nombre;
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return nombre;
}
