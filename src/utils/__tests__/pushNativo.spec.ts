import { describe, expect, it, vi, beforeEach } from 'vitest';

const estado = { nativo: false, plataforma: 'web', plugins: new Set<string>() };

vi.mock('@capacitor/core', () => ({
  Capacitor: {
    isNativePlatform: () => estado.nativo,
    getPlatform: () => estado.plataforma,
    isPluginAvailable: (n: string) => estado.plugins.has(n),
  },
  registerPlugin: () => ({ fcmDisponible: async () => ({ disponible: false }), createChannel: async () => {} }),
}));
vi.mock('@capacitor/push-notifications', () => ({
  PushNotifications: {
    checkPermissions: async () => ({ receive: 'granted' }),
    unregister: vi.fn(async () => {}),
    addListener: vi.fn(async () => ({ remove: async () => {} })),
  },
}));

import { canalNativo, endpointNativoActual, esPushNativo, pushNativoListo, quitarRegistroNativo } from '@/native/pushNativo';

describe('pushNativo', () => {
  beforeEach(() => {
    localStorage.clear();
    estado.nativo = false;
    estado.plataforma = 'web';
    estado.plugins = new Set();
  });

  it('en el navegador no hay push nativo ni endpoint', async () => {
    expect(esPushNativo()).toBe(false);
    expect(canalNativo()).toBeNull();
    expect(endpointNativoActual()).toBeNull();
    expect(await pushNativoListo()).toBe(false);
  });

  it('en Android el endpoint es fcm:<token> y se borra al quitar el registro', async () => {
    estado.nativo = true;
    estado.plataforma = 'android';
    estado.plugins = new Set(['PushNotifications']);
    localStorage.setItem('ff_push_nativo_token', 'tok-abc');
    expect(esPushNativo()).toBe(true);
    expect(endpointNativoActual()).toBe('fcm:tok-abc');
    await quitarRegistroNativo();
    expect(endpointNativoActual()).toBeNull();
  });

  it('un APK sin el plugin de verificación (o sin Firebase) no intenta registrarse', async () => {
    estado.nativo = true;
    estado.plataforma = 'android';
    estado.plugins = new Set(['PushNotifications']);
    expect(await pushNativoListo()).toBe(false);
    estado.plugins.add('SahwaNativo');
    expect(await pushNativoListo()).toBe(false); // fcmDisponible → false (sin google-services.json)
  });

  it('en iOS usa APNs', async () => {
    estado.nativo = true;
    estado.plataforma = 'ios';
    estado.plugins = new Set(['PushNotifications']);
    localStorage.setItem('ff_push_nativo_token', 'a'.repeat(64));
    expect(endpointNativoActual()).toBe('apns:' + 'a'.repeat(64));
    expect(await pushNativoListo()).toBe(true);
  });
});
