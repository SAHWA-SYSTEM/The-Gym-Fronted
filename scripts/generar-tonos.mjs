// Genera los WAV de los tonos de SAHWA para los canales de notificación de Android
// (android/app/src/main/res/raw/ff_<tono>.wav) desde src/data/tonosNotificacion.json, con la
// misma envolvente que usa el navegador (src/utils/sonidosNotificacion.ts).
//
// Uso: npm run tonos:generar   (después: npm run android:sync)
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const catalogo = JSON.parse(readFileSync(join(raiz, 'src/data/tonosNotificacion.json'), 'utf8'));
const destino = join(raiz, 'android/app/src/main/res/raw');
const RATE = 44100;

const onda = (w, fase) => {
  const x = fase % 1;
  if (w === 'square') return x < 0.5 ? 1 : -1;
  if (w === 'triangle') return 1 - 4 * Math.abs(x - 0.5);
  if (w === 'sawtooth') return 2 * x - 1;
  return Math.sin(2 * Math.PI * x);
};

// Igual que Web Audio: 12 ms lineales hasta v y caída exponencial hasta 0.0001 al final.
const envolvente = (n, s) => {
  if (s < 0 || s > n.d) return 0;
  const ataque = 0.012;
  if (s < ataque) return 0.0001 + (n.v - 0.0001) * (s / ataque);
  return n.v * Math.pow(0.0001 / n.v, (s - ataque) / (n.d - ataque));
};

const notasDe = (id) => {
  const cola = (catalogo.tonos[id]?.cola || []).map((n) => ({ ...n, t: n.t + catalogo.inicioCola }));
  return [...catalogo.firma, ...cola];
};

const wav = (muestras) => {
  const datos = Buffer.alloc(muestras.length * 2);
  muestras.forEach((m, i) => datos.writeInt16LE(Math.round(Math.max(-1, Math.min(1, m)) * 32767), i * 2));
  const cab = Buffer.alloc(44);
  cab.write('RIFF', 0); cab.writeUInt32LE(36 + datos.length, 4); cab.write('WAVE', 8);
  cab.write('fmt ', 12); cab.writeUInt32LE(16, 16); cab.writeUInt16LE(1, 20); cab.writeUInt16LE(1, 22);
  cab.writeUInt32LE(RATE, 24); cab.writeUInt32LE(RATE * 2, 28); cab.writeUInt16LE(2, 32); cab.writeUInt16LE(16, 34);
  cab.write('data', 36); cab.writeUInt32LE(datos.length, 40);
  return Buffer.concat([cab, datos]);
};

mkdirSync(destino, { recursive: true });
// En el sistema el volumen lo pone el usuario: se normaliza a -3 dBFS para que todos suenen parejo.
for (const id of Object.keys(catalogo.tonos)) {
  if (id === 'silencio') continue;
  const notas = notasDe(id);
  const total = Math.ceil((Math.max(...notas.map((n) => n.t + n.d)) + 0.08) * RATE);
  const muestras = new Float32Array(total);
  for (const n of notas) {
    const ini = Math.floor(n.t * RATE);
    const fin = Math.min(total, Math.ceil((n.t + n.d) * RATE));
    for (let i = ini; i < fin; i++) {
      const s = (i - ini) / RATE;
      muestras[i] += onda(n.w, n.f * s) * envolvente(n, s);
    }
  }
  const pico = muestras.reduce((m, x) => Math.max(m, Math.abs(x)), 0) || 1;
  const k = 0.708 / pico;
  const archivo = join(destino, `ff_${id}.wav`);
  writeFileSync(archivo, wav(Array.from(muestras, (x) => x * k)));
  console.log(`✔ ${archivo} (${(total / RATE).toFixed(2)} s)`);
}
