import { registerAs } from '@nestjs/config';

export interface SimonRuntimeConfig {
  defaultEmpresaId: string;
  adminSessionSecret: string;
  supabaseUrl: string;
  supabaseAnonKey: string;
  supabaseServiceRoleKey: string;
}

export const simonConfig = registerAs('simon', (): SimonRuntimeConfig => ({
  defaultEmpresaId:
    process.env.SIMON_EMPRESA_ID ?? '11111111-1111-4111-8111-111111111111',
  adminSessionSecret:
    process.env.SIMON_ADMIN_TOKEN ?? 'simon-admin-dev-session',
  supabaseUrl: process.env.SUPABASE_URL ?? '',
  supabaseAnonKey: process.env.SUPABASE_ANON_KEY ?? '',
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY ?? '',
}));
