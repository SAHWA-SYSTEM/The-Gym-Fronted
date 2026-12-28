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

  it('cada golpe cae con su foto y el acorde final con el nombre', async () => {
    const { GOLPES } = await import('../../../scripts/entrada/musica');
    const { NOMBRE_S, VENTANAS_S } = await import('@/components/ui/splashTiempos');
    expect(GOLPES.map((g) => g.t)).toEqual([...VENTANAS_S, NOMBRE_S]);
    // Lo que canta va en el rango que la bocina de un celular sí reproduce.
    expect(GOLPES.every((g) => [...g.acorde, g.canto].every((f) => f >= 290 && f <= 1200))).toBe(true);
  });

  it('termina antes de que se quite el comienzo, también con movimiento reducido', async () => {
    const { DURACION_S, PICO } = await import('../../../scripts/entrada/musica');
    const { FIN_PANEL_S } = await import('@/utils/sonidoEntrada');
    const { DURACION_SPLASH_MS, DURACION_SPLASH_REDUCIDA_MS, SALIDA_S } = await import('@/components/ui/splashTiempos');
    expect(DURACION_S.logo).toBeLessThan(DURACION_SPLASH_MS / 1000);
    expect(DURACION_S.breve).toBeLessThan(DURACION_SPLASH_REDUCIDA_MS / 1000);
    expect(FIN_PANEL_S).toBeLessThan(SALIDA_S - 0.25);
    expect(PICO).toBeLessThanOrEqual(0.7);
  });
});

describe('sonido del logo de entrada', () => {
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
