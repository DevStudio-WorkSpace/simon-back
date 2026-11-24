import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient } from '@supabase/supabase-js';

/**
 * Tipo del cliente de Supabase sin tipar el esquema.
 *
 * El tipo de base de datos generado se incorporara en la etapa de modelo de
 * datos, cuando las tablas esten definidas.
 */
export type SupabaseClientInstance = ReturnType<typeof createClient>;

/**
 * Cliente de Supabase para el backend.
 *
 * En esta etapa de base del proyecto solo se deja preparado el acceso:
 * NO se definen tablas, columnas, relaciones ni politicas RLS.
 * Eso se implementara en la etapa de modelo de datos, junto con los
 * repositorios correspondientes.
 *
 * El cliente se crea de forma perezosa para que la aplicacion pueda
 * arrancar y pasar las comprobaciones de salud sin credenciales.
 */
@Injectable()
export class SupabaseService {
  private readonly logger = new Logger(SupabaseService.name);
  private client: SupabaseClientInstance | undefined;

  constructor(private readonly configService: ConfigService) {}

  /**
   * Devuelve el cliente de Supabase.
   * Lanza un error explicito si las credenciales no estan configuradas.
   */
  getClient(): SupabaseClientInstance {
    if (!this.client) {
      this.client = this.createClient();
    }
    return this.client;
  }

  /**
   * Indica si las credenciales de Supabase estan disponibles.
   * Permite differentiating "no configurado" de "error de conexion".
   */
  isConfigured(): boolean {
    return Boolean(this.getUrl() && this.getAnonKey());
  }

  private createClient(): SupabaseClientInstance {
    const url = this.getUrl();
    const anonKey = this.getAnonKey();

    if (!url || !anonKey) {
      throw new Error(
        'Supabase no esta configurado. Se requieren SUPABASE_URL y SUPABASE_ANON_KEY. ' +
          'Consultar .env.example.',
      );
    }

    this.logger.log('Cliente de Supabase inicializado.');

    return createClient(url, anonKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
  }

  private getUrl(): string | undefined {
    return this.configService.get<string>('SUPABASE_URL');
  }

  private getAnonKey(): string | undefined {
    return this.configService.get<string>('SUPABASE_ANON_KEY');
  }
}
