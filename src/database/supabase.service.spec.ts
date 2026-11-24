import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { SupabaseService } from './supabase.service';

describe('SupabaseService', () => {
  let service: SupabaseService;

  beforeEach(async () => {
    const app: TestingModule = await Test.createTestingModule({
      providers: [SupabaseService, ConfigService],
    }).compile();

    service = app.get<SupabaseService>(SupabaseService);
  });

  describe('isConfigured', () => {
    it('debe indicar que no esta configurado cuando faltan las credenciales', () => {
      expect(service.isConfigured()).toBe(false);
    });
  });

  describe('getClient', () => {
    it('debe lanzar un error explicito cuando Supabase no esta configurado', () => {
      expect(() => service.getClient()).toThrow(/Supabase no esta configurado/);
    });
  });
});
