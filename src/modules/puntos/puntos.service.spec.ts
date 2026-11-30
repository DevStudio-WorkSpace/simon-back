import { Test, TestingModule } from '@nestjs/testing';
import { ConfigModule } from '@nestjs/config';
import { configurations } from '../../config/configuration';
import { DatabaseModule } from '../../database/database.module';
import { SimonStoreService } from '../../database/simon-store.service';
import { PuntosModule } from './puntos.module';
import { PuntosService } from './puntos.service';

describe('PuntosService (T09)', () => {
  let service: PuntosService;
  let store: SimonStoreService;

  beforeEach(async () => {
    const moduleRef: TestingModule = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true, load: configurations }),
        DatabaseModule,
        PuntosModule,
      ],
    }).compile();

    service = moduleRef.get(PuntosService);
    store = moduleRef.get(SimonStoreService);
    const fixedDate = new Date('2026-11-25T12:00:00.000Z');
    store.setClock(() => fixedDate);
    store.resetMemoryDataset(fixedDate);
  });

  it('calcula subtotales de Actitud y Aptitud, Mas pesa y Crecio frente al mes anterior', async () => {
    const resumen = await service.obtenerResumenMensual('2026-11');
    expect(resumen.monthName).toBe('Noviembre');
    expect(resumen.summaries.length).toBe(10);

    const primero = resumen.summaries[0];
    expect(primero).toBeDefined();
    expect(primero.attitudeSubtotal).toBe(
      primero.breakdown.punctuality + primero.breakdown.attendance,
    );
    expect(primero.aptitudeSubtotal).toBe(
      primero.breakdown.training + primero.breakdown.services,
    );
    expect(primero.totalPoints).toBe(
      primero.attitudeSubtotal + primero.aptitudeSubtotal,
    );
    expect([
      'Puntualidad',
      'Asistencia',
      'Capacitación',
      'Servicios',
    ]).toContain(primero.dominantFactor);
    expect(typeof primero.growthHighlight.gain).toBe('number');
  });

  it('registra cada punto con su regla_id, origen_tipo y origen_id, y respeta cambios configurables', async () => {
    const mateoId = '30000000-0000-4000-8000-000000000001';
    const puntosAntes = await service.obtenerPuntosPorPersona(
      mateoId,
      '2026-11',
    );
    expect(puntosAntes.length).toBeGreaterThan(0);
    expect(
      puntosAntes.every(
        (p) =>
          p.regla_id !== null &&
          p.origen_id !== null &&
          [
            'marcacion_puntual',
            'asistencia_sin_falta',
            'examen_capacitacion',
            'servicio_cerrado',
          ].includes(p.origen_tipo),
      ),
    ).toBe(true);

    const resumenAntes = await service.obtenerResumenMensual('2026-11');
    const mateoAntes = resumenAntes.summaries.find(
      (s) => s.personaId === mateoId,
    )!;

    await service.actualizarRegla('40000000-0000-4000-8000-000000000003', {
      puntos: 80,
    });

    const resumenDespues = await service.obtenerResumenMensual('2026-11');
    const mateoDespues = resumenDespues.summaries.find(
      (s) => s.personaId === mateoId,
    )!;

    expect(mateoDespues.breakdown.training).toBeGreaterThan(
      mateoAntes.breakdown.training,
    );
  });
});
