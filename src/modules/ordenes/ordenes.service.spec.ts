import { UnauthorizedException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigModule } from '@nestjs/config';
import { configurations } from '../../config/configuration';
import { DatabaseModule } from '../../database/database.module';
import { SimonStoreService } from '../../database/simon-store.service';
import { OrdenesModule } from './ordenes.module';
import { OrdenesService } from './ordenes.service';

describe('OrdenesService (T06)', () => {
  let service: OrdenesService;
  let store: SimonStoreService;
  let currentNow: Date;

  beforeEach(async () => {
    const moduleRef: TestingModule = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true, load: configurations }),
        DatabaseModule,
        OrdenesModule,
      ],
    }).compile();

    service = moduleRef.get(OrdenesService);
    store = moduleRef.get(SimonStoreService);
    currentNow = new Date('2026-11-25T10:00:00.000Z');
    store.setClock(() => currentNow);
    store.resetMemoryDataset(currentNow);
  });

  afterEach(() => {
    service.onModuleDestroy();
  });

  it('rechaza ordenes sin credenciales o con codigo de dispositivo invalido', async () => {
    await expect(
      service.procesarOrden('TV-SALA-01', { accion: 'siguiente' }, {}),
    ).rejects.toThrow(UnauthorizedException);

    await expect(
      service.procesarOrden(
        'TV-SALA-01',
        { accion: 'siguiente' },
        { deviceCodeHeader: 'CODIGO-FALSO' },
      ),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('procesa anterior, siguiente, ir_a y registra el origen correctamente', async () => {
    const sig = await service.procesarOrden(
      'TV-SALA-01',
      { accion: 'siguiente' },
      { deviceCodeHeader: 'CTRL-TV-SALA-01' },
    );
    expect(sig.currentSlide).toBe(2);
    expect(sig.vistaActual).toBe('puntualidad');

    const salto = await service.procesarOrden(
      'TV-SALA-01',
      { accion: 'ir_a', vista: 'ranking' },
      { authorizationHeader: 'Bearer simon-admin-dev-session' },
    );
    expect(salto.currentSlide).toBe(3);
    expect(salto.vistaActual).toBe('ranking');

    const ant = await service.procesarOrden(
      'TV-SALA-01',
      { accion: 'anterior', origen: 'botonera' },
      { deviceCodeHeader: 'BTN-TV-SALA-01' },
    );
    expect(ant.currentSlide).toBe(2);

    const historial = await service.listarHistorialOrdenes('TV-SALA-01');
    expect(historial).toHaveLength(3);
    expect(historial.map((o) => o.origen)).toEqual(
      expect.arrayContaining(['control remoto', 'administrador', 'botonera']),
    );
  });

  it('levanta la pausa automaticamente despues de los minutos configurados (10 por defecto)', async () => {
    const pausado = await service.procesarOrden(
      'TV-SALA-01',
      { accion: 'pausa' },
      { deviceCodeHeader: 'CTRL-TV-SALA-01' },
    );
    expect(pausado.isPaused).toBe(true);
    expect(pausado.pausaHasta).toBe('2026-11-25T10:10:00.000Z');

    // A los 9 minutos sigue en pausa
    currentNow = new Date('2026-11-25T10:09:00.000Z');
    const aLos9 = await service.obtenerEstadoPantalla('TV-SALA-01');
    expect(aLos9.isPaused).toBe(true);

    // A los 10 minutos se levanta sola
    currentNow = new Date('2026-11-25T10:10:00.000Z');
    const aLos10 = await service.obtenerEstadoPantalla('TV-SALA-01');
    expect(aLos10.isPaused).toBe(false);
    expect(aLos10.pausaHasta).toBeNull();
  });
});
