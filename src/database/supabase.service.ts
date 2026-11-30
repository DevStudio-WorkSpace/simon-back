import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient } from '@supabase/supabase-js';

export type SupabaseClientInstance = ReturnType<typeof createClient>;

/**
 * Cliente perezoso de Supabase.
 * Prioriza `SUPABASE_SERVICE_ROLE_KEY` en procesos de backend porque las
 * politicas RLS bloquean el rol `anon`.
 */
@Injectable()
export class SupabaseService {
  private readonly logger = new Logger(SupabaseService.name);
  private client: SupabaseClientInstance | undefined;

  constructor(private readonly configService: ConfigService) {}

  getClient(): SupabaseClientInstance {
    if (!this.client) {
      this.client = this.createClient();
    }
    return this.client;
  }

  isConfigured(): boolean {
    return Boolean(this.getUrl() && this.getKey());
  }

  private createClient(): SupabaseClientInstance {
    const url = this.getUrl();
    const key = this.getKey();

    if (!url || !key) {
      throw new Error(
        'Supabase no esta configurado. Se requieren SUPABASE_URL y SUPABASE_ANON_KEY. ' +
          'Consultar .env.example.',
      );
    }

    this.logger.log('Cliente de Supabase inicializado.');

    return createClient(url, key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
  }

  private getUrl(): string | undefined {
    const url =
      this.configService.get<string>('SUPABASE_URL') ??
      this.configService.get<string>('simon.supabaseUrl');
    return url && url.trim() !== '' ? url.trim() : undefined;
  }

  private getKey(): string | undefined {
    const serviceKey =
      this.configService.get<string>('SUPABASE_SERVICE_ROLE_KEY') ??
      this.configService.get<string>('simon.supabaseServiceRoleKey');
    if (serviceKey && serviceKey.trim() !== '') {
      return serviceKey.trim();
    }

    const anonKey =
      this.configService.get<string>('SUPABASE_ANON_KEY') ??
      this.configService.get<string>('simon.supabaseAnonKey');
    return anonKey && anonKey.trim() !== '' ? anonKey.trim() : undefined;
  }
}
