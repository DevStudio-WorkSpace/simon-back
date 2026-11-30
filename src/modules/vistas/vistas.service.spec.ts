import { Test, TestingModule } from '@nestjs/testing';
import { ConfigModule } from '@nestjs/config';
import { configurations } from '../../config/configuration';
import { DatabaseModule } from '../../database/database.module';
import { SimonStoreService } from '../../database/simon-store.service';
import { OrdenesService } from '../ordenes/ordenes.service';
import { VistasModule } from './vistas.module';
import { VistasService } from './vistas.service';

describe('VistasService (T05)', () => {
  let service: VistasService;
  let store: SimonStoreService;
  let ordenesService: OrdenesService;

  beforeEach(async () => {
    const moduleRef: TestingModule = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true, load: configurations }),
        DatabaseModule,
        VistasModule,
      ],
    }).compile();

    service = moduleRef.get(VistasService);
    store = moduleRef.get(SimonStoreService);
    ordenesService = moduleRef.get(OrdenesService);
    const fixedDate = new Date('2026-11-25T14:00:00.000Z');
    store.setClock(() => fixedDate);
    store.resetMemoryDataset(fixedDate);
  });

  afterEach(() => {
    ordenesService.onModuleDestroy();
  });

  it('clasifica 9:05 como a tiempo y 9:06 como tardanza', async () => {
    const puntualidad = await service.obtenerPuntualidad('TV-SALA-01');

    const lucia = puntualidad.onTimeList.find(
      (item) => item.technicianName === 'Lucía Herrera',
    );
    expect(lucia).toBeDefined();
    expect(lucia?.arrivalTime).toBe('9:05');

    expect(puntualidad.tardinessCountToday).toBe(2);
    expect(puntualidad.anonymousTardinessBadge).toBe(2);
    expect(puntualidad.totalTardinessMinutes).toBe(25);
  });

  it('no devuelve nombres de quienes llegaron tarde en ninguna parte de puntualidad', async () => {
    const puntualidad = await service.obtenerPuntualidad('TV-SALA-01');
    const serialized = JSON.stringify(puntualidad);

    expect(serialized).not.toContain('Sebastián Flores');
    expect(serialized).not.toContain('Elena Medina');
  });

  it('excluye servicios anulados y cerrados de los conteos y de la tabla', async () => {
    const servicios = await service.obtenerServicios('TV-SALA-01');

    expect(servicios.metrics.totalToday).toBe(9);
    expect(servicios.items).toHaveLength(9);

    const numeros = servicios.items.map((i) => i.orderNumber);
    expect(numeros).not.toContain('OS-0210');
    expect(numeros).not.toContain('OS-0211');

    expect(servicios.items[0]?.priority).toBe('urgente');
    expect(servicios.items[1]?.priority).toBe('urgente');
    expect(servicios.items[servicios.items.length - 1]?.state).toBe(
      'terminado',
    );
  });

  it('muestra un servicio sin tecnico como Sin técnico', async () => {
    const servicios = await service.obtenerServicios('TV-SALA-01');
    const sinTecnico = servicios.items.find((i) => i.orderNumber === 'OS-0208');

    expect(sinTecnico).toBeDefined();
    expect(sinTecnico?.state).toBe('sin_tecnico');
    expect(sinTecnico?.stateLabel).toBe('Sin técnico');
    expect(sinTecnico?.technicianName).toBe('Sin técnico');
    expect(servicios.metrics.unassignedCount).toBe(1);
  });

  it('devuelve exactamente tres personas en el ranking del mes', async () => {
    const ranking = await service.obtenerRanking('TV-SALA-01');
    expect(ranking.contributors).toHaveLength(3);
    expect(ranking.contributors.map((c) => c.position)).toEqual([1, 2, 3]);
  });

  it('incluye en la marquesina manuales vigentes mas automaticos de urgente y sin tecnico con urgentes primero', async () => {
    const marquesina = await service.obtenerMarquesina('TV-SALA-01');

    expect(marquesina.length).toBeGreaterThanOrEqual(5);
    expect(marquesina[0]?.type).toBe('urgente');
    expect(marquesina[0]?.origin).toBe('automatico');
    expect(
      marquesina.some(
        (m) => m.origin === 'automatico' && m.text.includes('OS-0208'),
      ),
    ).toBe(true);
    expect(marquesina.some((m) => m.origin === 'manual')).toBe(true);
  });
});
