/** Datos de las mascotas: especies, etapas por racha, ropa y escenarios. Sin three.js para poder usarse en cualquier vista. */
export type Especie = 'perro' | 'gato' | 'pinguino' | 'zorro' | 'rana' | 'oso_pardo' | 'oso_polar' | 'panda' | 'conejo'
  | 'leon' | 'tigre' | 'koala' | 'mapache' | 'ajolote' | 'capibara' | 'dragon' | 'unicornio' | 'generico';
export type Etapa = 'huevo' | 'bebe' | 'adolescente' | 'adulto' | 'senior' | 'musculoso' | 'legendario';
export type Espacio = 'cabeza' | 'cara' | 'cuello' | 'cuerpo' | 'manos' | 'espalda';
/** La mascota es hembra o macho según el sexo del socio; vacío = no se sabe (aspecto de siempre). */
export type Genero = 'F' | 'M' | '';
export const generoDe = (v: unknown): Genero => (v === 'F' || v === 'M' ? v : '');
export type Texto = [es: string, en: string];

export interface Pelaje {
  base: string; claro: string; oscuro: string; nariz: string;
  orejas: 'caidas' | 'punta' | 'redondas' | 'largas' | 'ninguna';
  cola: 'corta' | 'larga' | 'esponjada' | 'pompon' | 'aleta' | 'pua' | 'ninguna';
  /** Largo del pelo en unidades del modelo; 0 = piel lisa. */
  pelo: number;
}
export const PELAJES: Record<Especie, Pelaje> = {
  perro: { base: '#dca46a', claro: '#fdf1e0', oscuro: '#8d5b37', nariz: '#3a2924', orejas: 'caidas', cola: 'corta', pelo: 0.085 },
  gato: { base: '#f2a765', claro: '#fff4e6', oscuro: '#c9713a', nariz: '#e8848a', orejas: 'punta', cola: 'larga', pelo: 0.075 },
  pinguino: { base: '#46557a', claro: '#fffdf8', oscuro: '#2f3b59', nariz: '#ffab3d', orejas: 'ninguna', cola: 'corta', pelo: 0.05 },
  zorro: { base: '#ee7d3b', claro: '#fff5ea', oscuro: '#4a2f2b', nariz: '#33221f', orejas: 'punta', cola: 'esponjada', pelo: 0.095 },
  rana: { base: '#83cf6c', claro: '#f0f9d2', oscuro: '#4f9e4b', nariz: '#3f7d3d', orejas: 'ninguna', cola: 'ninguna', pelo: 0 },
  oso_pardo: { base: '#a8734a', claro: '#ecd0ab', oscuro: '#744a2d', nariz: '#33221c', orejas: 'redondas', cola: 'pompon', pelo: 0.09 },
  oso_polar: { base: '#f6f3ec', claro: '#ffffff', oscuro: '#cfd6de', nariz: '#343844', orejas: 'redondas', cola: 'pompon', pelo: 0.095 },
  panda: { base: '#faf8f3', claro: '#ffffff', oscuro: '#34323a', nariz: '#2b2930', orejas: 'redondas', cola: 'pompon', pelo: 0.09 },
  conejo: { base: '#e9cfc4', claro: '#fffaf6', oscuro: '#f2a9b4', nariz: '#ee8f9f', orejas: 'largas', cola: 'pompon', pelo: 0.1 },
  leon: { base: '#eab05c', claro: '#fff1d6', oscuro: '#9c5424', nariz: '#4a2a20', orejas: 'redondas', cola: 'larga', pelo: 0.085 },
  tigre: { base: '#f29a3f', claro: '#fffaf0', oscuro: '#3a2a26', nariz: '#e0777c', orejas: 'redondas', cola: 'larga', pelo: 0.08 },
  koala: { base: '#a3aab8', claro: '#f7f5f2', oscuro: '#6d7484', nariz: '#2d2e38', orejas: 'redondas', cola: 'ninguna', pelo: 0.1 },
  mapache: { base: '#98959d', claro: '#fbf8f2', oscuro: '#3b3942', nariz: '#26242b', orejas: 'redondas', cola: 'esponjada', pelo: 0.095 },
  ajolote: { base: '#f7b3c6', claro: '#ffe9ef', oscuro: '#e0567f', nariz: '#c9557a', orejas: 'ninguna', cola: 'aleta', pelo: 0 },
  capibara: { base: '#b07c4f', claro: '#d9b186', oscuro: '#6d4629', nariz: '#3a2620', orejas: 'redondas', cola: 'ninguna', pelo: 0.075 },
  dragon: { base: '#3fb59a', claro: '#fbe9b0', oscuro: '#1f6f73', nariz: '#1c5558', orejas: 'ninguna', cola: 'pua', pelo: 0 },
  unicornio: { base: '#fbf7ff', claro: '#ffffff', oscuro: '#b79bf0', nariz: '#e79ac0', orejas: 'punta', cola: 'esponjada', pelo: 0.075 },
  generico: { base: '#c9a7e0', claro: '#fbf4ff', oscuro: '#8f6bb0', nariz: '#5b3f74', orejas: 'redondas', cola: 'corta', pelo: 0.09 },
};
export const especieDe = (t: string): Especie => (t in PELAJES ? t as Especie : 'generico');

export const NOMBRE_ESPECIE: Record<Especie, Texto> = {
  perro: ['Perro', 'Dog'], gato: ['Gato', 'Cat'], zorro: ['Zorro', 'Fox'], pinguino: ['Pingüino', 'Penguin'], panda: ['Panda', 'Panda'],
  conejo: ['Conejo', 'Rabbit'], rana: ['Rana', 'Frog'], oso_pardo: ['Oso pardo', 'Brown bear'], oso_polar: ['Oso polar', 'Polar bear'],
  leon: ['León', 'Lion'], tigre: ['Tigre', 'Tiger'], koala: ['Koala', 'Koala'], mapache: ['Mapache', 'Raccoon'], ajolote: ['Ajolote', 'Axolotl'],
  capibara: ['Capibara', 'Capybara'], dragon: ['Dragón', 'Dragon'], unicornio: ['Unicornio', 'Unicorn'], generico: ['Mascota', 'Pet'],
};

const HEMBRAS: Partial<Record<Especie, Texto>> = {
  perro: ['Perrita', 'Dog'], gato: ['Gata', 'Cat'], zorro: ['Zorrita', 'Vixen'], pinguino: ['Pingüina', 'Penguin'], conejo: ['Coneja', 'Rabbit'], rana: ['Ranita', 'Frog'],
  oso_pardo: ['Osa parda', 'Brown bear'], oso_polar: ['Osa polar', 'Polar bear'], leon: ['Leona', 'Lioness'], tigre: ['Tigresa', 'Tigress'], dragon: ['Dragona', 'Dragon'],
};
const ETAPAS_HEMBRA: Partial<Record<Etapa, Texto>> = { adulto: ['Adulta', 'Adult'], senior: ['Sabia', 'Wise'], legendario: ['Legendaria', 'Legendary'] };
export const nombreEspecie = (tipo: string, g: Genero = ''): Texto => (g === 'F' && HEMBRAS[especieDe(tipo)]) || NOMBRE_ESPECIE[especieDe(tipo)];
export const nombreEtapa = (i: number, g: Genero = ''): Texto => (g === 'F' && ETAPAS_HEMBRA[ETAPAS[i]!.id]) || ETAPAS[i]!.nombre;

/**
 * Mismos días que FitnessPet (y que el nivel que manda el servidor). Cada etapa tiene su propio cuerpo, no solo otro tamaño:
 * `alto` = tamaño total; `cabeza`, `ancho` y `largo` (torso), `pierna`, `brazo`, `oreja` y `cola` = proporciones; `musculo` = hombros y pecho.
 */
const PRIMERAS: Especie[] = ['perro', 'gato', 'zorro', 'pinguino', 'panda', 'conejo', 'rana', 'oso_pardo', 'oso_polar'];
/**
 * Orden en que cada socio consigue a sus compañeros: propio de su cuenta, fijo y sin repetir su especie. El primero es el
 * mismo de siempre (a nadie le cambia el que ya tenía) y después se alternan una especie nueva y una de las primeras.
 */
export function ordenCompaneros(tipo: string, cuenta: string): Especie[] {
  let h = 7; for (const c of cuenta) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const barajar = (l: Especie[]) => l.filter((t) => t !== tipo).map((t, i) => ({ t, k: ((h ^ (i * 2654435761)) * 16807) >>> 0 })).sort((a, b) => a.k - b.k).map((x) => x.t);
  const antes = barajar(PRIMERAS), nuevas = barajar((Object.keys(PELAJES) as Especie[]).filter((t) => t !== 'generico' && !PRIMERAS.includes(t)));
  return antes.flatMap((t, i) => (nuevas[i] ? [t, nuevas[i]!] : [t])).concat(nuevas.slice(antes.length));
}

export interface DatosEtapa { id: Etapa; dias: number; nombre: Texto; alto: number; cabeza: number; ancho: number; largo: number; pierna: number; brazo: number; oreja: number; cola: number; musculo: number }
export const ETAPAS: DatosEtapa[] = [
  { id: 'huevo', dias: 0, nombre: ['Huevito', 'Egg'], alto: 0.62, cabeza: 1, ancho: 1, largo: 1, pierna: 0, brazo: 1, oreja: 1, cola: 1, musculo: 0 },
  { id: 'bebe', dias: 1, nombre: ['Bebé', 'Baby'], alto: 0.6, cabeza: 1.14, ancho: 0.8, largo: 0.66, pierna: 0, brazo: 0.66, oreja: 0.78, cola: 0.6, musculo: 0 },
  { id: 'adolescente', dias: 10, nombre: ['Joven', 'Young'], alto: 0.7, cabeza: 1.02, ancho: 0.78, largo: 0.88, pierna: 0.12, brazo: 0.92, oreja: 1.14, cola: 0.85, musculo: 0 },
  { id: 'adulto', dias: 30, nombre: ['Adulto', 'Adult'], alto: 0.85, cabeza: 0.93, ancho: 0.96, largo: 1, pierna: 0.2, brazo: 1, oreja: 1, cola: 1, musculo: 0 },
  { id: 'senior', dias: 100, nombre: ['Sabio', 'Wise'], alto: 0.91, cabeza: 0.94, ancho: 1.14, largo: 1, pierna: 0.12, brazo: 1.02, oreja: 1, cola: 1, musculo: 0 },
  { id: 'musculoso', dias: 200, nombre: ['Fuerte', 'Strong'], alto: 1.01, cabeza: 0.8, ancho: 1.08, largo: 1.06, pierna: 0.28, brazo: 1.22, oreja: 0.95, cola: 1.1, musculo: 1 },
  { id: 'legendario', dias: 365, nombre: ['Legendario', 'Legendary'], alto: 1.12, cabeza: 0.86, ancho: 1.12, largo: 1.1, pierna: 0.32, brazo: 1.2, oreja: 1.1, cola: 1.3, musculo: 0.75 },
];
export const indiceEtapa = (racha: number) => ETAPAS.reduce((r, e, i) => (racha >= e.dias ? i : r), 0);

export interface Prenda { id: string; espacio: Espacio; dias: number; nombre: Texto }
/** `dias` = racha (actual o récord) con la que se gana. Mismos días que AparienciaMascota.php: cambia los dos. */
export const ROPA: Prenda[] = [
  { id: 'lazo', espacio: 'cabeza', dias: 0, nombre: ['Lazo', 'Bow'] },
  { id: 'banda', espacio: 'cabeza', dias: 0, nombre: ['Banda deportiva', 'Headband'] },
  { id: 'flor', espacio: 'cabeza', dias: 0, nombre: ['Flor', 'Flower'] },
  { id: 'fiesta', espacio: 'cabeza', dias: 0, nombre: ['Gorrito de fiesta', 'Party hat'] },
  { id: 'sol', espacio: 'cara', dias: 0, nombre: ['Lentes de sol', 'Sunglasses'] },
  { id: 'panuelo', espacio: 'cuello', dias: 0, nombre: ['Pañuelo', 'Bandana'] },
  { id: 'playera', espacio: 'cuerpo', dias: 0, nombre: ['Playera', 'T-shirt'] },
  { id: 'munequeras', espacio: 'manos', dias: 0, nombre: ['Muñequeras', 'Wristbands'] },
  { id: 'mochila', espacio: 'espalda', dias: 0, nombre: ['Mochila', 'Backpack'] },
  { id: 'pajarita', espacio: 'cuello', dias: 3, nombre: ['Moño', 'Bow tie'] },
  { id: 'tirantes', espacio: 'cuerpo', dias: 5, nombre: ['Camiseta de tirantes', 'Tank top'] },
  { id: 'gorra', espacio: 'cabeza', dias: 7, nombre: ['Gorra', 'Cap'] },
  { id: 'corazones', espacio: 'cara', dias: 10, nombre: ['Lentes de corazón', 'Heart glasses'] },
  { id: 'bufanda', espacio: 'cuello', dias: 14, nombre: ['Bufanda', 'Scarf'] },
  { id: 'guantes', espacio: 'manos', dias: 20, nombre: ['Guantes de box', 'Boxing gloves'] },
  { id: 'lentes', espacio: 'cara', dias: 21, nombre: ['Lentes', 'Glasses'] },
  { id: 'audifonos', espacio: 'cabeza', dias: 30, nombre: ['Audífonos', 'Headphones'] },
  { id: 'jersey', espacio: 'cuerpo', dias: 45, nombre: ['Jersey', 'Jersey'] },
  { id: 'gorro', espacio: 'cabeza', dias: 60, nombre: ['Gorro tejido', 'Beanie'] },
  { id: 'medalla', espacio: 'cuello', dias: 100, nombre: ['Medalla', 'Medal'] },
  { id: 'alas', espacio: 'espalda', dias: 150, nombre: ['Alas', 'Wings'] },
  { id: 'capa', espacio: 'espalda', dias: 200, nombre: ['Capa', 'Cape'] },
  { id: 'corona', espacio: 'cabeza', dias: 365, nombre: ['Corona', 'Crown'] },
];
/** `cielo` = degradado del fondo (arriba, abajo); sin él se usan los colores del tema. `piso` = color de la plataforma. */
export interface Escenario { id: string; dias: number; nombre: Texto; cielo?: [string, string]; piso?: string }
export const ESCENARIOS: Escenario[] = [
  { id: 'estrellas', dias: 0, nombre: ['Estrellas', 'Stars'] },
  { id: 'gimnasio', dias: 0, nombre: ['Gimnasio', 'Gym'] },
  { id: 'playa', dias: 0, nombre: ['Playa', 'Beach'], cielo: ['#5fb7e6', '#ffe2b8'], piso: '#efd09a' },
  { id: 'fiesta', dias: 0, nombre: ['Fiesta', 'Party'], cielo: ['#5b3b8c', '#d9669a'], piso: '#f7c9dc' },
  { id: 'luna', dias: 7, nombre: ['Luna', 'Moon'], cielo: ['#141b3c', '#4a4a86'], piso: '#8d8fc4' },
  { id: 'ciudad', dias: 10, nombre: ['Ciudad', 'City'], cielo: ['#1c2244', '#c96f7e'], piso: '#6f7690' },
  { id: 'parque', dias: 15, nombre: ['Parque', 'Park'], cielo: ['#6fbdeb', '#d8f0c8'], piso: '#86c56e' },
  { id: 'espacio', dias: 30, nombre: ['Espacio', 'Space'], cielo: ['#0b0d24', '#3b2468'], piso: '#7f86b8' },
  { id: 'nieve', dias: 45, nombre: ['Nieve', 'Snow'], cielo: ['#7f9fc4', '#e3eef8'], piso: '#f2f7fc' },
  { id: 'podio', dias: 100, nombre: ['Podio', 'Podium'], cielo: ['#3a2140', '#b9812f'], piso: '#e3b14c' },
];

export type Atuendo = Partial<Record<Espacio, string>>;
/** Lo que el servidor guarda de la mascota. `etapa` null = la que le toca por su racha. */
export interface Apariencia { ropa: Atuendo; escenario: string; etapa: number | null }
export interface GustosMascota extends Apariencia { sonido: boolean }
/** Etapa con la que se muestra: la elegida (si ya se ganó) o la que corresponde a sus días. */
export const etapaVisible = (dias: number, a?: Apariencia | null) => (a?.etapa != null && dias >= (ETAPAS[a.etapa]?.dias ?? Infinity) ? a.etapa : indiceEtapa(dias));
/** Solo las prendas que existen y ya se ganaron. */
export const ropaGanada = (ropa: Atuendo | undefined, dias: number): Atuendo =>
  Object.fromEntries(ROPA.filter((p) => ropa?.[p.espacio] === p.id && dias >= p.dias).map((p) => [p.espacio, p.id]));

/** Se guarda en este dispositivo y por cuenta: dos socios en el mismo celular no comparten ropa. */
const claveGustos = (cuenta: string | number) => `ff-mascota:${cuenta || 'yo'}`;
export function leerGustos(cuenta: string | number): GustosMascota {
  const base: GustosMascota = { ropa: {}, escenario: 'estrellas', etapa: null, sonido: true };
  try {
    const g = JSON.parse(localStorage.getItem(claveGustos(cuenta)) || 'null') as Partial<GustosMascota> | null;
    return g && typeof g === 'object' ? { ropa: g.ropa ?? {}, escenario: g.escenario ?? base.escenario, etapa: g.etapa ?? null, sonido: g.sonido !== false } : base;
  } catch { return base; }
}
export function guardarGustos(cuenta: string | number, g: GustosMascota) {
  try { localStorage.setItem(claveGustos(cuenta), JSON.stringify(g)); } catch { /* sin almacenamiento: solo dura esta visita */ }
}
