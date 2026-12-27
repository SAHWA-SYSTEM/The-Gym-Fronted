/**
 * Versión mínima de la app nativa (GET /api/app/version). En Android, el plugin propio SahwaNativo
 * da el versionCode instalado; si es menor que android.minima se muestra un aviso que lleva a la tienda.
 * En la web y en iOS (sin método nativo todavía) no hace nada. Sin red o sin configuración: no bloquea.
 */
import { Capacitor, registerPlugin } from '@capacitor/core';
import { apiUrl } from '@/utils/apiCliente';

interface InfoApp { version: string; build: number }
const Nativo = registerPlugin<{ infoApp(): Promise<InfoApp> }>('SahwaNativo');

export interface ActualizacionRequerida { mensaje: string; tienda: string; instalada: number; minima: number }

/** Compara versiones; exportado para pruebas. */
export function requiereActualizar(instalada: number, minima: number): boolean {
  return Number.isFinite(instalada) && instalada > 0 && Number.isFinite(minima) && minima > 0 && instalada < minima;
}

export async function revisarVersionMinima(): Promise<ActualizacionRequerida | null> {
  if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'android') return null;
  try {
    const info = await Nativo.infoApp();
    const res = await fetch(apiUrl('/api/app/version'), { headers: { Accept: 'application/json' } });
    if (!res.ok) return null;
    const datos = await res.json();
    const minima = Number(datos?.android?.minima || 0);
    if (!requiereActualizar(Number(info.build), minima)) return null;
    return { mensaje: String(datos?.mensaje || ''), tienda: String(datos?.android?.tienda || ''), instalada: Number(info.build), minima };
  } catch {
    return null; // APK anterior sin infoApp, sin red, etc.
  }
}
