-- ============================================================
-- SIMON · T04 · Modelo de datos
-- Crea las 18 tablas del modelo, con:
--   - id, empresa_id, creado_en, actualizado_en en todas
--   - claves primarias (uuid) y foraneas donde corresponden
--   - indices de empresa_id, de FK y de consulta por fecha
--   - RLS habilitado en todas las tablas
--
-- Fuentes de datos:
--   - personas          datos propios de SIMON
--   - pantallas_*       datos propios de SIMON (estado de las TVs)
--   - dispositivos      datos propios de SIMON
--   - ordenes           datos propios de SIMON
--   - servicios_copia   COPIA de RP-TECH  (solo lectura)
--   - marcaciones_copia COPIA de SINOT    (solo lectura)
--   - notas_copia       COPIA de Google Sheet (solo lectura)
--   - reglas_puntos     configuracion propia
--   - puntos            propio (derivado de reglas, calculo en T09)
--   - metas             propio
--   - anuncios          propio
--   - marquesina        propio
--   - actividades       propio
--   - actividad_registros propio (bitacora)
--   - sincronizaciones  registro de sincronizaciones con fuentes
--   - configuracion     propio (parametros configurables)
--
-- Nota: los enums se implementan como CHECK constraints para
-- mantener el control de valores dentro de las migraciones
-- versionadas y evitar dependencias del enum de Postgres.
-- ============================================================

-- ============================================================
-- 1. personas
-- ============================================================
create table if not exists public.personas (
  id              uuid primary key default gen_random_uuid(),
  empresa_id      uuid not null,
  nombre_mostrar  text not null,
  rol             text not null,
  activo          boolean not null default true,
  rptech_id       text,
  sinot_id        text,
  nombre_en_notas text,
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now(),

  constraint personas_rol_check
    check (rol in ('tecnico', 'coordinacion', 'administrativo', 'gerencia'))
);

comment on table public.personas is
  'Personas del area de Soporte Tecnico. Datos propios de SIMON.';
comment on column public.personas.rol is
  'tecnico | coordinacion | administrativo | gerencia';
comment on column public.personas.rptech_id is
  'Identificador de la persona en RP-TECH. Solo lectura.';
comment on column public.personas.sinot_id is
  'Identificador de la persona en SINOT. Solo lectura.';
comment on column public.personas.nombre_en_notas is
  'Nombre con el que la persona aparece en el Sheet de notas.';

create index if not exists personas_empresa_id_idx
  on public.personas (empresa_id);
create index if not exists personas_rptech_id_idx
  on public.personas (empresa_id, rptech_id);
create index if not exists personas_sinot_id_idx
  on public.personas (empresa_id, sinot_id);
create unique index if not exists personas_empresa_nombre_mostrar_uidx
  on public.personas (empresa_id, nombre_mostrar);

create trigger personas_set_actualizado_en
  before update on public.personas
  for each row execute function public.actualizar_actualizado_en();

-- ============================================================
-- 2. pantallas
-- ============================================================
create table if not exists public.pantallas (
  id             uuid primary key default gen_random_uuid(),
  empresa_id     uuid not null,
  codigo         text not null,
  nombre         text not null,
  ubicacion      text,
  activa         boolean not null default true,
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

comment on table public.pantallas is
  'Pantallas (televisores) controladas por SIMON.';

create unique index if not exists pantallas_codigo_uidx
  on public.pantallas (codigo);
create index if not exists pantallas_empresa_id_idx
  on public.pantallas (empresa_id);

create trigger pantallas_set_actualizado_en
  before update on public.pantallas
  for each row execute function public.actualizar_actualizado_en();

-- ============================================================
-- 3. pantallas_vistas
-- ============================================================
create table if not exists public.pantallas_vistas (
  id             uuid primary key default gen_random_uuid(),
  empresa_id     uuid not null,
  pantalla_id    uuid not null references public.pantallas (id) on delete cascade,
  tipo           text not null,
  "orden"        integer not null default 0,
  segundos       integer not null default 10,
  activa         boolean not null default true,
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),

  constraint pantallas_vistas_tipo_check
    check (tipo in ('servicios', 'puntualidad', 'ranking', 'meta', 'anuncio', 'actividades')),
  constraint pantallas_vistas_segundos_check
    check (segundos > 0)
);

comment on table public.pantallas_vistas is
  'Configuracion de las vistas que rotan en cada pantalla.';
comment on column public.pantallas_vistas.tipo is
  'servicios | puntualidad | ranking | meta | anuncio | actividades';

create index if not exists pantallas_vistas_empresa_id_idx
  on public.pantallas_vistas (empresa_id);
create index if not exists pantallas_vistas_pantalla_id_idx
  on public.pantallas_vistas (pantalla_id);
create unique index if not exists pantallas_vistas_pantalla_tipo_orden_uidx
  on public.pantallas_vistas (pantalla_id, tipo, "orden");

create trigger pantallas_vistas_set_actualizado_en
  before update on public.pantallas_vistas
  for each row execute function public.actualizar_actualizado_en();

-- ============================================================
-- 4. pantallas_estado
-- ============================================================
create table if not exists public.pantallas_estado (
  id             uuid primary key default gen_random_uuid(),
  empresa_id     uuid not null,
  pantalla_id    uuid not null references public.pantallas (id) on delete cascade,
  vista_actual   text not null default 'servicios',
  en_pausa       boolean not null default false,
  pausa_hasta    timestamptz,
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),

  constraint pantallas_estado_vista_actual_check
    check (vista_actual in ('servicios', 'puntualidad', 'ranking', 'meta', 'anuncio', 'actividades'))
);

comment on table public.pantallas_estado is
  'Estado actual de cada pantalla: vista activa y pausa.';
comment on column public.pantallas_estado.pausa_hasta is
  'Instante hasta el que permanece la pausa. La pausa automatica de 10 minutos es configurable en `configuracion`.';

create unique index if not exists pantallas_estado_pantalla_id_uidx
  on public.pantallas_estado (pantalla_id);
create index if not exists pantallas_estado_empresa_id_idx
  on public.pantallas_estado (empresa_id);

create trigger pantallas_estado_set_actualizado_en
  before update on public.pantallas_estado
  for each row execute function public.actualizar_actualizado_en();

-- ============================================================
-- 5. dispositivos
-- ============================================================
create table if not exists public.dispositivos (
  id             uuid primary key default gen_random_uuid(),
  empresa_id     uuid not null,
  pantalla_id    uuid not null references public.pantallas (id) on delete cascade,
  codigo_hash    text not null,
  activo         boolean not null default true,
  ultimo_uso     timestamptz,
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

comment on table public.dispositivos is
  'Dispositivos autorizados a controlar una pantalla.';
comment on column public.dispositivos.codigo_hash is
  'Hash del codigo del dispositivo. El codigo en claro NUNCA se almacena.';

create unique index if not exists dispositivos_codigo_hash_uidx
  on public.dispositivos (codigo_hash);
create index if not exists dispositivos_empresa_id_idx
  on public.dispositivos (empresa_id);
create index if not exists dispositivos_pantalla_id_idx
  on public.dispositivos (pantalla_id);

create trigger dispositivos_set_actualizado_en
  before update on public.dispositivos
  for each row execute function public.actualizar_actualizado_en();

-- ============================================================
-- 6. ordenes
-- ============================================================
create table if not exists public.ordenes (
  id             uuid primary key default gen_random_uuid(),
  empresa_id     uuid not null,
  pantalla_id    uuid not null references public.pantallas (id) on delete cascade,
  vista          text,
  accion         text not null,
  origen         text not null,
  dispositivo_id uuid references public.dispositivos (id) on delete set null,
  usuario_id     uuid references public.personas (id) on delete set null,
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),

  constraint ordenes_accion_check
    check (accion in ('anterior', 'siguiente', 'pausa', 'play', 'ir_a')),
  constraint ordenes_origen_check
    check (origen in ('control remoto', 'botonera', 'administrador')),
  constraint ordenes_vista_check
    check (vista is null or vista in ('servicios', 'puntualidad', 'ranking', 'meta', 'anuncio', 'actividades'))
);

comment on table public.ordenes is
  'Registro de las ordenes enviadas a las pantallas. La API se implementa en T06.';
comment on column public.ordenes.accion is
  'anterior | siguiente | pausa | play | ir_a';
comment on column public.ordenes.origen is
  'control remoto | botonera | administrador';

create index if not exists ordenes_empresa_id_idx
  on public.ordenes (empresa_id);
create index if not exists ordenes_pantalla_id_idx
  on public.ordenes (pantalla_id);
create index if not exists ordenes_dispositivo_id_idx
  on public.ordenes (dispositivo_id);
create index if not exists ordenes_usuario_id_idx
  on public.ordenes (usuario_id);
create index if not exists ordenes_creado_en_idx
  on public.ordenes (empresa_id, creado_en desc);

create trigger ordenes_set_actualizado_en
  before update on public.ordenes
  for each row execute function public.actualizar_actualizado_en();

-- ============================================================
-- 7. servicios_copia  (fuente: RP-TECH, solo lectura)
-- ============================================================
create table if not exists public.servicios_copia (
  id                 uuid primary key default gen_random_uuid(),
  empresa_id         uuid not null,
  numero_orden       text not null,
  fecha              date not null,
  hora               time,
  prioridad          text not null default 'Programado',
  persona_id         uuid references public.personas (id) on delete set null,
  cliente            text,
  modalidad          text,
  tipo_servicio      text,
  linea_maquina      text,
  estado             text not null,
  motivo_espera      text,
  posventa_pendiente boolean not null default false,
  sincronizado_en    timestamptz not null default now(),
  creado_en          timestamptz not null default now(),
  actualizado_en     timestamptz not null default now(),

  constraint servicios_copia_estado_check
    check (estado in ('Sin técnico', 'Programado', 'Atendiendo', 'Espera', 'Terminado')),
  constraint servicios_copia_prioridad_check
    check (prioridad in ('Sin técnico', 'Programado', 'Atendiendo', 'Espera', 'Terminado'))
);

comment on table public.servicios_copia is
  'Copia local de los servicios de RP-TECH. SIMON SOLO LEE RP-TECH: nunca escribe.';
comment on column public.servicios_copia.estado is
  'Estado mapeado desde RP-TECH: Sin técnico | Programado | Atendiendo | Espera | Terminado.';
comment on column public.servicios_copia.prioridad is
  'PENDIENTE — RP-TECH aun no expone campo de prioridad. Mientras tanto se almacena el estado como prioridad.';

create unique index if not exists servicios_copia_empresa_numero_orden_uidx
  on public.servicios_copia (empresa_id, numero_orden);
create index if not exists servicios_copia_empresa_id_idx
  on public.servicios_copia (empresa_id);
create index if not exists servicios_copia_fecha_idx
  on public.servicios_copia (empresa_id, fecha);
create index if not exists servicios_copia_persona_id_idx
  on public.servicios_copia (persona_id);
create index if not exists servicios_copia_posventa_idx
  on public.servicios_copia (empresa_id, fecha)
  where posventa_pendiente;

create trigger servicios_copia_set_actualizado_en
  before update on public.servicios_copia
  for each row execute function public.actualizar_actualizado_en();

-- ============================================================
-- 8. marcaciones_copia  (fuente: SINOT, solo lectura)
-- ============================================================
create table if not exists public.marcaciones_copia (
  id                uuid primary key default gen_random_uuid(),
  empresa_id        uuid not null,
  persona_id        uuid references public.personas (id) on delete set null,
  fecha             date not null,
  hora_entrada      time,
  estado            text not null,
  minutos_tardanza  integer,
  sincronizado_en   timestamptz not null default now(),
  creado_en         timestamptz not null default now(),
  actualizado_en    timestamptz not null default now(),

  constraint marcaciones_copia_estado_check
    check (estado in ('a_tiempo', 'tardanza', 'falta')),
  constraint marcaciones_copia_minutos_check
    check (minutos_tardanza is null or minutos_tardanza >= 0)
);

comment on table public.marcaciones_copia is
  'Copia local de las marcaciones de SINOT. SIMON SOLO LEE SINOT: nunca escribe.';
comment on column public.marcaciones_copia.estado is
  'a_tiempo | tardanza | falta';

create unique index if not exists marcaciones_copia_empresa_persona_fecha_uidx
  on public.marcaciones_copia (empresa_id, coalesce(persona_id, '00000000-0000-0000-0000-000000000000'::uuid), fecha);
create index if not exists marcaciones_copia_empresa_id_idx
  on public.marcaciones_copia (empresa_id);
create index if not exists marcaciones_copia_fecha_idx
  on public.marcaciones_copia (empresa_id, fecha);
create index if not exists marcaciones_copia_persona_id_idx
  on public.marcaciones_copia (persona_id);

create trigger marcaciones_copia_set_actualizado_en
  before update on public.marcaciones_copia
  for each row execute function public.actualizar_actualizado_en();

-- ============================================================
-- 9. notas_copia  (fuente: Google Sheet, solo lectura)
-- ============================================================
create table if not exists public.notas_copia (
  id             uuid primary key default gen_random_uuid(),
  empresa_id     uuid not null,
  persona_id     uuid references public.personas (id) on delete set null,
  actividad      text not null,
  fecha          date not null,
  nota           text,
  sincronizado_en timestamptz not null default now(),
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

comment on table public.notas_copia is
  'Copia local de las notas del Sheet "Registro de notas - Nivel 1". SIMON SOLO LEE el Sheet: nunca escribe.';

create index if not exists notas_copia_empresa_id_idx
  on public.notas_copia (empresa_id);
create index if not exists notas_copia_fecha_idx
  on public.notas_copia (empresa_id, fecha);
create index if not exists notas_copia_persona_id_idx
  on public.notas_copia (persona_id);

create trigger notas_copia_set_actualizado_en
  before update on public.notas_copia
  for each row execute function public.actualizar_actualizado_en();

-- ============================================================
-- 10. reglas_puntos  (configuracion propia)
-- ============================================================
create table if not exists public.reglas_puntos (
  id             uuid primary key default gen_random_uuid(),
  empresa_id     uuid not null,
  componente     text not null,
  evento         text not null,
  puntos         integer not null default 0,
  provisional    boolean not null default true,
  vigente_desde  date not null default current_date,
  vigente_hasta  date,
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),

  constraint reglas_puntos_componente_check
    check (componente in ('puntualidad', 'asistencia', 'capacitacion', 'servicios')),
  constraint reglas_puntos_vigencia_check
    check (vigente_hasta is null or vigente_hasta >= vigente_desde)
);

comment on table public.reglas_puntos is
  'Reglas de calculo de puntos. Deben ser CONFIGURABLES: no se hardcodean en el codigo.';
comment on column public.reglas_puntos.provisional is
  'Indica si la regla es provisional, a la espera de la definicion final de Gerencia y Coordinacion.';
comment on column public.reglas_puntos.vigente_hasta is
  'Fin de vigencia. NULL significa vigente.';

create index if not exists reglas_puntos_empresa_id_idx
  on public.reglas_puntos (empresa_id);
create index if not exists reglas_puntos_componente_idx
  on public.reglas_puntos (empresa_id, componente, vigente_desde);

create trigger reglas_puntos_set_actualizado_en
  before update on public.reglas_puntos
  for each row execute function public.actualizar_actualizado_en();

-- ============================================================
-- 11. puntos  (propio; el calculo corresponde a T09)
-- ============================================================
create table if not exists public.puntos (
  id             uuid primary key default gen_random_uuid(),
  empresa_id     uuid not null,
  persona_id     uuid not null references public.personas (id) on delete cascade,
  regla_id       uuid references public.reglas_puntos (id) on delete set null,
  puntos         integer not null default 0,
  origen_tipo    text not null,
  origen_id      uuid,
  fecha          date not null,
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

comment on table public.puntos is
  'Puntos asignados a cada persona. El CALCULO de puntos se implementa en T09.';
comment on column public.puntos.origen_tipo is
  'Tipo de hecho que origino el punto (regla configurable).';
comment on column public.puntos.origen_id is
  'Identificador del registro que origino el punto, para trazabilidad.';

create index if not exists puntos_empresa_id_idx
  on public.puntos (empresa_id);
create index if not exists puntos_fecha_idx
  on public.puntos (empresa_id, fecha);
create index if not exists puntos_persona_id_idx
  on public.puntos (persona_id);
create index if not exists puntos_regla_id_idx
  on public.puntos (regla_id);

create trigger puntos_set_actualizado_en
  before update on public.puntos
  for each row execute function public.actualizar_actualizado_en();

-- ============================================================
-- 12. metas  (propio)
-- ============================================================
create table if not exists public.metas (
  id             uuid primary key default gen_random_uuid(),
  empresa_id     uuid not null,
  mes            date not null,
  porcentaje     numeric(5, 2) not null,
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),

  constraint metas_porcentaje_check
    check (porcentaje >= 0 and porcentaje <= 100)
);

comment on table public.metas is
  'Meta mensual mostrada en la vista "Meta del mes". No se guardan montos monetarios.';
comment on column public.metas.mes is
  'Primer dia del mes al que corresponde la meta.';

create unique index if not exists metas_empresa_mes_uidx
  on public.metas (empresa_id, mes);
create index if not exists metas_empresa_id_idx
  on public.metas (empresa_id);
create index on public.metas (mes);

create trigger metas_set_actualizado_en
  before update on public.metas
  for each row execute function public.actualizar_actualizado_en();

-- ============================================================
-- 13. anuncios  (propio)
-- ============================================================
create table if not exists public.anuncios (
  id             uuid primary key default gen_random_uuid(),
  empresa_id     uuid not null,
  titulo         text not null,
  descripcion    text,
  fecha_hora     timestamptz,
  responsables   text,
  inicio         timestamptz,
  fin            timestamptz,
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),

  constraint anuncios_vigencia_check
    check (fin is null or inicio is null or fin >= inicio)
);

comment on table public.anuncios is
  'Anuncios mostrados en la vista "Anuncio de hoy".';

create index if not exists anuncios_empresa_id_idx
  on public.anuncios (empresa_id);
create index if not exists anuncios_vigencia_idx
  on public.anuncios (empresa_id, inicio, fin);

create trigger anuncios_set_actualizado_en
  before update on public.anuncios
  for each row execute function public.actualizar_actualizado_en();

-- ============================================================
-- 14. marquesina  (propio)
-- ============================================================
create table if not exists public.marquesina (
  id             uuid primary key default gen_random_uuid(),
  empresa_id     uuid not null,
  tipo           text not null,
  texto          text not null,
  origen         text not null,
  inicio         timestamptz,
  fin            timestamptz,
  activa         boolean not null default true,
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),

  constraint marquesina_tipo_check
    check (tipo in ('urgente', 'alerta', 'anuncio', 'por_mejorar', 'logro')),
  constraint marquesina_origen_check
    check (origen in ('manual', 'automatico')),
  constraint marquesina_vigencia_check
    check (fin is null or inicio is null or fin >= inicio)
);

comment on table public.marquesina is
  'Mensajes de la marquesina que rotan en pantalla.';
comment on column public.marquesina.tipo is
  'urgente | alerta | anuncio | por_mejorar | logro';
comment on column public.marquesina.origen is
  'manual | automatico';

create index if not exists marquesina_empresa_id_idx
  on public.marquesina (empresa_id);
create index if not exists marquesina_activa_idx
  on public.marquesina (empresa_id, activa);

create trigger marquesina_set_actualizado_en
  before update on public.marquesina
  for each row execute function public.actualizar_actualizado_en();

-- ============================================================
-- 15. actividades  (propio)
-- ============================================================
create table if not exists public.actividades (
  id                    uuid primary key default gen_random_uuid(),
  empresa_id            uuid not null,
  titulo                text not null,
  responsable_id        uuid references public.personas (id) on delete set null,
  estado                text not null default 'asignada',
  siguiente_paso        text,
  condicion_para_tomar  text,
  creada_por            uuid references public.personas (id) on delete set null,
  validada_por          uuid references public.personas (id) on delete set null,
  validada_en           timestamptz,
  creado_en             timestamptz not null default now(),
  actualizado_en        timestamptz not null default now(),

  constraint actividades_estado_check
    check (estado in (
      'asignada',
      'en_curso',
      'pausada_por_servicio',
      'bloqueada',
      'lista_para_revision',
      'validada'
    ))
);

comment on table public.actividades is
  'Actividades internas. Son datos PROPIOS de SIMON.';
comment on column public.actividades.responsable_id is
  'Responsable de la actividad. NULL cuando la actividad esta disponible para tomar.';
comment on column public.actividades.estado is
  'asignada | en_curso | pausada_por_servicio | bloqueada | lista_para_revision | validada';

create index if not exists actividades_empresa_id_idx
  on public.actividades (empresa_id);
create index if not exists actividades_responsable_id_idx
  on public.actividades (responsable_id);
create index if not exists actividades_estado_idx
  on public.actividades (empresa_id, estado);
create index if not exists actividades_creada_por_idx
  on public.actividades (creada_por);
create index if not exists actividades_validada_por_idx
  on public.actividades (validada_por);

create trigger actividades_set_actualizado_en
  before update on public.actividades
  for each row execute function public.actualizar_actualizado_en();

-- ============================================================
-- 16. actividad_registros  (propio · bitacora)
-- ============================================================
create table if not exists public.actividad_registros (
  id             uuid primary key default gen_random_uuid(),
  empresa_id     uuid not null,
  actividad_id   uuid not null references public.actividades (id) on delete cascade,
  autor_id       uuid references public.personas (id) on delete set null,
  accion         text not null,
  que_hizo       text,
  pendiente      text,
  motivo         text,
  siguiente_paso text,
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),

  constraint actividad_registros_accion_check
    check (accion in ('inicio', 'avance', 'pausa', 'retoma', 'bloqueo', 'entrega', 'validacion'))
);

comment on table public.actividad_registros is
  'Bitacora de cambios de estado de las actividades internas. Cada cambio debe tener su registro.';
comment on column public.actividad_registros.accion is
  'inicio | avance | pausa | retoma | bloqueo | entrega | validacion';

create index if not exists actividad_registros_empresa_id_idx
  on public.actividad_registros (empresa_id);
create index if not exists actividad_registros_actividad_id_idx
  on public.actividad_registros (actividad_id);
create index if not exists actividad_registros_autor_id_idx
  on public.actividad_registros (autor_id);
create index on public.actividad_registros (actividad_id, creado_en);

create trigger actividad_registros_set_actualizado_en
  before update on public.actividad_registros
  for each row execute function public.actualizar_actualizado_en();

-- ============================================================
-- 17. sincronizaciones  (registro de sincronizaciones con fuentes)
-- ============================================================
create table if not exists public.sincronizaciones (
  id             uuid primary key default gen_random_uuid(),
  empresa_id     uuid not null,
  fuente         text not null,
  inicio         timestamptz not null default now(),
  fin            timestamptz,
  resultado      text not null default 'en_proceso',
  filas          integer not null default 0,
  error          text,
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),

  constraint sincronizaciones_fuente_check
    check (fuente in ('rp-tech', 'sinot', 'notas-sheet')),
  constraint sincronizaciones_resultado_check
    check (resultado in ('en_proceso', 'exitosa', 'fallida'))
);

comment on table public.sincronizaciones is
  'Registro del resultado de cada sincronizacion con las fuentes externas.';
comment on column public.sincronizaciones.fuente is
  'rp-tech | sinot | notas-sheet';
comment on column public.sincronizaciones.resultado is
  'en_proceso | exitosa | fallida';

create index if not exists sincronizaciones_empresa_id_idx
  on public.sincronizaciones (empresa_id);
create index if not exists sincronizaciones_fuente_idx
  on public.sincronizaciones (empresa_id, fuente, inicio desc);

create trigger sincronizaciones_set_actualizado_en
  before update on public.sincronizaciones
  for each row execute function public.actualizar_actualizado_en();

-- ============================================================
-- 18. configuracion  (propio · parametros configurables)
-- ============================================================
create table if not exists public.configuracion (
  id             uuid primary key default gen_random_uuid(),
  empresa_id     uuid not null,
  clave          text not null,
  valor          text,
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

comment on table public.configuracion is
  'Parametros configurables de SIMON (horario de entrada, tolerancia, segundos por defecto, minutos de pausa...). No se hardcodean.';
comment on column public.configuracion.clave is
  'Clave del parametro. Los ejemplos del manual: hora_entrada, tolerancia, segundos_por_defecto, minutos_pausa.';

create unique index if not exists configuracion_empresa_clave_uidx
  on public.configuracion (empresa_id, clave);
create index if not exists configuracion_empresa_id_idx
  on public.configuracion (empresa_id);

create trigger configuracion_set_actualizado_en
  before update on public.configuracion
  for each row execute function public.actualizar_actualizado_en();
