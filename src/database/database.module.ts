import { Global, Module } from '@nestjs/common';
import { SupabaseService } from './supabase.service';

/**
 * Capa de acceso a datos.
 *
 * Se declara global para que los modulos de dominio puedan inyectar el
 * cliente de Supabase sin reimportar este modulo en cada uno.
 *
 * En la etapa de modelo de datos se agregaran aqui los repositorios de
 * cada entidad, junto con las migraciones correspondientes en
 * `supabase/migrations/`.
 */
@Global()
@Module({
  providers: [SupabaseService],
  exports: [SupabaseService],
})
export class DatabaseModule {}
