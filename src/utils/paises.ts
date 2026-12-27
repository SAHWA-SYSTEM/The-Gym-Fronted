// Países (ISO 3166-1) con su nombre en el idioma activo, sin tablas que traducir a mano.
const CODIGOS = 'AF AL DE AD AO AG SA DZ AR AM AU AT AZ BS BD BB BH BE BZ BJ BY BO BA BW BR BN BG BF BI BT CV KH CM CA QA TD CL CN CY CO KM CG CD KP KR CR CI HR CU DK DM EC EG SV AE ER SK SI ES US EE SZ ET PH FI FJ FR GA GM GE GH GD GR GT GN GQ GW GY HT HN HU IN ID IQ IR IE IS IL IT JM JP JO KZ KE KG KI KW LA LS LV LB LR LY LI LT LU MK MG MY MW MV ML MT MA MU MR MX FM MD MC MN ME MZ MM NA NR NP NI NE NG NO NZ OM NL PK PW PS PA PG PY PE PL PT PR GB CF CZ DO RW RO RU WS KN SM VC LC ST SN RS SC SL SG SY SO LK ZA SD SS SE CH SR TH TZ TJ TL TG TO TT TN TM TR TV UA UG UY UZ VU VA VE VN YE DJ ZM ZW HK TW MO'.split(' ');

export function listaPaises(idioma: string): { valor: string; texto: string }[] {
  const nombres = new Intl.DisplayNames([idioma], { type: 'region' });
  return CODIGOS.map((c) => ({ valor: c, texto: nombres.of(c) ?? c })).sort((a, b) => a.texto.localeCompare(b.texto, idioma));
}

/** País probable según el idioma del equipo («es-MX» → MX); México si no se sabe. */
export function paisProbable(): string {
  for (const l of navigator.languages ?? []) {
    const region = l.split('-')[1]?.toUpperCase();
    if (region && CODIGOS.includes(region)) return region;
  }
  return 'MX';
}

/** Teléfono de cualquier país: 7 a 15 dígitos (norma E.164), con «+» opcional al inicio. */
/** Lo que se puede escribir en un campo de teléfono: «+» solo al inicio, números y espacios. */
export const escribirTelefono = (v: string) => v.replace(/(?!^)\+|[^\d\s+()-]/g, '').replace(/\s{2,}/g, ' ').trimStart().slice(0, 22);

/** Código postal de cualquier país (hay países que no usan). */
export const esCodigoPostal = (v: string) => /^[\p{L}\d][\p{L}\d\s-]{0,11}$/u.test(v.trim());

export const esTelefono = (v: string) => /^\+?\d{7,15}$/.test(v.replace(/[\s().-]/g, ''));
