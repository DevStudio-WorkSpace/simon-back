import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { AllExceptionsFilter } from '../src/common/filters/all-exceptions.filter';
import { setupSwagger } from '../src/common/swagger/setup-swagger';
import { SimonStoreService } from '../src/database/simon-store.service';

describe('SIMON Parte 2 (e2e)', () => {
  let app: INestApplication<App>;
  let store: SimonStoreService;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    const configService = app.get(ConfigService);
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.useGlobalFilters(new AllExceptionsFilter());
    setupSwagger(app, configService);
    await app.init();

    store = app.get(SimonStoreService);
    const fixedDate = new Date('2026-11-25T14:00:00.000Z');
    store.setClock(() => fixedDate);
    store.resetMemoryDataset(fixedDate);
  });

  afterEach(async () => {
    await app.close();
  });

  it('GET /api/pantallas/TV-SALA-01/datos devuelve las 6 vistas calculadas, marquesina y estado', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/pantallas/TV-SALA-01/datos')
      .expect(200);

    const body = res.body as {
      services: { metrics: { totalToday: number; urgentCount: number } };
      punctuality: {
        onTimeCount: number;
        tardinessCountToday: number;
      };
      ranking: { contributors: unknown[] };
      goal: { progressPercentage: number };
      activities: { activities: unknown[] };
      tickerItems: { type: string }[];
    };

    expect(body.services.metrics.totalToday).toBe(9);
    expect(body.services.metrics.urgentCount).toBe(2);
    expect(body.punctuality.onTimeCount).toBe(8);
    expect(body.punctuality.tardinessCountToday).toBe(2);
    expect(body.ranking.contributors).toHaveLength(3);
    expect(body.goal.progressPercentage).toBe(68);
    expect(body.activities.activities).toHaveLength(4);
    expect(body.tickerItems[0]?.type).toBe('urgente');
  });

  it('POST /api/pantallas/TV-SALA-01/ordenes rechaza codigo invalido y acepta dispositivo autorizado', async () => {
    await request(app.getHttpServer())
      .post('/api/pantallas/TV-SALA-01/ordenes')
      .set('x-device-code', 'CODIGO-INVALIDO')
      .send({ accion: 'siguiente' })
      .expect(401);

    const okRes = await request(app.getHttpServer())
      .post('/api/pantallas/TV-SALA-01/ordenes')
      .set('x-device-code', 'CTRL-TV-SALA-01')
      .send({ accion: 'siguiente' })
      .expect(200);

    const state = okRes.body as { currentSlide: number; vistaActual: string };
    expect(state.currentSlide).toBe(2);
    expect(state.vistaActual).toBe('puntualidad');
  });

  it('POST y PATCH /api/actividades exigen bitacora al cambiar de estado', async () => {
    const createRes = await request(app.getHttpServer())
      .post('/api/actividades')
      .send({
        titulo: 'Calibrar plotter de demostración',
        responsable_id: '30000000-0000-4000-8000-000000000001',
        siguiente_paso: 'Imprimir test de inyectores',
      })
      .expect(201);

    const created = createRes.body as { id: string };

    await request(app.getHttpServer())
      .patch(`/api/actividades/${created.id}/estado`)
      .send({ estado: 'en_curso' })
      .expect(400);

    const okPatch = await request(app.getHttpServer())
      .patch(`/api/actividades/${created.id}/estado`)
      .send({
        estado: 'en_curso',
        registro: {
          autor_id: '30000000-0000-4000-8000-000000000001',
          que_hizo: 'Encendió equipo y cargó sustrato de prueba',
          pendiente: 'Validar alineación bidireccional',
          siguiente_paso: 'Ejecutar ajuste bidireccional',
        },
      })
      .expect(200);

    const body = okPatch.body as { actividad: { estado: string } };
    expect(body.actividad.estado).toBe('en_curso');
  });

  it('expone Swagger fuera de produccion y lo oculta cuando NODE_ENV=production', async () => {
    await request(app.getHttpServer()).get('/api/docs-json').expect(200);

    const prodModule: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(ConfigService)
      .useValue({
        get: (key: string) => {
          if (key === 'app.nodeEnv') return 'production';
          if (key === 'app.apiPrefix') return 'api';
          return undefined;
        },
      })
      .compile();

    const prodApp = prodModule.createNestApplication<INestApplication<App>>();
    prodApp.setGlobalPrefix('api');
    setupSwagger(prodApp, prodApp.get(ConfigService));
    await prodApp.init();

    await request(prodApp.getHttpServer()).get('/api/docs-json').expect(404);
    await prodApp.close();
  });
});
