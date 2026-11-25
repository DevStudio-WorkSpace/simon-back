# 003. Modelo multiempresa y RLS por empresa_id

- Estado: aceptada
- Fecha: 2026-11-25

## Contexto

SIMON debe servir a una o varias empresas (el manual no restringe a una
sola). Cada fila de cada tabla pertenece a una empresa y el alcance de cada
peticion debe limitarse a la empresa del usuario autenticado.

Supabase Auth expone el `empresa_id` del usuario a traves de un claim en el
JWT. El mecanismo definitivo de asignacion de ese claim (perfil en tabla,
claim directo, etc.) **aun no esta definido** por Gerencia / Coordinacion.

## Decision

- Todas las tablas llevan `empresa_id uuid NOT NULL`.
- RLS habilitado en las 18 tablas.
- El alcance se resuelve con dos funciones auxiliares:
  - `public.empresa_id_actual()`: lee el claim `empresa_id` del JWT. Degrada
    a `NULL` (sin acceso) si el claim falta, esta vacio o es invalido.
  - `public.pertenece_a_empresa(uuid)`: compara el `empresa_id` de la fila
    con el del usuario.
- Las politicas son identicas para todas las tablas: `SELECT`, `INSERT`,
  `UPDATE`, `DELETE` para el rol `authenticated` con `USING` y `WITH CHECK`
  sobre `public.pertenece_a_empresa(empresa_id)`.
- El rol `anon` no tiene politicas: sin acceso.
- El rol `service_role` ignora RLS (bypass). Lo usa el backend para las
  sincronizaciones.
- **No hay permisos diferenciados por rol** (`tecnico`, `coordinacion`,
  `administrativo`, `gerencia`). El manual define los roles de `personas`,
  pero no define que puede hacer cada uno. Esa es una decision de negocio
  pendiente. Hasta que se defina, todas las politicas son de alcance
  `empresa_id`, sin distincion por rol.

## Alternativas consideradas

- **RLS por tabla de perfiles**: consultar una tabla `perfiles` que mapee
  `auth.uid()` a `empresa_id`. Se descarta porque el manual dice que se
  reutilizan los patrones de RP-TECH y SIREP, y en esos proyectos el claim
  va en el JWT. Ademas, una tabla de perfiles anade una union extra en cada
  politica.
- **RLS con `current_user`**: no sirve porque Supabase usa el rol
  `authenticated` para todos los usuarios autenticados; el usuario real
  esta en el JWT, no en el rol de Postgres.
- **Permisos por rol de `personas`**: el manual no define que puede hacer
  cada rol. Inventarlos ahora seria crear reglas de negocio que no existen.
  Se deja pendiente.

## Consecuencias

- Positivas: un solo punto de integracion con Supabase Auth
  (`empresa_id_actual()`); politicas identicas y auditable; sin dependencia
  de una tabla de perfiles.
- Negativas: si el claim no llega en el JWT, el usuario no ve nada. La
  funcion degrada a `NULL` en lugar de fallar, pero eso significa "sin
  acceso".
- Mitigaciones: la funcion `empresa_id_actual()` es el unico punto a
  cambiar cuando se defina el mecanismo definitivo. El resto del codigo no
  se toca.

## Seguimiento

Aplica a todas las tablas de SIMON. Cuando Gerencia / Coordinacion definan
el mecanismo de asignacion del `empresa_id` al usuario, se actualiza
`public.empresa_id_actual()` y este ADR se marca como `reemplazada` con uno
nuevo que describa el mecanismo definitivo.