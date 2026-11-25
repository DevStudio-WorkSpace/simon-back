-- ============================================================
-- SIMON · T02 · Correcciones al modelo de datos
--
-- Corrige defectos detectados en la auditoria del modelo inicial
-- (migraciones 20260101000100 y 20260101000200). No se reescriben
-- esas migraciones: se agregan estas correcciones encima.
--
-- 1. `servicios_copia.prioridad` reutilizaba los valores de `estado`.
--    Eso hacia que la prioridad quedara atada al estado del servicio y
--    que el valor `Urgente` (usado por las vistas 1/6 y 3/6, y exigido
--    por los datos de prueba) fuera rechazado por el CHECK. Ademas, el
--    manual dice que mientras RP-TECH no exponga prioridad, TODOS los
--    servicios se consideran `Programado`: la prioridad no se deriva
--    del estado.
--
-- 2. `servicios_copia.estado` no admitia los estados de origen
--    `Cerrado` y `Anulado`. El manual define que "cerrados y anulados
--    no se muestran", lo que implica que esos estados EXISTEN en la
--    fuente. La copia local debe poder almacenarlos; el filtrado
--    ocurre en la capa de vistas, no en la tabla.
--
-- 3. `personas` exigia unicidad de `nombre_mostrar` por empresa. El
--    manual no define esa regla de negocio y el nombre mostrado no es
--    un identificador (la vinculacion con el Sheet es `nombre_en_notas`).
--    Se baja a indice no unico.
--
-- 4. `notas_copia` no tenia clave natural. Sin ella, cada resincronizacion
--    del Sheet duplica filas y el componente de capacitacion queda
--    inflado. La clave natural es la del contrato del Sheet:
--    persona + actividad + fecha + nota.
--
-- 5. `metas` permitia dos metas del mismo mes con dias distintos, porque
--    el indice unico era sobre (empresa_id, mes) y no sobre el mes
--    truncado. Se corrige la unicidad sin imponer un dia de
--    representacion que el manual no define.
--
-- 6. `public.empresa_id_actual()` fallaba con error de conversion JSON
--    cuando `request.jwt.claims` estaba presente pero vacio. Como la
--    funcion se usa en TODAS las políticas RLS, un claim vacio
--   derrumbaba el acceso completo a la base. Ahora degrada a NULL.
--
-- Decisiones de negocio que siguen PENDIENTES y NO se resuelven aqui:
--   - Prioridad definitiva en RP-TECH (decide Gerencia).
--   - Reglas finales de puntos y desempate del ranking.
--   - Horario y tolerancia definitivos de puntualidad.
--   - Quién crea, asigna y valida las actividades internas.
--   - Participación del gerente en el ranking.
--   - Formato definitivo de las marcaciones de SINOT.
-- Ver docs/decisiones/0005-correcciones-al-modelo-inicial.md
-- ============================================================

-- ------------------------------------------------------------
-- 1. Prioridad de los servicios
--
-- Valores actuales: `Urgente` (cuando el servicio se marca como tal)
-- y `Programado` (valor por defecto, y valor unico mientras RP-TECH
-- no exponga un campo de prioridad).
-- ------------------------------------------------------------
alter table public.servicios_copia
  drop constraint if exists servicios_copia_prioridad_check;

alter table public.servicios_copia
  add constraint servicios_copia_prioridad_check
    check (prioridad in ('Urgente', 'Programado'));

comment on column public.servicios_copia.prioridad is
  'Urgente | Programado. PENDIENTE - RP-TECH aun no expone campo de prioridad: mientras exista ese campo, todo servicio sincronizado se guarda como Programado. El valor Urgente solo lo usa el dato de prueba o una marcacion interna posterior a un acuerdo de Gerencia.';

-- ------------------------------------------------------------
-- 2. Estados de origen admitidos en la copia
--
-- `Cerrado` y `Anulado` son estados de RP-TECH que el manual excluye de
-- las vistas, no de la copia local.
-- ------------------------------------------------------------
alter table public.servicios_copia
  drop constraint if exists servicios_copia_estado_check;

alter table public.servicios_copia
  add constraint servicios_copia_estado_check
    check (estado in (
      'Sin técnico',
      'Programado',
      'Atendiendo',
      'Espera',
      'Terminado',
      'Cerrado',
      'Anulado'
    ));

comment on column public.servicios_copia.estado is
  'Estado mapeado desde RP-TECH: Sin técnico | Programado | Atendiendo | Espera | Terminado | Cerrado | Anulado. Cerrado y Anulado se conservan en la copia pero NO se muestran en las vistas.';

-- ------------------------------------------------------------
-- 3. El nombre mostrado de una persona no es un identificador
-- ------------------------------------------------------------
drop index if exists public.personas_empresa_nombre_mostrar_uidx;

create index if not exists personas_empresa_nombre_mostrar_idx
  on public.personas (empresa_id, nombre_mostrar);

comment on column public.personas.nombre_mostrar is
  'Nombre que se muestra en pantalla. NO es un identificador unico: dos personas de la misma empresa pueden coincidir. La vinculacion con el Sheet de notas es `nombre_en_notas`.';

-- ------------------------------------------------------------
-- 4. Clave natural de las notas: idempotencia de la resincronizacion
-- ------------------------------------------------------------
create unique index if not exists notas_copia_clave_natural_uidx
  on public.notas_copia (
    empresa_id,
    coalesce(persona_id, '00000000-0000-0000-0000-000000000000'::uuid),
    actividad,
    fecha,
    coalesce(nota, '')
  );

comment on table public.notas_copia is
  'Copia local de las notas del Sheet "Registro de notas - Nivel 1". SIMON SOLO LEE el Sheet: nunca escribe. La clave natural (empresa, persona, actividad, fecha, nota) hace idempotente la resincronizacion.';

-- ------------------------------------------------------------
-- 5. Una sola meta por mes y empresa
--
-- El indice unico anterior era sobre (empresa_id, mes), lo que solo
-- impedia dos metas del mismo dia, no dos metas del mismo mes. Se
-- reemplaza por uno sobre el mes truncado: se conserva una sola meta por
-- mes y empresa, pero se admite cualquier dia de representacion en la
-- columna `mes` (no se impone un dia que el manual no define).
-- ------------------------------------------------------------
drop index if exists public.metas_empresa_mes_uidx;

create unique index if not exists metas_empresa_mes_uidx
  on public.metas (empresa_id, ((date_trunc('month', mes::timestamp))::date));

comment on column public.metas.mes is
  'Mes al que corresponde la meta. Se recomienda el primer dia del mes. La unicidad se aplica sobre el mes truncado: una sola meta por mes y empresa.';

-- ------------------------------------------------------------
-- 6. Resiliencia del helper de RLS
--
-- `current_setting(..., true)` devuelve NULL si el parametro no existe y
-- una cadena vacia si esta presente pero vacio. El cast a jsonb fallaba
-- en el segundo caso y tumbaba todas las políticas. Ahora cualquier claim
-- ausente, vacio o malformado degrada a NULL (sin acceso).
--
-- Se mantiene `stable` y el resultado en cache por sentencia.
-- ------------------------------------------------------------
create or replace function public.empresa_id_actual()
returns uuid
language plpgsql
stable
as $$
declare
  claims text;
begin
  claims := current_setting('request.jwt.claims', true);

  if claims is null or btrim(claims) = '' then
    return null;
  end if;

  begin
    return ((claims::jsonb) ->> 'empresa_id')::uuid;
  exception
    when others then
      return null;
  end;
end;
$$;

comment on function public.empresa_id_actual() is
  'Devuelve el empresa_id del usuario autenticado, o NULL si no existe o no es valido. Punto unico de integracion con Supabase Auth. Degrada a NULL (sin acceso) en lugar de fallar.';
