# 005. Correcciones al modelo inicial

- Estado: aceptada
- Fecha: 2026-11-25

## Contexto

La migracion `20260101000100_modelo_datos.sql` definio las 18 tablas del
modelo. Al auditar el esquema resultante (con `supabase db reset` y
consultas directas a la base) se detectaron seis defectos que impedian que
el modelo cumpliera con el manual y con los requisitos de idempotencia y
resiliencia. Como las migraciones historicas no se reescriben, se creo la
migracion `20260101000300_correcciones_modelo.sql` para aplicar las
correcciones encima.

## Decision

Se aplican las siguientes correcciones:

### 1. `servicios_copia.prioridad` desacoplada de `estado`

**Defecto:** el CHECK original de `prioridad` reutilizaba los mismos
valores que `estado` (`Sin técnico`, `Programado`, `Atendiendo`, `Espera`,
`Terminado`). Eso hacia que la prioridad quedara atada al estado y que el
valor `Urgente` (exigido por la vista 1/6 y los datos de prueba) fuera
rechazado.

**Correccion:**
```sql
alter table public.servicios_copia
  drop constraint if exists servicios_copia_prioridad_check;

alter table public.servicios_copia
  add constraint servicios_copia_prioridad_check
    check (prioridad in ('Urgente', 'Programado'));
```

**Justificacion del manual:** "RP-TECH todavia no tiene campo de prioridad.
Mientras no exista, todos los servicios se muestran como **Programado**." La
prioridad no se deriva del estado; son cosas distintas. El valor `Urgente`
existe en el modelo porque los datos de prueba de T03 exigen "dos urgentes"
y la vista 1/6 ordena "urgentes primero".

### 2. `servicios_copia.estado` admite `Cerrado` y `Anulado`

**Defecto:** el CHECK original no admitia los estados de origen `Cerrado` y
`Anulado`. El manual dice: "Cerrados y anulados no se muestran", lo que
implica que esos estados EXISTEN en la fuente. La copia local debe poder
almacenarlos; el filtrado ocurre en la capa de vistas, no en la tabla.

**Correccion:**
```sql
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
```

### 3. `personas.nombre_mostrar` deja de ser unico

**Defecto:** la migracion original creaba un indice unico
`personas_empresa_nombre_mostrar_uidx`. El manual no define esa regla de
negocio y el nombre mostrado no es un identificador (la vinculacion con el
Sheet es `nombre_en_notas`).

**Correccion:**
```sql
drop index if exists public.personas_empresa_nombre_mostrar_uidx;

create index if not exists personas_empresa_nombre_mostrar_idx
  on public.personas (empresa_id, nombre_mostrar);
```

### 4. `notas_copia` clave natural para idempotencia

**Defecto:** la tabla no tenia clave natural. Sin ella, cada resincronizacion
del Sheet duplica filas y el componente `capacitacion` queda inflado.

**Correccion:**
```sql
create unique index if not exists notas_copia_clave_natural_uidx
  on public.notas_copia (
    empresa_id,
    coalesce(persona_id, '00000000-0000-0000-0000-000000000000'::uuid),
    actividad,
    fecha,
    coalesce(nota, '')
  );
```

La clave natural es la del contrato del Sheet: persona + actividad + fecha +
nota.

### 5. `metas` unicidad por mes truncado

**Defecto:** el indice unico original era sobre `(empresa_id, mes)`, lo que
solo impedía dos metas del mismo dia, no dos metas del mismo mes con dias
distintos. El manual no impone un dia de representacion concreto.

**Correccion:**
```sql
drop index if exists public.metas_empresa_mes_uidx;

create unique index if not exists metas_empresa_mes_uidx
  on public.metas (empresa_id, ((date_trunc('month', mes::timestamp))::date));
```

Se conserva una sola meta por mes y empresa, pero se admite cualquier dia
de representacion en la columna `mes`.

### 6. `public.empresa_id_actual()` resiliente a claim vacio

**Defecto:** la funcion original hacia `current_setting(... )::jsonb ->
> 'empresa_id'`. Cuando `request.jwt.claims` estaba presente pero vacio
(cadena vacia), el cast a `jsonb` fallaba con `ERROR: invalid input syntax
for type json`. Como la funcion se usa en TODAS las politicas RLS, un claim
vacio derrumbaba el acceso completo a la base.

**Correccion:** se reescribe en PL/pgSQL para degradar a `NULL` (sin acceso)
en lugar de fallar:
```sql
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
```

## Decisiones de negocio que siguen PENDIENTES y NO se resuelven aqui

- Prioridad definitiva en RP-TECH (decide Gerencia).
- Reglas finales de puntos y desempate del ranking.
- Horario y tolerancia definitivos de puntualidad.
- Quién crea, asigna y valida las actividades internas.
- Participación del gerente en el ranking.
- Formato definitivo de las marcaciones de SINOT.

Estas decisiones pertenecen a Gerencia / Coordinacion / equipos de origen.
No se inventan en el modelo; se documentan como pendientes en los contratos
y en este ADR.

## Consecuencias

- Positivas: el modelo ahora cumple con el manual (prioridad/estado,
  idempotencia de notas, unicidad de metas) y la RLS no se rompe por un
  claim vacio. El historial de migraciones se conserva intacto.
- Negativas: ninguna tecnica. Las decisiones de negocio pendientes siguen
  pendientes, pero eso es por diseno: no se inventan reglas.
- Mitigaciones: cada correccion esta en su propia seccion de la migracion
  y comentada en la tabla/columna afectada.

## Seguimiento

Aplica a la migracion `20260101000300_correcciones_modelo.sql`. Cuando se
definan las decisiones de negocio pendientes, se actualizaran los
contratos y, si procede, se anadiran nuevas migraciones. Este ADR queda
como registro de las correcciones estructurales necesarias para cerrar la
Etapa 2.