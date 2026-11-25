# 004. Enums como CHECK constraints en vez de tipos ENUM

- Estado: aceptada
- Fecha: 2026-11-25

## Contexto

El modelo de datos tiene campos con valores enumerados (roles, estados,
tipos, acciones, origenes). Postgres ofrece `CREATE TYPE ... AS ENUM`, pero
eso crea un objeto de catalogo que vive fuera de las migraciones versionadas
y exige `ALTER TYPE ... ADD VALUE` para ampliarlo, lo que rompe la
reproducibilidad de `supabase db reset` y dificulta el trabajo en ramas
paralelas.

## Decision

Todos los valores enumerados se implementan como **CHECK constraints** sobre
columnas `text`:

```sql
constraint nombre_check
  check (campo in ('valor1', 'valor2', 'valor3'))
```

Ventajas:

- La lista de valores permitidos queda **dentro de la migracion** y se
  versiona igual que el resto del esquema.
- Para anadir un valor se hace `ALTER TABLE ... DROP CONSTRAINT ... ADD
  CONSTRAINT ...` en una migracion nueva: el historial no se toca.
- `supabase db reset` reconstruye el esquema identico en cualquier
  entorno.
- No hay objetos `TYPE` huérfanos ni dependencias de catalogo.

## Alternativas consideradas

- **`CREATE TYPE ... AS ENUM`**: se descarta por las razones anteriores.
- **Tabla de referencia (lookup)**: anade una union en cada consulta y
  obliga a mantener la tabla. Para listas pequenas y estables (roles,
  estados, tipos de vista) el `CHECK` es mas simple y no pierde
  expresividad.
- **Validacion solo en aplicacion**: se descarta porque la base de datos
  es la ultima barrera y RLS/politicas no pueden validar valores de
  dominio.

## Consecuencias

- Positivas: esquema reproducible, migraciones puramente DDL, sin objetos
  de catalogo fuera de control.
- Negativas: el optimizador de Postgres no sabe que la columna tiene un
  dominio finito (no hay estadisticas de enum). Para las tablas de SIMON
  (miles de filas, no millones) la diferencia es irrelevante.
- Mitigaciones: si en el futuro una tabla crece y el planificador
  beneficiara de un enum real, se puede migrar a `ENUM` con una migracion
  dedicada, sin tocar el resto.

## Seguimiento

Aplica a todos los `CHECK` constraints de enumeracion en la migracion
`20260101000100_modelo_datos.sql` y sus correcciones en
`20260101000300_correcciones_modelo.sql`. Cualquier nuevo valor enumerado
sigue este patron.