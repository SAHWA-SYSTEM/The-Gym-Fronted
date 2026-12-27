import { describe, expect, it } from 'vitest';
import {
  calcularRachaSinApertura,
  construirCalendarioMes,
  normalizarCalendarioServidor,
} from '@/utils/calendarioAsistencia';

describe('calendarioAsistencia (fines de semana y días sin apertura)', () => {
  it('marca fines de semana y hoy cerrado como "cerrado" sin rojo ni conteo inflado', () => {
    // Diciembre 2026: sáb 5, dom 6, sáb 12, dom 13, sáb 19, dom 20 (hoy).
    const cerradosDic = ['2026-12-05', '2026-12-06', '2026-12-12', '2026-12-13', '2026-12-19', '2026-12-20'];
    const asistencias = ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18'];

    const res = construirCalendarioMes({
      anio: 2026,
      mes: 12,
      hoy: '2026-12-20',
      fechasAsistencia: asistencias,
      fechaInscripcion: '2026-12-12',
      fechasSinApertura: cerradosDic,
      hoySinApertura: true,
    });

    const porDia = new Map(res.dias.map((d) => [d.fecha, d]));

    // Antes de inscripción permanece neutro ('futuro')
    expect(porDia.get('2026-12-05')?.estado).toBe('futuro');
    // Fines de semana desde inscripción: 'cerrado', nunca 'falto' ni 'asistio'
    expect(porDia.get('2026-12-12')?.estado).toBe('cerrado');
    expect(porDia.get('2026-12-13')?.estado).toBe('cerrado');
    expect(porDia.get('2026-12-19')?.estado).toBe('cerrado');
    // Hoy (domingo cerrado) -> 'cerrado' con esHoy: true
    expect(porDia.get('2026-12-20')?.estado).toBe('cerrado');
    expect(porDia.get('2026-12-20')?.esHoy).toBe(true);
    // Asistencias reales intactas y sin faltas ni conteo inflado
    expect(res.asistidos).toBe(5);
    expect(res.faltas).toBe(0);
    expect(res.cerrados).toBe(4);
    expect(res.registrados).toBe(5);
    expect(res.porcentaje).toBe(100);
  });

  it('conserva estado "asistio" cuando el socio sí registró asistencia real en un día cerrado', () => {
    const res = construirCalendarioMes({
      anio: 2026,
      mes: 12,
      hoy: '2026-12-20',
      fechasAsistencia: ['2026-12-18', '2026-12-19'], // sábado 19 cerrado con asistencia real
      fechaInscripcion: '2026-12-18',
      fechasSinApertura: ['2026-12-19', '2026-12-20'],
      hoySinApertura: true,
    });

    const porDia = new Map(res.dias.map((d) => [d.fecha, d]));
    expect(porDia.get('2026-12-19')?.estado).toBe('asistio');
    expect(porDia.get('2026-12-20')?.estado).toBe('cerrado');
    expect(res.asistidos).toBe(2);
    expect(res.faltas).toBe(0);
    expect(res.cerrados).toBe(1);
  });

  it('mantiene la racha consecutiva intacta en fines de semana cerrados sin inflar asistencias', () => {
    const cerrados = new Set(['2026-12-12', '2026-12-13', '2026-12-16', '2026-12-19', '2026-12-20']);
    const esSinApertura = (f: string) => cerrados.has(f);

    // Asistió vie 11, lun 14, mar 15, jue 17 (mié 16 festivo cerrado), vie 18. Hoy es dom 20 (cerrado).
    const r = calcularRachaSinApertura({
      fechasAsistencia: ['2026-12-11', '2026-12-14', '2026-12-15', '2026-12-17', '2026-12-18'],
      hoy: '2026-12-20',
      esSinApertura,
    });

    expect(r.rachaActual).toBe(5);
    expect(r.mejorRacha).toBe(5);
    expect(r.asistenciasReales).toBe(5);

    // Si falta el lunes 21 (abierto) y hoy ya es martes 22 -> rachaActual se reinicia a 0, mejorRacha sigue en 5.
    const rota = calcularRachaSinApertura({
      fechasAsistencia: ['2026-12-11', '2026-12-14', '2026-12-15', '2026-12-17', '2026-12-18'],
      hoy: '2026-12-22',
      esSinApertura,
    });
    expect(rota.rachaActual).toBe(0);
    expect(rota.mejorRacha).toBe(5);
  });

  it('normalizarCalendarioServidor preserva días cerrados y detecta esHoy cuando hoy está cerrado', () => {
    const celdas = normalizarCalendarioServidor({
      anio: 2026,
      mes: 12,
      fechaInscripcion: '2026-12-17',
      fechasSinApertura: ['2026-12-19', '2026-12-20'],
      items: [
        { dia: 17, estado: 'sin_registro', fecha: '2026-12-17', esHoy: false },
        { dia: 18, estado: 'asistio', fecha: '2026-12-18', esHoy: false },
        { dia: 19, estado: 'cerrado', fecha: '2026-12-19', esHoy: false },
        { dia: 20, estado: 'cerrado', fecha: '2026-12-20', esHoy: true },
        { dia: 21, estado: 'futuro', fecha: '2026-12-21', esHoy: false },
      ],
    });

    expect(celdas.map((c) => c.estado)).toEqual(['falto', 'asistio', 'cerrado', 'cerrado', 'futuro']);
    expect(celdas[3]?.esHoy).toBe(true);
  });
});
