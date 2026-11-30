import { buildSeedDataset } from './seed-builder';

describe('Seed T03 (buildSeedDataset)', () => {
  const referenceDate = new Date('2026-11-25T14:00:00.000Z');
  const dataset = buildSeedDataset(referenceDate);

  it('incluye 10 personas ficticias activas', () => {
    expect(dataset.personas).toHaveLength(10);
    expect(dataset.personas.every((p) => p.activo)).toBe(true);
  });

  it('incluye 9 servicios visibles del dia con todos los estados y 2 urgentes', () => {
    const visiblesHoy = dataset.servicios_copia.filter(
      (s) =>
        s.fecha === '2026-11-25' &&
        s.estado !== 'Cerrado' &&
        s.estado !== 'Anulado',
    );
    expect(visiblesHoy).toHaveLength(9);

    const urgentes = visiblesHoy.filter((s) => s.prioridad === 'Urgente');
    expect(urgentes).toHaveLength(2);

    const estadosPresentes = new Set(visiblesHoy.map((s) => s.estado));
    expect(estadosPresentes).toEqual(
      new Set([
        'Sin técnico',
        'Programado',
        'Atendiendo',
        'Espera',
        'Terminado',
      ]),
    );
  });

  it('incluye marcaciones de 10 personas durante 3 semanas con tardanzas y una falta', () => {
    const marcacionesNov = dataset.marcaciones_copia.filter((m) =>
      m.fecha.startsWith('2026-11'),
    );
    expect(marcacionesNov.length).toBeGreaterThanOrEqual(110);

    const tardanzas = marcacionesNov.filter((m) => m.estado === 'tardanza');
    expect(tardanzas.length).toBeGreaterThan(0);

    const faltas = dataset.marcaciones_copia.filter(
      (m) => m.estado === 'falta',
    );
    expect(faltas).toHaveLength(1);
  });

  it('incluye notas de 3 actividades de capacitacion y puntos de dos meses', () => {
    const actividadesCap = new Set(dataset.notas_copia.map((n) => n.actividad));
    expect(actividadesCap.size).toBe(3);

    const puntosActual = dataset.puntos.filter((p) =>
      p.fecha.startsWith('2026-11'),
    );
    const puntosAnterior = dataset.puntos.filter((p) =>
      p.fecha.startsWith('2026-10'),
    );
    expect(puntosActual.length).toBeGreaterThan(0);
    expect(puntosAnterior.length).toBeGreaterThan(0);
  });

  it('incluye meta comercial, 1 anuncio, 5 mensajes de marquesina, 4 actividades internas con bitacora y 1 disponible', () => {
    expect(dataset.metas).toHaveLength(1);
    expect(dataset.anuncios).toHaveLength(1);
    expect(dataset.marquesina).toHaveLength(5);

    const asignadas = dataset.actividades.filter(
      (a) => a.responsable_id !== null,
    );
    const disponibles = dataset.actividades.filter(
      (a) => a.responsable_id === null,
    );
    expect(asignadas).toHaveLength(4);
    expect(disponibles).toHaveLength(1);
    expect(dataset.actividad_registros.length).toBeGreaterThanOrEqual(4);
  });
});
