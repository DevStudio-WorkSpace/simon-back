-- ============================================================
-- SIMON · T04 · Row Level Security
--
-- Habilita RLS en las 18 tablas y crea las politicas de acceso
-- por `empresa_id`.
--
-- Modelo de acceso:
--   - `anon`        : sin acceso a datos de SIMON.
--   - `authenticated`: acceso limitado a las filas de su empresa.
--   - `service_role` : bypassa RLS (backend con credencial de servicio).
--
-- El alcance se resuelve con `public.empresa_id_actual()`, que lee
-- el `empresa_id` del JWT del usuario.
--
-- PENDIENTE — requiere decisión de Gerencia / Coordinacion:
--   1. Mecanismo definitivo de asignacion del `empresa_id` al usuario
--      (claim en el JWT, tabla de perfil, etc.).
--   2. Permisos diferenciados por rol (tecnico, coordinacion,
--      administrativo, gerencia). El manual define los roles de
--      `personas`, pero NO define que puede hacer cada rol.
--      Hasta que se defina, todas las politivas son de alcance
--      `empresa_id`, sin distincion por rol.
--
-- Ver docs/decisiones/0003-modelo-multiempresa-y-rls.md
-- ============================================================

-- ------------------------------------------------------------
-- Habilitar RLS en todas las tablas de SIMON.
-- ------------------------------------------------------------
alter table public.personas              enable row level security;
alter table public.pantallas             enable row level security;
alter table public.pantallas_vistas      enable row level security;
alter table public.pantallas_estado      enable row level security;
alter table public.dispositivos          enable row level security;
alter table public.ordenes               enable row level security;
alter table public.servicios_copia       enable row level security;
alter table public.marcaciones_copia     enable row level security;
alter table public.notas_copia           enable row level security;
alter table public.reglas_puntos         enable row level security;
alter table public.puntos                enable row level security;
alter table public.metas                 enable row level security;
alter table public.anuncios              enable row level security;
alter table public.marquesina            enable row level security;
alter table public.actividades           enable row level security;
alter table public.actividad_registros   enable row level security;
alter table public.sincronizaciones      enable row level security;
alter table public.configuracion         enable row level security;

-- ------------------------------------------------------------
-- Politicas: SELECT y escritura limitados al `empresa_id` del
-- usuario autenticado.
--
-- Se usa el patron estandar por tabla:
--   USING (...)                -> filtra las filas visibles
--   WITH CHECK (...)            -> valida la `empresa_id` al insertar
--                                  o actualizar.
-- ------------------------------------------------------------

-- personas
create policy personas_select on public.personas
  for select to authenticated
  using (public.pertenece_a_empresa(empresa_id));

create policy personas_insert on public.personas
  for insert to authenticated
  with check (public.pertenece_a_empresa(empresa_id));

create policy personas_update on public.personas
  for update to authenticated
  using (public.pertenece_a_empresa(empresa_id))
  with check (public.pertenece_a_empresa(empresa_id));

create policy personas_delete on public.personas
  for delete to authenticated
  using (public.pertenece_a_empresa(empresa_id));

-- pantallas
create policy pantallas_select on public.pantallas
  for select to authenticated
  using (public.pertenece_a_empresa(empresa_id));

create policy pantallas_insert on public.pantallas
  for insert to authenticated
  with check (public.pertenece_a_empresa(empresa_id));

create policy pantallas_update on public.pantallas
  for update to authenticated
  using (public.pertenece_a_empresa(empresa_id))
  with check (public.pertenece_a_empresa(empresa_id));

create policy pantallas_delete on public.pantallas
  for delete to authenticated
  using (public.pertenece_a_empresa(empresa_id));

-- pantallas_vistas
create policy pantallas_vistas_select on public.pantallas_vistas
  for select to authenticated
  using (public.pertenece_a_empresa(empresa_id));

create policy pantallas_vistas_insert on public.pantallas_vistas
  for insert to authenticated
  with check (public.pertenece_a_empresa(empresa_id));

create policy pantallas_vistas_update on public.pantallas_vistas
  for update to authenticated
  using (public.pertenece_a_empresa(empresa_id))
  with check (public.pertenece_a_empresa(empresa_id));

create policy pantallas_vistas_delete on public.pantallas_vistas
  for delete to authenticated
  using (public.pertenece_a_empresa(empresa_id));

-- pantallas_estado
create policy pantallas_estado_select on public.pantallas_estado
  for select to authenticated
  using (public.pertenece_a_empresa(empresa_id));

create policy pantallas_estado_insert on public.pantallas_estado
  for insert to authenticated
  with check (public.pertenece_a_empresa(empresa_id));

create policy pantallas_estado_update on public.pantallas_estado
  for update to authenticated
  using (public.pertenece_a_empresa(empresa_id))
  with check (public.pertenece_a_empresa(empresa_id));

create policy pantallas_estado_delete on public.pantallas_estado
  for delete to authenticated
  using (public.pertenece_a_empresa(empresa_id));

-- dispositivos
create policy dispositivos_select on public.dispositivos
  for select to authenticated
  using (public.pertenece_a_empresa(empresa_id));

create policy dispositivos_insert on public.dispositivos
  for insert to authenticated
  with check (public.pertenece_a_empresa(empresa_id));

create policy dispositivos_update on public.dispositivos
  for update to authenticated
  using (public.pertenece_a_empresa(empresa_id))
  with check (public.pertenece_a_empresa(empresa_id));

create policy dispositivos_delete on public.dispositivos
  for delete to authenticated
  using (public.pertenece_a_empresa(empresa_id));

-- ordenes
create policy ordenes_select on public.ordenes
  for select to authenticated
  using (public.pertenece_a_empresa(empresa_id));

create policy ordenes_insert on public.ordenes
  for insert to authenticated
  with check (public.pertenece_a_empresa(empresa_id));

create policy ordenes_update on public.ordenes
  for update to authenticated
  using (public.pertenece_a_empresa(empresa_id))
  with check (public.pertenece_a_empresa(empresa_id));

create policy ordenes_delete on public.ordenes
  for delete to authenticated
  using (public.pertenece_a_empresa(empresa_id));

-- servicios_copia
create policy servicios_copia_select on public.servicios_copia
  for select to authenticated
  using (public.pertenece_a_empresa(empresa_id));

create policy servicios_copia_insert on public.servicios_copia
  for insert to authenticated
  with check (public.pertenece_a_empresa(empresa_id));

create policy servicios_copia_update on public.servicios_copia
  for update to authenticated
  using (public.pertenece_a_empresa(empresa_id))
  with check (public.pertenece_a_empresa(empresa_id));

create policy servicios_copia_delete on public.servicios_copia
  for delete to authenticated
  using (public.pertenece_a_empresa(empresa_id));

-- marcaciones_copia
create policy marcaciones_copia_select on public.marcaciones_copia
  for select to authenticated
  using (public.pertenece_a_empresa(empresa_id));

create policy marcaciones_copia_insert on public.marcaciones_copia
  for insert to authenticated
  with check (public.pertenece_a_empresa(empresa_id));

create policy marcaciones_copia_update on public.marcaciones_copia
  for update to authenticated
  using (public.pertenece_a_empresa(empresa_id))
  with check (public.pertenece_a_empresa(empresa_id));

create policy marcaciones_copia_delete on public.marcaciones_copia
  for delete to authenticated
  using (public.pertenece_a_empresa(empresa_id));

-- notas_copia
create policy notas_copia_select on public.notas_copia
  for select to authenticated
  using (public.pertenece_a_empresa(empresa_id));

create policy notas_copia_insert on public.notas_copia
  for insert to authenticated
  with check (public.pertenece_a_empresa(empresa_id));

create policy notas_copia_update on public.notas_copia
  for update to authenticated
  using (public.pertenece_a_empresa(empresa_id))
  with check (public.pertenece_a_empresa(empresa_id));

create policy notas_copia_delete on public.notas_copia
  for delete to authenticated
  using (public.pertenece_a_empresa(empresa_id));

-- reglas_puntos
create policy reglas_puntos_select on public.reglas_puntos
  for select to authenticated
  using (public.pertenece_a_empresa(empresa_id));

create policy reglas_puntos_insert on public.reglas_puntos
  for insert to authenticated
  with check (public.pertenece_a_empresa(empresa_id));

create policy reglas_puntos_update on public.reglas_puntos
  for update to authenticated
  using (public.pertenece_a_empresa(empresa_id))
  with check (public.pertenece_a_empresa(empresa_id));

create policy reglas_puntos_delete on public.reglas_puntos
  for delete to authenticated
  using (public.pertenece_a_empresa(empresa_id));

-- puntos
create policy puntos_select on public.puntos
  for select to authenticated
  using (public.pertenece_a_empresa(empresa_id));

create policy puntos_insert on public.puntos
  for insert to authenticated
  with check (public.pertenece_a_empresa(empresa_id));

create policy puntos_update on public.puntos
  for update to authenticated
  using (public.pertenece_a_empresa(empresa_id))
  with check (public.pertenece_a_empresa(empresa_id));

create policy puntos_delete on public.puntos
  for delete to authenticated
  using (public.pertenece_a_empresa(empresa_id));

-- metas
create policy metas_select on public.metas
  for select to authenticated
  using (public.pertenece_a_empresa(empresa_id));

create policy metas_insert on public.metas
  for insert to authenticated
  with check (public.pertenece_a_empresa(empresa_id));

create policy metas_update on public.metas
  for update to authenticated
  using (public.pertenece_a_empresa(empresa_id))
  with check (public.pertenece_a_empresa(empresa_id));

create policy metas_delete on public.metas
  for delete to authenticated
  using (public.pertenece_a_empresa(empresa_id));

-- anuncios
create policy anuncios_select on public.anuncios
  for select to authenticated
  using (public.pertenece_a_empresa(empresa_id));

create policy anuncios_insert on public.anuncios
  for insert to authenticated
  with check (public.pertenece_a_empresa(empresa_id));

create policy anuncios_update on public.anuncios
  for update to authenticated
  using (public.pertenece_a_empresa(empresa_id))
  with check (public.pertenece_a_empresa(empresa_id));

create policy anuncios_delete on public.anuncios
  for delete to authenticated
  using (public.pertenece_a_empresa(empresa_id));

-- marquesina
create policy marquesina_select on public.marquesina
  for select to authenticated
  using (public.pertenece_a_empresa(empresa_id));

create policy marquesina_insert on public.marquesina
  for insert to authenticated
  with check (public.pertenece_a_empresa(empresa_id));

create policy marquesina_update on public.marquesina
  for update to authenticated
  using (public.pertenece_a_empresa(empresa_id))
  with check (public.pertenece_a_empresa(empresa_id));

create policy marquesina_delete on public.marquesina
  for delete to authenticated
  using (public.pertenece_a_empresa(empresa_id));

-- actividades
create policy actividades_select on public.actividades
  for select to authenticated
  using (public.pertenece_a_empresa(empresa_id));

create policy actividades_insert on public.actividades
  for insert to authenticated
  with check (public.pertenece_a_empresa(empresa_id));

create policy actividades_update on public.actividades
  for update to authenticated
  using (public.pertenece_a_empresa(empresa_id))
  with check (public.pertenece_a_empresa(empresa_id));

create policy actividades_delete on public.actividades
  for delete to authenticated
  using (public.pertenece_a_empresa(empresa_id));

-- actividad_registros
create policy actividad_registros_select on public.actividad_registros
  for select to authenticated
  using (public.pertenece_a_empresa(empresa_id));

create policy actividad_registros_insert on public.actividad_registros
  for insert to authenticated
  with check (public.pertenece_a_empresa(empresa_id));

create policy actividad_registros_update on public.actividad_registros
  for update to authenticated
  using (public.pertenece_a_empresa(empresa_id))
  with check (public.pertenece_a_empresa(empresa_id));

create policy actividad_registros_delete on public.actividad_registros
  for delete to authenticated
  using (public.pertenece_a_empresa(empresa_id));

-- sincronizaciones
create policy sincronizaciones_select on public.sincronizaciones
  for select to authenticated
  using (public.pertenece_a_empresa(empresa_id));

create policy sincronizaciones_insert on public.sincronizaciones
  for insert to authenticated
  with check (public.pertenece_a_empresa(empresa_id));

create policy sincronizaciones_update on public.sincronizaciones
  for update to authenticated
  using (public.pertenece_a_empresa(empresa_id))
  with check (public.pertenece_a_empresa(empresa_id));

create policy sincronizaciones_delete on public.sincronizaciones
  for delete to authenticated
  using (public.pertenece_a_empresa(empresa_id));

-- configuracion
create policy configuracion_select on public.configuracion
  for select to authenticated
  using (public.pertenece_a_empresa(empresa_id));

create policy configuracion_insert on public.configuracion
  for insert to authenticated
  with check (public.pertenece_a_empresa(empresa_id));

create policy configuracion_update on public.configuracion
  for update to authenticated
  using (public.pertenece_a_empresa(empresa_id))
  with check (public.pertenece_a_empresa(empresa_id));

create policy configuracion_delete on public.configuracion
  for delete to authenticated
  using (public.pertenece_a_empresa(empresa_id));
