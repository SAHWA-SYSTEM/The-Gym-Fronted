import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  claveDeTipo,
  crearDetectorNuevos,
  enHorarioSilencioso,
  notasDeTono,
  tonoParaTipo,
} from '../sonidosNotificacion';
import { CANALES_ANDROID, canalParaTipo } from '../../native/canalesNotificacion';

describe('sonidosNotificacion', () => {
  afterEach(() => vi.useRealTimers());

  it('normaliza el tipo a la clave de preferencia', () => {
    expect(claveDeTipo('payment')).toBe('payments');
    expect(claveDeTipo('memberships')).toBe('memberships');
    expect(claveDeTipo('raro')).toBe('system');
  });

  it('usa el tono predeterminado o el elegido por tipo', () => {
    vi.useFakeTimers().setSystemTime(new Date(2026, 11, 16, 12, 0));
    expect(tonoParaTipo('payment', {})).toBe('moneda');
    expect(tonoParaTipo('client', { types: [{ key: 'clients', value: true, tone: 'campana' }] })).toBe('campana');
    expect(tonoParaTipo('client', { types: [{ key: 'clients', value: true, tone: 'inventado' }] })).toBe('pulso');
  });

  it('respeta sonido general, tipo apagado, tono silencio y horario silencioso', () => {
    vi.useFakeTimers().setSystemTime(new Date(2026, 11, 16, 12, 0));
    expect(tonoParaTipo('payment', { settings: { sound: false } })).toBeNull();
    expect(tonoParaTipo('payment', { types: [{ key: 'payments', value: false }] })).toBeNull();
    expect(tonoParaTipo('system', { types: [{ key: 'system', value: true, tone: 'silencio' }] })).toBeNull();
    expect(tonoParaTipo('payment', { settings: { quietHours: true } })).toBe('moneda');
    vi.setSystemTime(new Date(2026, 11, 16, 23, 30));
    expect(enHorarioSilencioso()).toBe(true);
    expect(tonoParaTipo('payment', { settings: { quietHours: true } })).toBeNull();
  });

  it('todos los tonos empiezan con la firma SAHWA', () => {
    const firma = notasDeTono('firma');
    for (const id of ['moneda', 'ascenso', 'pulso', 'campana', 'alerta'] as const) {
      expect(notasDeTono(id).slice(0, firma.length)).toEqual(firma);
      expect(notasDeTono(id).length).toBeGreaterThan(firma.length);
    }
    expect(notasDeTono('silencio')).toEqual([]);
  });

  it('el detector solo devuelve no leídos nuevos después de la primera lista', () => {
    const d = crearDetectorNuevos<{ id: number; read?: boolean }>();
    expect(d.nuevos([{ id: 1 }, { id: 2 }])).toEqual([]);
    expect(d.nuevos([{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4, read: true }])).toEqual([{ id: 3 }]);
    expect(d.nuevos([{ id: 3 }])).toEqual([]);
    d.reiniciar();
    expect(d.nuevos([{ id: 9 }])).toEqual([]);
  });

  it('canales de Android: uno por tono y el silencioso', () => {
    vi.useFakeTimers().setSystemTime(new Date(2026, 11, 16, 12, 0));
    expect(CANALES_ANDROID.map((c) => c.id)).toContain('ff_tono_moneda');
    expect(CANALES_ANDROID.find((c) => c.id === 'ff_tono_moneda')?.sound).toBe('ff_moneda.wav');
    expect(canalParaTipo('payment', {})).toBe('ff_tono_moneda');
    expect(canalParaTipo('payment', { settings: { sound: false } })).toBe('ff_silencio');
  });
});

describe('sonido de bienvenida', () => {
  it('respeta el sonido general, el horario silencioso y el interruptor del dispositivo', async () => {
    const m = await import('@/utils/sonidosNotificacion');
    const dia = new Date(2026, 11, 17, 12, 0);
    const noche = new Date(2026, 11, 17, 23, 0);
    localStorage.removeItem('ff-sonido-bienvenida');
    expect(m.debeSonarBienvenida({ settings: { sound: true } }, dia)).toBe(true);
    expect(m.debeSonarBienvenida({ settings: { sound: false } }, dia)).toBe(false);
    expect(m.debeSonarBienvenida({ settings: { sound: true, quietHours: true } }, noche)).toBe(false);
    expect(m.debeSonarBienvenida({ settings: { sound: true, quietHours: false } }, noche)).toBe(true);
    m.fijarBienvenidaActiva(false);
    expect(m.debeSonarBienvenida({ settings: { sound: true } }, dia)).toBe(false);
    m.fijarBienvenidaActiva(true);
    expect(m.bienvenidaActiva()).toBe(true);
  });

  it('termina antes del fundido del splash y no se distorsiona', async () => {
    const { NOTAS_ENTRADA, PICO_ENTRADA, FRECUENCIA_MUESTREO: sr, renderizarEntrada } = await import('@/utils/sonidoEntrada');
    const onda = renderizarEntrada(NOTAS_ENTRADA);
    const fin = onda.length / sr;
    expect(fin).toBeLessThan(3.8); // el fundido empieza a los 3.75 s
    expect(fin).toBeGreaterThan(2.5);
    let pico = 0;
    let salto = 0;
    onda.forEach((x, i) => { pico = Math.max(pico, Math.abs(x)); if (i) salto = Math.max(salto, Math.abs(x - onda[i - 1]!)); });
    expect(pico).toBeCloseTo(PICO_ENTRADA, 3);
    expect(salto).toBeLessThan(0.2); // sin chasquidos
    expect(Math.abs(onda[0]!)).toBeLessThan(0.001);
    expect(Math.abs(onda[onda.length - 1]!)).toBeLessThan(0.001);
    // Rango que la bocina de un celular sí reproduce, sin agudos metálicos.
    expect(NOTAS_ENTRADA.every((n) => n.f >= 290 && n.f <= 1000)).toBe(true);
  });

  it('ofrece una cadencia breve en movimiento reducido que termina antes del splash reducido', async () => {
    const { NOTAS_ENTRADA_REDUCIDA } = await import('@/utils/sonidoEntrada');
    const { DURACION_SPLASH_REDUCIDA_MS } = await import('@/components/ui/splashTiempos');
    const fin = Math.max(...NOTAS_ENTRADA_REDUCIDA.map((n) => n.t + n.d));
    expect(fin).toBeLessThan(DURACION_SPLASH_REDUCIDA_MS / 1000);
  });
});

describe('sonido del logo de entrada', () => {
  it('arranca en el primer cuadro del splash', async () => {
    const { NOTAS_ENTRADA } = await import('@/utils/sonidoEntrada');
    expect(Math.min(...NOTAS_ENTRADA.map((n) => n.t))).toBe(0);
  });

  it('la prueba de Preferencias informa si no hay Web Audio', async () => {
    const { probarSonidoEntrada } = await import('@/utils/sonidosNotificacion');
    expect(['sin-audio', 'bloqueado', 'sono']).toContain(await probarSonidoEntrada());
  });

  it('toma el sonido de la sesión: después el panel ya no programa la bienvenida', async () => {
    const m = await import('@/utils/sonidosNotificacion');
    m._reiniciarSonidoEntrada();
    m.reiniciarBienvenida();
    localStorage.removeItem('ff-sonido-bienvenida');
    m.sonarLogo();
    expect(sessionStorage.getItem('ff-bienvenida-sonada')).toBe('1');
    m.reiniciarBienvenida();
    m.programarBienvenida();
    expect(sessionStorage.getItem('ff-bienvenida-sonada')).toBeNull();
    m._reiniciarSonidoEntrada();
  });

  it('con el sonido apagado no suena ni deja sonar al panel', async () => {
    const m = await import('@/utils/sonidosNotificacion');
    m._reiniciarSonidoEntrada();
    m.reiniciarBienvenida();
    m.fijarBienvenidaActiva(false);
    m.sonarLogo();
    expect(sessionStorage.getItem('ff-bienvenida-sonada')).toBeNull();
    m.fijarBienvenidaActiva(true);
    m.programarBienvenida();
    expect(sessionStorage.getItem('ff-bienvenida-sonada')).toBeNull();
    m._reiniciarSonidoEntrada();
  });
});
