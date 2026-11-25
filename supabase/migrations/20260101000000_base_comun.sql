-- ============================================================
-- SIMON · T04 · Migración base
-- Cimientos comunes del esquema:
--   - extensión para UUID
--   - función de actualización de `actualizado_en`
--   - helper de RLS por `empresa_id`
--
-- Convenciones aplicadas en todas las tablas:
--   - `id`            uuid, PK, generado en la aplicación (gen_random_uuid)
--   - `empresa_id`    uuid, obligatorio, scope multi-empresa
--   - `creado_en`     timestamptz, no nulo, por defecto now()
--   - `actualizado_en` timestamptz, no nulo, por defecto now()
--
-- Nombres de tablas y columnas: español, snake_case.
-- ============================================================

-- Extensión para generación de UUID (pgcrypto / pgcrypto de Postgres).
create extension if not exists pgcrypto with schema extensions;

-- ------------------------------------------------------------
-- Trigger: mantener `actualizado_en` al día en cada UPDATE.
-- ------------------------------------------------------------
create or replace function public.actualizar_actualizado_en()
returns trigger
language plpgsql
as $$
begin
  new.actualizado_en := now();
  return new;
end;
$$;

comment on function public.actualizar_actualizado_en() is
  'Setea `actualizado_en` en cada UPDATE de las tablas de SIMON.';

-- ------------------------------------------------------------
-- Helper de RLS: extrae el `empresa_id` del rol autenticado.
--
-- SIMON expone la API con el rol `authenticated` (Supabase Auth).
-- Cada fila pertenece a una empresa y el alcance de cada petición
-- queda determinado por el `empresa_id` del usuario.
--
-- PENDIENTE — requiere decisión de Gerencia / Coordinación:
--   el mecanismo definitive por el que se asigna el `empresa_id`
--   al usuario (claim en el JWT, tabla de perfil, etc.) todavia no
--   esta definido. Esta funcion es el unico punto a cambiar cuando
--   se defina. Ver docs/decisiones/ y docs/arquitectura.md.
-- ------------------------------------------------------------
create or replace function public.empresa_id_actual()
returns uuid
language sql
stable
as $$
  select nullif(
    current_setting('request.jwt.claims', true)::jsonb ->> 'empresa_id',
    ''
  )::uuid;
$$;

comment on function public.empresa_id_actual() is
  'Devuelve el empresa_id del usuario autenticado, o NULL si no existe. Punto unico de integracion con Supabase Auth.';

-- ------------------------------------------------------------
-- Helper de RLS: la fila pertenece a la empresa del usuario.
-- ------------------------------------------------------------
create or replace function public.pertenece_a_empresa(row_empresa_id uuid)
returns boolean
language sql
stable
as $$
  select row_empresa_id is not null
     and row_empresa_id = public.empresa_id_actual();
$$;

comment on function public.pertenece_a_empresa(uuid) is
  'Verifica que la fila pertenece a la empresa del usuario autenticado.';
