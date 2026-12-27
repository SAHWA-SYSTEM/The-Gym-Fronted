import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import pt from '../pt.json';
import fr from '../fr.json';

// La portada, el acceso y los controles comunes deben estar completos en todos los idiomas.
const archivos = (d: string): string[] => readdirSync(d).flatMap((f) => {
  const p = join(d, f);
  return statSync(p).isDirectory() ? (f === '__tests__' ? [] : archivos(p)) : /\.(vue|ts)$/.test(f) && f !== 'RegisterTrainer.vue' ? [p] : [];
});

describe('traducciones de lo público', () => {
  it('ningún texto se queda sin portugués o francés', () => {
    const faltan = new Set<string>();
    for (const p of [...archivos('src/landing'), ...archivos('src/components/ui')]) {
      for (const m of readFileSync(p, 'utf8').matchAll(/\$?\btx\(\s*'((?:[^'\\]|\\.)*)'\s*,\s*'/g)) {
        const es = m[1]!.replace(/\\(.)/g, '$1');
        if (!(es in pt) || !(es in fr)) faltan.add(es);
      }
    }
    expect([...faltan]).toEqual([]);
  });
});
