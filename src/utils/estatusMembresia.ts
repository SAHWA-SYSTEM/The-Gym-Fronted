/**
 * Estatus de una membresía (los calcula el backend en EstatusMembresiaGym): etiqueta ES/EN, tono y grupo de cobranza.
 * El orden de los grupos sigue la línea de tiempo del backend: al corriente → por vencer → tolerancia → pendiente → inactivo.
 */
import { tx } from '@/composables/useUiLang';

export type GrupoCobranza = 'corriente' | 'porvencer' | 'tolerancia' | 'pendiente' | 'inactivo' | 'congelado' | 'otro';

const ESTATUS: Record<string, { en: string; grupo: GrupoCobranza }> = {
  Activo: { en: 'Active', grupo: 'corriente' },
  Visita: { en: 'Day visit', grupo: 'corriente' },
  'Próximo a vencer': { en: 'Expiring soon', grupo: 'porvencer' },
  'En tolerancia': { en: 'Grace period', grupo: 'tolerancia' },
  Pendiente: { en: 'Payment due', grupo: 'pendiente' },
  Inactivo: { en: 'Inactive', grupo: 'inactivo' },
  Vencido: { en: 'Expired', grupo: 'inactivo' },
  'Eliminado temporal': { en: 'Removed', grupo: 'inactivo' },
  Congelado: { en: 'Frozen', grupo: 'congelado' },
};

export const GRUPOS_COBRANZA: readonly GrupoCobranza[] = ['corriente', 'porvencer', 'tolerancia', 'pendiente', 'inactivo', 'congelado', 'otro'];

/** Token del tema para cada grupo: de verde a rojo conforme se acerca y se pasa la fecha de corte. */
export const TONO_GRUPO: Record<GrupoCobranza, string> = {
  corriente: 'var(--ui-success)',
  porvencer: 'var(--ui-warning)',
  tolerancia: 'var(--ff-tono-naranja)',
  pendiente: 'var(--ff-tono-rosa)',
  inactivo: 'var(--ui-danger)',
  congelado: 'var(--ui-info)',
  otro: 'var(--ff-tono-neutro)',
};

export const grupoDeEstatus = (estatus: unknown): GrupoCobranza => ESTATUS[String(estatus ?? '').trim()]?.grupo ?? 'otro';

export const textoEstatus = (estatus: unknown): string => {
  const e = String(estatus ?? '').trim();
  return tx(e, ESTATUS[e]?.en ?? e) || '—';
};

export const textoGrupo = (grupo: GrupoCobranza): string => ({
  corriente: tx('Al corriente', 'Up to date'),
  porvencer: tx('Por vencer', 'Expiring soon'),
  tolerancia: tx('En tolerancia', 'Grace period'),
  pendiente: tx('Pendientes', 'Payment due'),
  inactivo: tx('Inactivos', 'Inactive'),
  congelado: tx('Congelados', 'Frozen'),
  otro: tx('Otros', 'Other'),
})[grupo];

/** Hay que cobrarle: la fecha de corte ya llegó o todavía no hace su primer pago. */
export const requiereCobro = (grupo: GrupoCobranza): boolean => grupo === 'tolerancia' || grupo === 'pendiente' || grupo === 'inactivo';
