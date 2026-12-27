import { afterEach, describe, expect, it } from 'vitest';
import { dinero, enMexico, monedaActual, regionActual, simboloMoneda, usarRegion, zonaActual } from '../region';
import { errorCurp } from '../curp';
import { enlaceWhatsApp } from '../whatsapp';

const MX = { pais: 'MX', moneda: 'MXN', zona_horaria: 'America/Monterrey' };
afterEach(() => usarRegion(MX));
const plano = (s: string) => s.replace(/\s/g, ' ');

describe('país, moneda y zona del gimnasio', () => {
  it('usa lo que manda el servidor y lo recuerda', () => {
    usarRegion({ pais: 'ES', moneda: 'EUR', zona_horaria: 'Europe/Madrid' });
    expect([regionActual(), monedaActual(), zonaActual(), simboloMoneda(), enMexico()]).toEqual(['es-ES', 'EUR', 'Europe/Madrid', '€', false]);
    expect(plano(dinero(1234.5))).toBe('1234,50 €');
    expect(JSON.parse(localStorage.getItem('sahwa-region')!)).toEqual({ pais: 'ES', moneda: 'EUR', zona: 'Europe/Madrid' });
  });
  it('respeta los decimales de cada moneda', () => {
    usarRegion({ pais: 'CL', moneda: 'CLP', zona_horaria: 'America/Santiago' });
    expect(dinero(15000)).toBe('$15.000');
    expect(plano(dinero(10, 'USD'))).toContain('10,00');
  });
  it('ignora valores rotos en lugar de fallar', () => {
    usarRegion({ pais: '<b>', moneda: 'pesos', zona_horaria: 'Marte/Uno' });
    expect([monedaActual(), zonaActual(), enMexico()]).toEqual(['MXN', 'America/Monterrey', true]);
    usarRegion(null);
    expect(dinero(500)).toBe('$500.00');
  });
  it('la CURP es opcional, pero si se escribe debe ser válida', () => {
    expect(errorCurp('')).toBe('');
    expect(errorCurp('ABC')).not.toBe('');
  });
  it('WhatsApp no agrega la clave de México a números de otro país', () => {
    usarRegion({ pais: 'CO', moneda: 'COP', zona_horaria: 'America/Bogota' });
    expect(enlaceWhatsApp('+57 300 123 4567')).toBe('https://wa.me/573001234567');
    expect(enlaceWhatsApp('300 123 4567')).toBe('https://wa.me/3001234567');
  });
});
