import { Test, TestingModule } from '@nestjs/testing';
import { AppController } from './app.controller';
import { AppService } from './app.service';

describe('AppController', () => {
  let appController: AppController;

  beforeEach(async () => {
    const app: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [AppService],
    }).compile();

    appController = app.get<AppController>(AppController);
  });

  describe('root', () => {
    it('debe retornar la informacion del servicio', () => {
      expect(appController.getInfo()).toEqual({
        name: 'simon-back',
        description: 'Backend del modulo SIMON.',
      });
    });
  });
});
