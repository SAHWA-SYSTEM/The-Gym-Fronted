// Catálogo único de temas curados (36). Lo usan las Configuraciones de TODOS los roles
// (Propietario, Admin, Gerente, Recepción y Member) a través de <ThemePicker />.
//
// Jerarquía de cada paleta (todas oscuras, contraste verificado WCAG):
//   interfaz (fondo) < headingBg (encabezado) < tarjetas < tablas  → capas cada vez más claras
//   titulos  ≥ 12:1 sobre tarjetas · textoGeneral ≥ 7:1 · highlight/etiquetas ≥ 4.5:1
//   botones  ≥ 3:1 contra la tarjeta; su texto (textoBotones) se elige solo para ≥ 4.5:1
// El formato de colores es el mismo que ya guardan los endpoints de preferencias.

export type ThemeCategory = 'sport' | 'luxury' | 'warm' | 'neon' | 'nature' | 'night';

export interface ThemeColors {
  headingBg: string;
  tablas: string;
  interfaz: string;
  botones: string;
  tarjetas: string;
  titulos: string;
  highlight: string;
  etiquetas: string;
  textoGeneral: string;
  textoBotones: string;
  svgColor: string;
}

export interface ThemePreset {
  id: string;
  name: string;
  icon: string;
  category: ThemeCategory;
  tag: { es: string; en: string };
  colors: ThemeColors;
}

export const THEME_CATEGORIES: { id: ThemeCategory | 'all'; es: string; en: string }[] = [
  { id: 'all', es: 'Todos', en: 'All' },
  { id: 'sport', es: 'Deportivos', en: 'Sport' },
  { id: 'luxury', es: 'Lujo & Premium', en: 'Luxury & Premium' },
  { id: 'warm', es: 'Cálidos', en: 'Warm' },
  { id: 'neon', es: 'Neón & Cyber', en: 'Neon & Cyber' },
  { id: 'nature', es: 'Naturales', en: 'Nature' },
  { id: 'night', es: 'Nocturnos', en: 'Night' },
];

const TAGS = {
  original: { es: 'ORIGINAL', en: 'ORIGINAL' },
  popular: { es: 'POPULAR', en: 'POPULAR' },
  sport: { es: 'SPORT', en: 'SPORT' },
  intense: { es: 'INTENSO', en: 'INTENSE' },
  luxury: { es: 'LUJO', en: 'LUXURY' },
  premium: { es: 'PREMIUM', en: 'PREMIUM' },
  elegant: { es: 'ELEGANTE', en: 'ELEGANT' },
  royal: { es: 'REALEZA', en: 'ROYAL' },
  warm: { es: 'CÁLIDO', en: 'WARM' },
  natural: { es: 'NATURAL', en: 'NATURAL' },
  fresh: { es: 'FRESCO', en: 'FRESH' },
  ocean: { es: 'OCEÁNICO', en: 'OCEANIC' },
  isNew: { es: 'NUEVO', en: 'NEW' },
  cyber: { es: 'CYBER', en: 'CYBER' },
  neon: { es: 'NEÓN', en: 'NEON' },
  night: { es: 'NOCTURNO', en: 'NIGHT' },
  minimal: { es: 'MINIMAL', en: 'MINIMAL' },
  access: { es: 'ACCESIBLE', en: 'ACCESSIBLE' },
} as const;

// ---- Contraste (WCAG 2.x) ----
function luminance(hex: string): number {
  const limpio = /^#[0-9a-f]{6}$/i.test(hex) ? hex : '#000000';
  const n = parseInt(limpio.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * (r ?? 0) + 0.7152 * (g ?? 0) + 0.0722 * (b ?? 0);
}
export function contrastRatio(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}
/** Texto del botón: blanco o el fondo oscuro del tema, el que contraste más. */
function inkFor(button: string, dark: string): string {
  return contrastRatio(button, '#ffffff') >= contrastRatio(button, dark) ? '#ffffff' : dark;
}

type Raw = Omit<ThemeColors, 'textoBotones'> & { textoBotones?: string };
function theme(id: string, name: string, icon: string, category: ThemeCategory, tag: { es: string; en: string }, c: Raw): ThemePreset {
  return { id, name, icon, category, tag, colors: { ...c, textoBotones: c.textoBotones || inkFor(c.botones, c.interfaz) } };
}

//            id                 nombre               ícono  categoría  etiqueta        interfaz   headingBg  tarjetas   tablas     botones    highlight  titulos    etiquetas  texto      svg
export const THEME_PRESETS: ThemePreset[] = [
  // ---------- Cálidos (7) ----------
  theme('sahwaOriginal', 'SAHWA', '⬛', 'night', TAGS.original, { interfaz: '#0a0a0a', headingBg: '#101010', tarjetas: '#151515', tablas: '#212121', botones: '#ffffff', highlight: '#d4d4d4', titulos: '#ffffff', etiquetas: '#ededed', textoGeneral: '#bdbdbd', svgColor: '#e5e5e5' }),
  theme('duraznoNocturno', 'Peach Night', '🍑', 'warm', TAGS.warm, { interfaz: '#12121c', headingBg: '#161726', tarjetas: '#1a1b2b', tablas: '#25283d', botones: '#c9385b', highlight: '#ffb27a', titulos: '#fff7f1', etiquetas: '#f6e8df', textoGeneral: '#c9c5d3', svgColor: '#ffc7a1', textoBotones: '#ffffff' }), // contraste >= 4.9:1 con texto blanco
  theme('peachVelvet', 'Peach Velvet', '🧡', 'warm', TAGS.popular, { interfaz: '#140f11', headingBg: '#1a1416', tarjetas: '#211a1c', tablas: '#302629', botones: '#f0806f', highlight: '#ffc4a3', titulos: '#fff5ef', etiquetas: '#f6dfd4', textoGeneral: '#d6c7c3', svgColor: '#ffc4a3' }),
  theme('terracottaWarmth', 'Terracotta Warmth', '🏺', 'warm', TAGS.warm, { interfaz: '#140e0b', headingBg: '#1b1310', tarjetas: '#221814', tablas: '#30231d', botones: '#d0613f', highlight: '#eba57c', titulos: '#fdf2eb', etiquetas: '#f1dacb', textoGeneral: '#d3c1b6', svgColor: '#eba57c' }),
  theme('desertSand', 'Desert Sand', '🏜️', 'warm', TAGS.warm, { interfaz: '#14110c', headingBg: '#1a1610', tarjetas: '#211c15', tablas: '#2e271d', botones: '#d29a4e', highlight: '#efc98b', titulos: '#fdf7ec', etiquetas: '#f0e3c9', textoGeneral: '#d1c6b2', svgColor: '#efc98b' }),
  theme('sunsetCoral', 'Sunset Coral', '🌅', 'warm', TAGS.popular, { interfaz: '#150e10', headingBg: '#1c1315', tarjetas: '#24181b', tablas: '#342428', botones: '#ff6b5e', highlight: '#ffb38a', titulos: '#fff4f0', etiquetas: '#fadad0', textoGeneral: '#d9c5c1', svgColor: '#ffb38a' }),
  theme('copperForge', 'Copper Forge', '🧱', 'warm', TAGS.warm, { interfaz: '#120f0d', headingBg: '#191512', tarjetas: '#201b17', tablas: '#2d2620', botones: '#c47a45', highlight: '#e6a877', titulos: '#fbf3ec', etiquetas: '#ecd9c8', textoGeneral: '#cec0b3', svgColor: '#e6a877' }),
  theme('amberHoney', 'Amber Honey', '🍯', 'warm', TAGS.isNew, { interfaz: '#13100a', headingBg: '#1a160d', tarjetas: '#211c12', tablas: '#2e271a', botones: '#f0a92c', highlight: '#ffd27a', titulos: '#fff9ea', etiquetas: '#f5e6c2', textoGeneral: '#d6cbb0', svgColor: '#ffd27a' }),

  // ---------- Deportivos (6) ----------
  theme('carbonSport', 'Carbon Sport', '🏁', 'sport', TAGS.sport, { interfaz: '#0b0b0d', headingBg: '#111114', tarjetas: '#17171b', tablas: '#24242a', botones: '#d61f30', highlight: '#ff6b76', titulos: '#ffffff', etiquetas: '#ececf0', textoGeneral: '#bdbdc6', svgColor: '#ff6b76' }),
  theme('volcanoForge', 'Volcano Forge', '🌋', 'sport', TAGS.intense, { interfaz: '#110a07', headingBg: '#170e0a', tarjetas: '#221712', tablas: '#31221b', botones: '#ff5a1f', highlight: '#ffa25c', titulos: '#fff4ec', etiquetas: '#fcdcc5', textoGeneral: '#d6bdad', svgColor: '#ffa25c' }),
  theme('electricVolt', 'Electric Volt', '⚡', 'sport', TAGS.sport, { interfaz: '#0c0d0a', headingBg: '#12140f', tarjetas: '#181a14', tablas: '#23261d', botones: '#c6f135', highlight: '#dcff6b', titulos: '#fbfff0', etiquetas: '#e8f3c6', textoGeneral: '#c3c8b4', svgColor: '#dcff6b' }),
  theme('graphiteOrange', 'Graphite Orange', '🏎️', 'sport', TAGS.intense, { interfaz: '#0f1012', headingBg: '#15171a', tarjetas: '#1b1e22', tablas: '#262a30', botones: '#ff7a1a', highlight: '#ffad66', titulos: '#ffffff', etiquetas: '#eef0f3', textoGeneral: '#bfc4cc', svgColor: '#ffad66' }),
  theme('ironSteel', 'Iron Steel', '🏋️', 'sport', TAGS.sport, { interfaz: '#0d1014', headingBg: '#13171d', tarjetas: '#191e25', tablas: '#232a33', botones: '#4c86d9', highlight: '#8fbaf5', titulos: '#f4f8ff', etiquetas: '#dae5f5', textoGeneral: '#bac4d2', svgColor: '#8fbaf5' }),
  theme('racingCobalt', 'Racing Cobalt', '🏆', 'sport', TAGS.isNew, { interfaz: '#0a0d16', headingBg: '#0f1320', tarjetas: '#141a2a', tablas: '#1f273b', botones: '#2a62f2', highlight: '#ffd447', titulos: '#f5f8ff', etiquetas: '#dce4ff', textoGeneral: '#b9c2db', svgColor: '#ffd447' }),

  // ---------- Lujo & Premium (8) ----------
  theme('obsidianGold', 'Obsidian Gold', '🏆', 'luxury', TAGS.luxury, { interfaz: '#0b0a08', headingBg: '#11100d', tarjetas: '#191713', tablas: '#26231c', botones: '#c9a227', highlight: '#e8c766', titulos: '#fcf7e7', etiquetas: '#f0e5c4', textoGeneral: '#c8c0a8', svgColor: '#e8c766' }),
  theme('smokyWhiskey', 'Smoky Whiskey', '🥃', 'luxury', TAGS.premium, { interfaz: '#110d09', headingBg: '#17120d', tarjetas: '#201913', tablas: '#2e251c', botones: '#c27a2c', highlight: '#e4a85e', titulos: '#fbf2e6', etiquetas: '#eedcc3', textoGeneral: '#cfbfaa', svgColor: '#e4a85e' }),
  theme('cocoaLuxury', 'Cocoa Luxury', '🍫', 'luxury', TAGS.luxury, { interfaz: '#110c0a', headingBg: '#18110e', tarjetas: '#1f1713', tablas: '#2e231d', botones: '#a8714f', highlight: '#efd9bf', titulos: '#fdf6ee', etiquetas: '#ecdccb', textoGeneral: '#cdbeb1', svgColor: '#e3c4a2' }),
  theme('royalAmethyst', 'Royal Amethyst', '🍇', 'luxury', TAGS.royal, { interfaz: '#0f0b16', headingBg: '#150f1f', tarjetas: '#1d162a', tablas: '#2c223d', botones: '#8b4fe0', highlight: '#c9a5ff', titulos: '#f8f3ff', etiquetas: '#e5d9fb', textoGeneral: '#c4bad6', svgColor: '#c9a5ff' }),
  theme('midnightSapphire', 'Midnight Sapphire', '💎', 'luxury', TAGS.elegant, { interfaz: '#090d18', headingBg: '#0e1322', tarjetas: '#131a2d', tablas: '#1d263e', botones: '#2f7bf5', highlight: '#5fd3ff', titulos: '#f3f7ff', etiquetas: '#d8e4fb', textoGeneral: '#b5c0d9', svgColor: '#5fd3ff' }),
  theme('velvetRuby', 'Velvet Ruby', '🍷', 'luxury', TAGS.premium, { interfaz: '#12090c', headingBg: '#190d11', tarjetas: '#231419', tablas: '#342026', botones: '#c2304f', highlight: '#f28ba0', titulos: '#fff2f5', etiquetas: '#f6d6dd', textoGeneral: '#d4bcc2', svgColor: '#f28ba0' }),
  theme('champagneNoir', 'Champagne Noir', '🥂', 'luxury', TAGS.elegant, { interfaz: '#0e0d0c', headingBg: '#151312', tarjetas: '#1c1a18', tablas: '#2a2724', botones: '#d8b98a', highlight: '#f0dcb8', titulos: '#fdfaf4', etiquetas: '#eee3d0', textoGeneral: '#cbc3b6', svgColor: '#f0dcb8' }),
  theme('platinumSlate', 'Platinum Slate', '🪙', 'luxury', TAGS.minimal, { interfaz: '#0e1012', headingBg: '#14171a', tarjetas: '#1a1e22', tablas: '#252a30', botones: '#a9b4c2', highlight: '#dfe6ee', titulos: '#ffffff', etiquetas: '#e3e8ee', textoGeneral: '#bcc3cc', svgColor: '#cfd8e3' }),

  // ---------- Neón & Cyber (5) ----------
  theme('cyberpunkNeon', 'Cyberpunk Neon', '⚡', 'neon', TAGS.cyber, { interfaz: '#0c0814', headingBg: '#120c1e', tarjetas: '#1c142c', tablas: '#2b2040', botones: '#c026d3', highlight: '#22e4f0', titulos: '#fbf5ff', etiquetas: '#ead8fb', textoGeneral: '#c4b8d6', svgColor: '#22e4f0' }),
  theme('synthwaveDusk', 'Synthwave Dusk', '🌆', 'neon', TAGS.neon, { interfaz: '#100a18', headingBg: '#170e22', tarjetas: '#20152e', tablas: '#2e1f41', botones: '#ff3d9a', highlight: '#ffb86b', titulos: '#fff4fb', etiquetas: '#f6d7ea', textoGeneral: '#d1bccd', svgColor: '#ffb86b' }),
  theme('matrixCode', 'Matrix Code', '💻', 'neon', TAGS.cyber, { interfaz: '#060b08', headingBg: '#0a110c', tarjetas: '#101913', tablas: '#19261d', botones: '#1fcf6a', highlight: '#5dff9f', titulos: '#effff5', etiquetas: '#c9f5da', textoGeneral: '#a9c8b5', svgColor: '#5dff9f' }),
  theme('neonCyan', 'Neon Cyan', '🌐', 'neon', TAGS.neon, { interfaz: '#070d12', headingBg: '#0b141b', tarjetas: '#0f1b24', tablas: '#162733', botones: '#00c2e0', highlight: '#6ff3ff', titulos: '#effcff', etiquetas: '#c8eef6', textoGeneral: '#a8c4cf', svgColor: '#6ff3ff' }),
  theme('ultravioletPulse', 'Ultraviolet Pulse', '🔮', 'neon', TAGS.isNew, { interfaz: '#0b0a17', headingBg: '#110f22', tarjetas: '#191630', tablas: '#252144', botones: '#7c4dff', highlight: '#b4ff4a', titulos: '#f6f4ff', etiquetas: '#dcd6fb', textoGeneral: '#bdb7d9', svgColor: '#b4ff4a' }),

  // ---------- Naturales (5) ----------
  theme('forestTrail', 'Forest Trail', '🌲', 'nature', TAGS.natural, { interfaz: '#09100c', headingBg: '#0e1711', tarjetas: '#131e17', tablas: '#1c2a21', botones: '#3f9a5f', highlight: '#9be37a', titulos: '#f1fbf4', etiquetas: '#d4efda', textoGeneral: '#b3c8ba', svgColor: '#9be37a' }),
  theme('auroraMint', 'Aurora Mint', '🌿', 'nature', TAGS.isNew, { interfaz: '#081010', headingBg: '#0c1716', tarjetas: '#111e1d', tablas: '#192a28', botones: '#14b8a6', highlight: '#5eead4', titulos: '#effcfa', etiquetas: '#cbf3ec', textoGeneral: '#a9c9c4', svgColor: '#5eead4' }),
  theme('deepPacific', 'Deep Pacific', '🌊', 'nature', TAGS.ocean, { interfaz: '#071017', headingBg: '#0b1620', tarjetas: '#101e2a', tablas: '#172a3a', botones: '#1593a8', highlight: '#7fe0d0', titulos: '#eefaff', etiquetas: '#cbe9f2', textoGeneral: '#a9c3cf', svgColor: '#7fe0d0' }),
  theme('arcticGlacier', 'Arctic Glacier', '❄️', 'nature', TAGS.fresh, { interfaz: '#0b1117', headingBg: '#10181f', tarjetas: '#152029', tablas: '#1e2c38', botones: '#5ab8e8', highlight: '#b5ecff', titulos: '#f4fbff', etiquetas: '#d8eef8', textoGeneral: '#b5c7d3', svgColor: '#b5ecff' }),
  theme('sageOlive', 'Sage Olive', '🫒', 'nature', TAGS.natural, { interfaz: '#0e100b', headingBg: '#141710', tarjetas: '#1a1e15', tablas: '#252a1e', botones: '#8a9a4b', highlight: '#c9d88c', titulos: '#f8fbef', etiquetas: '#e2e9cb', textoGeneral: '#c0c6b0', svgColor: '#c9d88c' }),

  // ---------- Nocturnos (5) ----------
  theme('sakuraNight', 'Sakura Night', '🌸', 'night', TAGS.premium, { interfaz: '#110b12', headingBg: '#18101a', tarjetas: '#1f1522', tablas: '#2d2032', botones: '#e0609b', highlight: '#f5a9cc', titulos: '#fff4fa', etiquetas: '#f4d8e6', textoGeneral: '#d0bdc8', svgColor: '#f5a9cc' }),
  theme('deepSpace', 'Deep Space', '🌌', 'night', TAGS.night, { interfaz: '#07080f', headingBg: '#0c0e18', tarjetas: '#131623', tablas: '#1f2335', botones: '#5b6cff', highlight: '#a3b0ff', titulos: '#f3f4ff', etiquetas: '#d9ddfb', textoGeneral: '#b5b9d3', svgColor: '#a3b0ff' }),
  theme('lunarSlate', 'Lunar Slate', '🌙', 'night', TAGS.minimal, { interfaz: '#0d0f12', headingBg: '#13161a', tarjetas: '#191c21', tablas: '#252930', botones: '#617086', highlight: '#c3cede', titulos: '#f7f9fc', etiquetas: '#dde3eb', textoGeneral: '#b8bfca', svgColor: '#c3cede' }),
  theme('inkIndigo', 'Ink Indigo', '✒️', 'night', TAGS.night, { interfaz: '#0a0a14', headingBg: '#0f0f1e', tarjetas: '#16162a', tablas: '#23233e', botones: '#6358f0', highlight: '#a5b4fc', titulos: '#f5f5ff', etiquetas: '#dcdcfb', textoGeneral: '#b8b8d6', svgColor: '#a5b4fc' }),
  theme('highContrast', 'Alto Contraste', '◐', 'night', TAGS.access, { interfaz: '#000000', headingBg: '#0a0a0a', tarjetas: '#111111', tablas: '#202020', botones: '#ffd400', highlight: '#ffe866', titulos: '#ffffff', etiquetas: '#ffffff', textoGeneral: '#e6e6e6', svgColor: '#ffe866' }),
];

export const DEFAULT_THEME_ID = 'sahwaOriginal';
export const DEFAULT_THEME_COLORS: ThemeColors = { ...THEME_PRESETS.find((p) => p.id === DEFAULT_THEME_ID)!.colors };

/** Mapa { id: { label, colors } } con la forma que ya usan las Configuraciones. */
export const COLOR_PRESETS_MAP: Record<string, { label: string; colors: ThemeColors }> = Object.fromEntries(
  THEME_PRESETS.map((p) => [p.id, { label: `${p.icon} ${p.name}`, colors: p.colors }]),
);

const norm = (v: unknown) => String(v || '').trim().toLowerCase();
/** Id del tema cuyos colores coinciden exactamente con `colors`, o null si es personalizado. */
export function findThemeId(colors: Partial<ThemeColors> | null | undefined): string | null {
  if (!colors) return null;
  const keys = Object.keys(DEFAULT_THEME_COLORS) as (keyof ThemeColors)[];
  const hit = THEME_PRESETS.find((p) => keys.every((k) => norm(p.colors[k]) === norm(colors[k])));
  return hit ? hit.id : null;
}
