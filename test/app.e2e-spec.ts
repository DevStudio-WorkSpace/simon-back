import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';

describe('App (e2e)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    await app.init();
  });

  it('/api (GET) responde con la informacion del servicio', () => {
    return request(app.getHttpServer()).get('/api').expect(200).expect({
      name: 'simon-back',
      description: 'Backend del modulo SIMON.',
    });
  });

  it('/api/health (GET) responde con el estado del servicio', () => {
    return request(app.getHttpServer())
      .get('/api/health')
      .expect(200)
      .expect((response: { body: unknown }) => {
        const body = response.body as {
          status: string;
          uptime: number;
          timestamp: string;
        };

        expect(body.status).toBe('ok');
        expect(typeof body.uptime).toBe('number');
        expect(typeof body.timestamp).toBe('string');
      });
  });

  afterEach(async () => {
    await app.close();
  });
});
