# Arquitectura

> Documento vivo. Se actualiza a medida que avanza el proyecto.
> Es responsabilidad del lider tecnico (Edwin) mantenerlo al dia.

## Estado actual

El proyecto se encuentra en la **Etapa 2 (modelo de datos y contratos)**.

La **Etapa 1 (base del proyecto)** esta terminada y verificada: repositorio,
NestJS con TypeScript estricto, ESLint, Prettier, Jest, CI, migraciones
versionadas y el esqueleto del backend.

En la Etapa 2 estan terminados:

- El **modelo de datos**: las 18 tablas con `id`, `empresa_id`,
  `creado_en`, `actualizado_en`, relaciones, indices y RLS.
- Los **contratos** con las tres fuentes externas.
- Este documento y el registro de decisiones.

**Todavia no existe logica de negocio**: no hay endpoints de dominio
(T05, T06, T07), ni conectores reales (T08), ni calculo de puntos (T09),
ni despliegue (T10). El backend expone unicamente `/api` y `/api/health`.

## Vision general

```
                        ┌───────────────┐
                        │    RP-TECH    │  ordenes de servicio
                        │  (solo lect.) │  -> servicios_copia
                        └───────┬───────┘
                                │
┌───────────────┐               │        ┌──────────────────┐
│     SINOT     │───────────────┼───────>│                  │
│  (solo lect.) │  asistencia  │        │  SIMON Backend   │
│               │  -> marcaciones_copia   │   (NestJS)       │
└───────────────┘               │        │                  │
                                │        │  - ordenes (T06) │
┌───────────────┐               │        │  - vistas  (T05) │
│  Google Sheet │───────────────┼───────>│  - sync    (T08) │
│ Registro de   │   notas      │        │  - puntos   (T09)│
│ notas Nivel 1 │  -> notas_copia       │                  │
└───────────────┘               │        └────────┬─────────┘
                                │                 │
                                │                 v
                                │        ┌──────────────────┐
                                │        │     Supabase     │
                                │        │ (PostgreSQL +    │
                                │        │  Auth + Realtime │
                                │        │  + RLS)          │
                                │        └────────┬─────────┘
                                │                 │
                                │                 v
                                │        ┌──────────────────┐
                                │        │  SIMON Frontend  │
                                │        │  /pantalla/{cod} │
                                │        │  /admin          │
                                │        └────────┬─────────┘
                                │                 │
                                │                 v
                                │        ┌──────────────────┐
                                └───────>│   TV  (Android)  │
                                     ordenes│  kiosco + web   │
                                          └──────────────────┘
```

Lectura del diagrama:

- **Las tres fuentes externas entran al backend en un solo sentido.** SIMON
  las lee; nunca les escribe.
- **El backend es el unico que habla con la base de datos.** El frontend
  consume la API y el canal Realtime, no la base de datos directamente.
- **La TV no calcula nada.** Envia ordenes al backend y pinta lo que el
  backend le entrega.

## Componentes

| Componente        | Tecnologia             | Responsabilidad                                     |
| ----------------- | ---------------------- | --------------------------------------------------- |
| `simon-back`      | NestJS 11 + TypeScript | API HTTP, logica de negocio, sincronizacion, ordenes. |
| Base de datos     | Supabase (PostgreSQL 17)| Persistencia, Auth, Realtime y RLS.                 |
| `simon-front`     | Next.js (otro repositorio) | Pantalla `/pantalla/{codigo}` y administrador `/admin`. |

La **Supabase CLI v3** esta instalada como dependencia de desarrollo. El
proyecto usa `supabase/config.jsonc` (formato de la v3) y las migraciones
viven en `supabase/migrations/`.

El frontend del modulo SIMON es un proyecto independiente y **no forma parte
de este repositorio**.

## Capas del backend

El codigo se organiza en las siguientes capas dentro de `src/`:

```
src/
├── main.ts                 Bootstrap: prefijos, pipes, filtros, interceptores.
├── app.module.ts           Modulo raiz. Compone Config, Database y Health.
├── app.controller.ts       Endpoint raiz de informacion del servicio.
├── app.service.ts          Logica del endpoint raiz.
├── config/                 Configuracion tipada y validacion de entorno.
│   ├── app.config.ts         Configuracion de la aplicacion (registerAs).
│   ├── configuration.ts      Indice de configuraciones.
│   └── env.validation.ts     Validacion de variables de entorno al arrancar.
├── common/                Utilidades transversales.
│   ├── filters/              Manejo global de errores HTTP.
│   └── interceptors/         Registro de peticiones HTTP.
├── database/              Acceso a datos.
│   └── supabase.service.ts   Cliente de Supabase (perezoso, sin modelo).
├── health/                Sonda de salud del servicio.
└── modules/               Modulos de dominio (ver modules/README.md).
```

### Convenciones

- **Modulos de dominio**: cada entidad de negocio (personas, pantallas,
  dispositivos, ordenes, etc.) se implementara como un modulo NestJS en
  `src/modules/<entidad>/`, con `*.controller.ts`, `*.service.ts` y su
  repositorio de datos.
- **Capas**: los controladores no acceden a Supabase directamente; lo hacen
  a traves de los servicios, que a su vez usan la capa `database/`.
- **Entorno**: ninguna credencial se lee directamente con `process.env` fuera
  de `src/config/`. El resto del codigo usa `ConfigService`.

## Modelo de datos

Definido en `supabase/migrations/`. Se aplica con `supabase db reset`.

### Convenciones

- Nombres de tablas y columnas en **espanol y `snake_case`**.
- Todas las tablas llevan `id` (uuid, PK), `empresa_id` (uuid, obligatorio),
  `creado_en` y `actualizado_en` (timestamptz, no nulos).
- `actualizado_en` lo mantiene el trigger `public.actualizar_actualizado_en()`
  en cada `UPDATE`. No hay que enviarlo a mano.
- Los valores enumerados se implementan como `CHECK` constraints, no como
  `ENUM` de Postgres: asi los valores permitidos quedan versionados dentro
  de las migraciones y se pueden ampliar sin `ALTER TYPE`.
- Las tablas de copia (`*_copia`) son de **solo lectura desde el punto de
  vista de negocio**: las escribe el proceso de sincronizacion, no un
  usuario.

### Las 18 tablas

| # | Tabla                | Origen        | Proposito                                        |
| - | -------------------- | ------------- | ------------------------------------------------ |
| 1 | `personas`           | SIMON         | Personas del area, con sus vinculos a cada fuente. |
| 2 | `pantallas`          | SIMON         | Televisores controlados por SIMON.                |
| 3 | `pantallas_vistas`   | SIMON         | Vistas que rotan en cada pantalla, con su orden y segundos. |
| 4 | `pantallas_estado`   | SIMON         | Estado actual de cada pantalla: vista y pausa.    |
| 5 | `dispositivos`       | SIMON         | Dispositivos autorizados a controlar una pantalla. |
| 6 | `ordenes`            | SIMON         | Registro de las ordenes enviadas a las pantallas. |
| 7 | `servicios_copia`    | RP-TECH       | Copia local de los servicios.                    |
| 8 | `marcaciones_copia`  | SINOT         | Copia local de las marcaciones de asistencia.     |
| 9 | `notas_copia`        | Google Sheet  | Copia local de las notas de capacitacion.        |
| 10 | `reglas_puntos`     | SIMON         | Reglas de calculo de puntos, configurables.      |
| 11 | `puntos`            | SIMON         | Puntos asignados, con su origen.                 |
| 12 | `metas`             | SIMON         | Meta comercial del mes (porcentaje).              |
| 13 | `anuncios`          | SIMON         | Anuncio del dia.                                 |
| 14 | `marquesina`        | SIMON         | Mensajes de la franja inferior.                  |
| 15 | `actividades`       | SIMON         | Actividades internas.                             |
| 16 | `actividad_registros`| SIMON        | Bitacora de las actividades.                      |
| 17 | `sincronizaciones`  | SIMON         | Resultado de cada sincronizacion con las fuentes.|
| 18 | `configuracion`     | SIMON         | Parametros configurables (no se hardcodean).      |

### Relaciones

```
personas ──┬─< servicios_copia      (persona_id)
           ├─< marcaciones_copia    (persona_id)
           ├─< notas_copia          (persona_id)
           ├─< puntos               (persona_id)
           ├─< actividades          (responsable_id, creada_por, validada_por)
           ├─< actividad_registros (autor_id)
           └─< ordenes              (usuario_id)

pantallas ──┬─< pantallas_vistas     (pantalla_id)
            ├─< pantallas_estado     (pantalla_id)
            ├─< dispositivos         (pantalla_id)
            └─< ordenes              (pantalla_id)

dispositivos ──< ordenes              (dispositivo_id)
actividades  ──< actividad_registros (actividad_id)
reglas_puntos ──< puntos              (regla_id)
```

Notas sobre el borrado:

- Las tablas hijas de `pantallas` y `actividades` usan `ON DELETE CASCADE`:
  al borrar una pantalla o una actividad, se van sus filas dependientes.
- Las referencias a `personas` usan `ON DELETE SET NULL`: el historico de
  una persona que se da de baja **no se pierde**; el registro queda sin
  persona asignada.
- **Excepcion:** `puntos.persona_id` es `NOT NULL` y usa `ON DELETE
  CASCADE`. Los puntos no pueden quedar huerfanos (no tendrian a quien
  atribuirse), y ademas son un dato derivado y recalculable, no
  historico. Es la unica FK a `personas` que no usa `SET NULL`.
- `ordenes.dispositivo_id` y `ordenes.usuario_id` usan `SET NULL`; el
  registro de la orden sobrevive al borrado del dispositivo o de la
  persona.

### Indices

Toda tabla tiene indice por `empresa_id`, porque ese es el filtro que
aplica RLS en cada consulta. Ademas:

| Consulta tipica                                  | Indice que la sostiene                                    |
| ------------------------------------------------ | --------------------------------------------------------- |
| Servicios del dia y posventa pendiente           | `servicios_copia_fecha_idx`, `servicios_copia_posventa_idx` |
| Marcaciones de un dia                            | `marcaciones_copia_empresa_persona_fecha_uidx`, `marcaciones_copia_fecha_idx` |
| Historial de una actividad                       | `actividad_registros_actividad_id_creado_en_idx`            |
| Puntos del mes                                   | `puntos_fecha_idx`                                         |
| Ultima sincronizacion por fuente                | `sincronizaciones_fuente_idx`                              |
| Busqueda de una pantalla por codigo              | `pantallas_codigo_uidx`                                    |

Los indices de consulta empiezan siempre por `empresa_id`, porque ese es
el filtro que RLS aplica en cada consulta: un indice que no lo cubre no
sirve. `servicios_copia_posventa_idx` es un indice parcial
(`WHERE posventa_pendiente`), porque el indicador "por llamar" solo mira
los servicios con posventa pendiente.

Las claves naturales que hacen idempotente la resincronizacion son indices
unicos: `servicios_copia_empresa_numero_orden_uidx`,
`marcaciones_copia_empresa_persona_fecha_uidx` y
`notas_copia_clave_natural_uidx`.

### Configuracion

`configuracion` es la tabla de parametros. El manual es explicito:

> "Las reglas de puntos, el horario, la tolerancia y los tiempos van en
> tablas de configuracion, no en el codigo."

| Clave              | Tipo en `configuracion` | Que configura                                   |
| ------------------ | ---------------------- | ----------------------------------------------- |
| `hora_entrada`     | `text` | Hora de entrada del equipo. Se guarda como texto (`'09:05'`). |
| `tolerancia`       | `text` | Minutos de tolerancia para la puntualidad.     |
| `segundos_por_defecto` | `text` | Segundos de cada vista por defecto.          |
| `minutos_pausa`    | `text` | Minutos de pausa automatica (10 por defecto).  |

`configuracion` tiene dos columnas de contenido: `clave` (el nombre del
parametro, `NOT NULL`) y `valor` (el valor, `text` y admite `NULL`). El
valor se guarda **siempre como texto**, con una clave por empresa
(`configuracion_empresa_clave_uidx`), y cada parametro se convierte a su
tipo (tiempo, minutos, segundos) en la capa de codigo que lo usa. La tabla
no tiene columna de tipo ni de unidad: el tipo de cada clave es
conocimiento de la aplicacion, y se documenta aqui como tabla de
referencia.

La **hora de entrada y la tolerancia** salen de `configuracion` (claves
`hora_entrada` y `tolerancia`), nunca del codigo. El umbral 9:05 / 9:06
del manual es el valor provisional.

Las reglas de puntos viven aparte, en `reglas_puntos`, porque tienen
componente, evento, vigencia y pueden ser provisionales.

## Row Level Security

RLS esta **habilitado en las 18 tablas**. El patron es identico en todas:

- `anon`: sin acceso. No hay politica para este rol.
- `authenticated`: cuatro politicas por tabla (`select`, `insert`,
  `update`, `delete`) filtradas por `empresa_id`.
- `service_role`: ignora RLS (bypass). Es el rol que usa el backend para
  las sincronizaciones.

El alcance se resuelve con dos funciones:

| Funcion                          | Que hace                                              |
| -------------------------------- | ----------------------------------------------------- |
| `public.empresa_id_actual()`     | Lee el `empresa_id` del JWT del usuario. Degrada a `NULL` si el claim falta, esta vacio o es invalido. |
| `public.pertenece_a_empresa(uuid)` | Compara el `empresa_id` de la fila con el del usuario. |

El alcance por empresa es el unico permiso definido. **No hay permisos
diferenciados por rol** (`tecnico`, `coordinacion`, `administrativo`,
`gerencia`): el manual define los roles de `personas`, pero no define que
puede hacer cada uno. Esa es una decision de negocio pendiente, documentada
en `docs/decisiones/0003-modelo-multiempresa-y-rls.md`.

El mecanismo concreto por el que el `empresa_id` llega al JWT tambien esta
pendiente. La funcion `public.empresa_id_actual()` es el **unico** punto que
hay que cambiar cuando se defina.

## Fuentes externas y copias locales

SIMON solo lee las fuentes. Para cada una hay una **copia local** con su
propio instante de sincronizacion.

| Fuente      | Tabla destino      | Vinculo de persona          | Contrato                       |
| ----------- | ------------------ | --------------------------- | ------------------------------ |
| RP-TECH     | `servicios_copia`  | `personas.rptech_id`        | [`contratos/rp-tech.md`](contratos/rp-tech.md) |
| SINOT       | `marcaciones_copia`| `personas.sinot_id`         | [`contratos/sinot.md`](contratos/sinot.md) |
| Google Sheet| `notas_copia`      | `personas.nombre_en_notas`  | [`contratos/notas-sheet.md`](contratos/notas-sheet.md) |

`personas` tiene tres columnas de vinculo porque cada fuente identifica a
las personas de forma distinta: RP-TECH por id, SINOT por id y el Sheet por
nombre.

## Concepto de sincronizacion

Toda sincronizacion con una fuente externa es un proceso del backend
(programado, no por webhook) que sigue siempre la misma secuencia:

```
1. crear registro en sincronizaciones
   fuente = 'rp-tech' | 'sinot' | 'notas-sheet'
   resultado = 'en_proceso'
   inicio = now()

2. pedir los datos a la fuente (solo lectura)

3. mapear y validar cada fila
   - fila invalida  -> se descarta y se acumula el motivo del error
   - fila valida    -> se inserta o se actualiza por clave natural

4. cerrar el registro
   fin = now()
   resultado = 'exitosa' | 'fallida'
   filas = <n> filas procesadas
   error = <detalle, si hubo>
```

Reglas que no se negocian:

- **Si la fuente falla, la copia anterior se conserva intacta.** El paso 3
  nunca borra filas que no vinieron en la respuesta.
- **La copia es idempotente.** La clave natural de cada tabla destino
  convierte una resincronizacion en una actualizacion, no en un duplicado.
- **Cada fila guarda su propio `sincronizado_en`**, que permite saber que
  datos son recientes.
- **La ultima copia valida** de una fuente es la del ultimo registro de
  `sincronizaciones` con `resultado = 'exitosa'`.

La implementacion de los conectores corresponde a **T08** y no esta en esta
etapa.

## Flujo conceptual de una orden

Sin implementar la API (corresponde a **T06**), el flujo previsto es:

```
Control remoto o botonera (TV)
   -> POST /pantallas/{codigo}/ordenes
      - accion: anterior | siguiente | pausa | play | ir_a
      - origen: control remoto | botonera | administrador
      - se valida el codigo del dispositivo o la sesion del administrador
   -> se inserta la orden en `ordenes`
   -> se actualiza `pantallas_estado` (vista actual, pausa, pausa_hasta)
   -> Supabase Realtime notifica el cambio
   -> la TV y el administrador reciben el estado nuevo y lo pintan
```

La pausa tiene vencimiento: `pantallas_estado.pausa_hasta` guarda hasta
cuando dura, y el tiempo en minutos sale de `configuracion`
(`minutos_pausa`). El manual pide 10 minutos por defecto, configurables.

## Realtime

Supabase Realtime es el mecanismo de difusion. La TV y el administrador se
suscriben a los cambios de `pantallas_estado` (y de las tablas que alimentan
las vistas) y redibujan cuando llega algo nuevo.

Requisitos que fija el manual:

- Con dos navegadores abiertos, un cambio en uno se ve en el otro en **menos
  de un segundo**.
- Si se corta la red, la pantalla **reconecta sola** y muestra la hora del
  ultimo dato recibido.

La suscripcion y la reconexion las implementa el frontend; el backend solo
garantiza que el estado este disponible y que los cambios se propaguen.

## Decisiones

Las decisiones arquitectonicas estan registradas en `docs/decisiones/`:

| #   | Decision                                                   | Estado    |
| --- | ---------------------------------------------------------- | --------- |
| 001 | Stack tecnologica del backend                              | aceptada  |
| 002 | Supabase CLI como dependencia de desarrollo                | aceptada  |
| 003 | Modelo multiempresa y RLS por `empresa_id`                | aceptada  |
| 004 | Enums como `CHECK` constraints en vez de tipos `ENUM`      | aceptada  |
| 005 | Correcciones al modelo inicial                             | aceptada  |

Las decisiones de negocio pendientes **no** se documentan como decisiones
tecnicas. Las que quedan abiertas (prioridad en RP-TECH, formato de las
marcaciones de SINOT, reglas finales de puntos, desempate del ranking,
horario y tolerancia, responsables de las actividades, participacion del
gerente en el ranking) estan listadas en
`docs/decisiones/0005-correcciones-al-modelo-inicial.md` y, cuando
afectan a una fuente, en el contrato correspondiente. **Ninguna bloquea la
Etapa 2**: el modelo y los contratos estan cerrados y los conectores
trabajan contra datos de prueba con el mismo contrato.
