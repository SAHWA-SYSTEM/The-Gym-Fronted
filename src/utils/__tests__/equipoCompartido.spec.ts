import { beforeEach, describe, expect, it } from 'vitest';
import { esEquipoCompartido, marcarEquipoCompartido, peticionLogout } from '../equipoCompartido';
import { avisoPospuesto, marcarVersionPendiente, versionPendiente } from '../../pwa/nuevaVersion';

const cuerpo = (init: RequestInit) => (init.body ? JSON.parse(String(init.body)) : null);

describe('equipoCompartido', () => {
  beforeEach(() => localStorage.clear());

  it('la marca se guarda por dispositivo y se puede quitar', () => {
    expect(esEquipoCompartido()).toBe(false);
    marcarEquipoCompartido(true);
    expect(esEquipoCompartido()).toBe(true);
    marcarEquipoCompartido(false);
    expect(esEquipoCompartido()).toBe(false);
  });

  it('en un equipo personal el logout solo envía el endpoint (el push sigue llegando)', () => {
    const init = peticionLogout('Bearer abc', 'https://push.test/1');
    expect(init.method).toBe('POST');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer abc');
    expect(cuerpo(init)).toEqual({ push_endpoint: 'https://push.test/1' });
  });

  it('en un equipo compartido el logout pide desvincular el push', () => {
    marcarEquipoCompartido(true);
    expect(cuerpo(peticionLogout('abc', 'https://push.test/1'))).toEqual({ push_endpoint: 'https://push.test/1', push_desvincular: true });
  });

  it('sin suscripción push no envía cuerpo', () => {
    marcarEquipoCompartido(true);
    const init = peticionLogout('abc', null);
    expect(init.body).toBeUndefined();
    expect((init.headers as Record<string, string>)['Content-Type']).toBeUndefined();
  });
});

describe('nuevaVersion', () => {
  it('una versión nueva vuelve a mostrar el aviso aunque se haya pospuesto el anterior', () => {
    marcarVersionPendiente('v2');
    avisoPospuesto.value = true;
    marcarVersionPendiente('v2');
    expect(avisoPospuesto.value).toBe(true);
    marcarVersionPendiente('v3');
    expect(versionPendiente.value).toBe('v3');
    expect(avisoPospuesto.value).toBe(false);
  });
});
