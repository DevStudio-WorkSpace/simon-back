# simon-back

Backend del módulo **SIMON**: API HTTP en NestJS + persistencia en PostgreSQL
(Supabase).

SIMON es el sistema de pantallas informativas del área de Soporte Técnico de GO
Service LATAM. Este repositorio contiene la API, la capa de datos y el conector
de solo lectura con RP-TECH.

---

# 1. Ejecución local (flujo principal)

El flujo principal de este proyecto es **Supabase local + `simon-back` local**.
Son dos procesos independientes, normalmente en dos terminales.

```text
┌─────────────────────────────┐
│  NestJS / Node.js           │
│  simon-back                 │
│  API HTTP                   │
│  localhost:3000/api         │
└──────────────┬──────────────┘
               │ SUPABASE_URL
               │ SUPABASE_ANON_KEY
               │ o SUPABASE_SERVICE_ROLE_KEY
               ▼
┌─────────────────────────────┐
│  Supabase local (CLI v3)    │
│  PostgreSQL 17 + RLS        │
│  API: 127.0.0.1:54321       │
│  DB:  127.0.0.1:54322       │
└─────────────────────────────┘
```

> `npm run start:dev` **no** levanta Supabase. `npm run supabase -- start`
> **no** levanta NestJS. Son dos comandos separados.

## 1.1 Requisitos previos

| Requisito | Versión / detalle | Dónde está definido |
|---|---|---|
| Node.js | `>= 22.0.0` | `package.json` → `engines.node` |
| npm | junto con Node.js | — |
| Docker Desktop / Docker Engine | daemon **en ejecución** (lo exige `supabase start`) | `docs/decisiones/0002-supabase-cli-como-dependencia.md` |
| Supabase CLI | **no se instala globalmente**: viene como dependencia de desarrollo (`supabase@^3.4.0`) y se invoca con `npm run supabase --` | `package.json` → `scripts.supabase` / `devDependencies.supabase` |
| Git | cualquiera | — |

Comprobaciones:

```bash
node --version
npm --version
docker --version
npm run supabase -- --version
```

## 1.2 Instalación de dependencias

```bash
npm ci
```

`npm ci` es lo indicado porque instala exactamente las versiones fijadas en
`package-lock.json` (incluida la versión de la Supabase CLI).

## 1.3 Variables de entorno

Copia el ejemplo:

```bash
cp .env.example .env
```

En Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

`.env` está en `.gitignore` (junto con `.env.*`, salvo `.env.example`): **no
debe subirse al repositorio**.

El arranque lee los ficheros en este orden (`src/app.module.ts`):

```ts
envFilePath: ['.env.local', '.env']
```

Es decir, `.env.local` tiene prioridad sobre `.env` si existe.

### Variables que usa el código

| Variable | Requerida | Default en código | Para qué sirve |
|---|---|---|---|
| `PORT` | No | `3000` | Puerto HTTP. Se valida: entero entre 1 y 65535 (`src/config/env.validation.ts`) |
| `NODE_ENV` | No | `development` | Entorno. Si vale `production` **no se monta Swagger** |
| `API_PREFIX` | No | `api` | Prefijo global de rutas (`app.setGlobalPrefix`) |
| `SUPABASE_URL` | No* | `''` | URL de Supabase. *Necesaria para trabajar contra PostgreSQL |
| `SUPABASE_ANON_KEY` | No* | `''` | Clave pública. *Necesaria si no se usa `SUPABASE_SERVICE_ROLE_KEY` |
| `SUPABASE_SERVICE_ROLE_KEY` | No | `''` | Clave de servicio. El cliente de Supabase la **prioriza** sobre la anon key |
| `SIMON_EMPRESA_ID` | No | `11111111-1111-4111-8111-111111111111` | `empresa_id` por defecto (multiempresa / RLS) |
| `SIMON_ADMIN_TOKEN` | No | `simon-admin-dev-session` | Token Bearer de sesión administrativa de desarrollo |
| `RP_TECH_URL` | No | `''` | URL de la función de RP-TECH. Si falta, el conector queda **apagado** |
| `RP_TECH_CLAVE` | No | `''` | Clave del conector (cabecera `x-simon-clave`). Si se define `RP_TECH_URL`, es **obligatoria** y debe tener **32 caracteres o más** |
| `RP_TECH_INTERVALO_SEGUNDOS` | No | `30` | Intervalo de sincronización |
| `RP_TECH_MARGEN_SEGUNDOS` | No | `5` | Margen de reloj aplicado al cursor |
| `RP_TECH_TIMEOUT_SEGUNDOS` | No | `15` | Timeout de la llamada HTTP a RP-TECH |
| `RP_TECH_CREAR_PERSONAS` | No | `true` | Si vale `false` no se crean personas nuevas a partir de técnicos de RP-TECH |

Notas:

- `RP_TECH_MARGEN_SEGUNDOS` y `RP_TECH_TIMEOUT_SEGUNDOS` **no aparecen en
  `.env.example`**, pero sí se leen en `src/config/rptech.config.ts`.
- `RP_TECH_URL` debe usar `https://`, salvo que el host sea `localhost` o
  `127.0.0.1` (excepción pensada para desarrollo).
- `.env.example` incluye además `SINOT_BASE_URL` **comentado**: no hay
  conector de SINOT implementado, es una variable placeholder.
- Ninguna variable es obligatoria para arrancar: `validateEnv` solo exige que
  `PORT` sea válido. Sin credenciales de Supabase el backend funciona con un
  conjunto de datos **en memoria** (ver §1.8).

## 1.4 `.env.example`

Existe `simon-back/.env.example` (47 líneas) con las variables comentadas y
los valores por defecto documentados:

```env
PORT=3000
NODE_ENV=development
API_PREFIX=api
SUPABASE_URL=
SUPABASE_ANON_KEY=
```

El `.env` que hay hoy en la máquina tiene `PORT=3001` y las variables de
Supabase sin completar.

## 1.5 Supabase local

1. Docker debe estar iniciado:

   ```bash
   docker ps
   ```

2. Levantar el stack local (usa `supabase/config.jsonc`):

   ```bash
   npm run supabase -- start
   ```

3. Ver las URLs y claves del stack local:

   ```bash
   npm run supabase -- status
   ```

4. Volcar esas credenciales a `.env`:

   ```env
   PORT=3000
   NODE_ENV=development
   API_PREFIX=api

   SUPABASE_URL=http://127.0.0.1:54321
   SUPABASE_ANON_KEY=<ANON_KEY_LOCAL>
   SUPABASE_SERVICE_ROLE_KEY=<SERVICE_ROLE_KEY_LOCAL>
   ```

   El backend prioriza `SUPABASE_SERVICE_ROLE_KEY` porque las políticas RLS
   bloquean el rol `anon` (`src/database/supabase.service.ts`).

### Servicios y puertos del stack local

Valores leídos de `supabase/config.jsonc`:

| Servicio | Dirección | Habilitado |
|---|---|---|
| Supabase API (PostgREST/Auth/Realtime) | `http://127.0.0.1:54321` | sí |
| PostgreSQL | `127.0.0.1:54322` | sí |
| Shadow DB (para `db diff`) | `127.0.0.1:54320` | sí |
| Supabase Studio | `http://127.0.0.1:54323` | sí |
| SMTP de pruebas (Interfaz web) | `127.0.0.1:54324` | sí |
| Analytics | `127.0.0.1:54327` | sí |
| Pooler de conexiones | `127.0.0.1:54329` | **no** |
| Edge runtime (inspección) | `127.0.0.1:8083` | sí |

Otros datos de la configuración local: `project_id` = `simon-back`, PostgreSQL
**major_version 17**, `api.schemas` = `public` y `graphql_public`,
`api.max_rows` = `1000`, Realtime, Auth, Storage, Edge Runtime y Analytics
activos; el pooler está desactivado.

### PostgreSQL local

La conexión directa a PostgreSQL es `127.0.0.1:54322` (usuario y contraseña
los genera la CLI; `supabase status` los muestra). El backend **no** se
conecta por Postgres: usa el cliente `@supabase/supabase-js` contra la API
de Supabase (`SUPABASE_URL`), es decir, capa PostgREST.

## 1.6 Migraciones

Están en `supabase/migrations/` y se aplican en orden cronológico:

| Fichero | Contenido |
|---|---|
| `20260101000000_base_comun.sql` | Base común (extensiones, funciones, trigger `actualizar_actualizado_en`) |
| `20260101000100_modelo_datos.sql` | Las 18 tablas del modelo, índices, FKs |
| `20260101000200_rls.sql` | Row Level Security y políticas por `empresa_id` |
| `20260101000300_correcciones_modelo.sql` | Correcciones posteriores al modelo inicial |

Para reconstruirlas desde cero (esto es lo que hay que hacer la primera vez):

```bash
npm run supabase -- db reset
```

`db reset` reinicia la base local, aplica las migraciones y ejecuta el seed.

Crear una migración nueva:

```bash
npm run supabase -- migration new <nombre>
```

Comparar la base local con las migraciones y volcar el diff a un fichero:

```bash
npm run supabase -- db diff -f <nombre>
```

Convenciones (de `supabase/migrations/README.md`): un cambio por fichero,
nunca se edita una migración ya aplicada.

## 1.7 Seeds

Hay **dos** mecanismos de seed distintos:

### a) Seed SQL de Supabase

```text
supabase/seed.sql
```

Declarado en `supabase/config.jsonc` → `db.seed.enabled: true` y
`db.seed.sql_paths: ["./seed.sql"]`, por lo que `db reset` lo ejecuta
automáticamente al final.

Contenido (ficticio, ~22 KB): 10 personas, 1 pantalla (`TV-SALA-01`) con sus
6 vistas, estado inicial y 2 dispositivos, parámetros de `configuracion` y 4
`reglas_puntos` provisionales, 9 servicios visibles del día (con 2 urgentes)
más uno cerrado y otro anulado, marcaciones de 3 semanas con 1 falta, notas de
capacitación, puntos del mes actual y anterior con su origen, meta comercial,
1 anuncio, 5 mensajes de marquesina y 4 actividades internas con bitácora (más
1 disponible para tomar).

### b) Seed de Node.js

```bash
npm run seed
```

Ejecuta `src/seed/run-seed.ts` (con `ts-node` y `tsconfig-paths`). Construye el
dataset con `src/seed/seed-builder.ts` a partir de los JSON de
`src/seed/data/` (`personas`, `pantallas`, `servicios`, `marcaciones`,
`notas`, `actividades`, `base`, `marquesina`).

- Si hay credenciales de Supabase configuradas: hace `upsert` (por `id`) en 18
  tablas en orden de dependencias.
- Si no las hay: **solo valida el dataset y lo deja en memoria**, e imprime un
  resumen por pantalla.

## 1.8 Arranque de `simon-back`

Con Supabase local ya levantado y el `.env` configurado, en una **segunda
terminal**:

```bash
npm run start:dev
```

La API queda en:

```text
http://localhost:3000/api
```

(Con el `PORT=3001` que tiene el `.env` actual de esta máquina sería
`http://localhost:3001/api`.)

### Funcionamiento sin Supabase

`src/database/simon-store.service.ts` define un almacén con dos modos:

- **Con Supabase configurado**: opera contra PostgreSQL.
- **Sin Supabase configurado** (local o CI sin credenciales): mantiene un
  dataset aislado **en memoria**, inicializado con los datos de prueba de T03.

Es decir, la API y las pruebas e2e funcionan sin dependencias externas.

### Otros comandos de arranque

```bash
npm start          # nest start
npm run start:dev  # nest start --watch
npm run start:debug
npm run start:prod # node dist/main
```

## 1.9 Comprobar que funciona

```bash
curl http://localhost:3000/api
curl http://localhost:3000/api/health
```

Respuesta de `/api`:

```json
{ "name": "simon-back", "description": "Backend del modulo SIMON." }
```

Respuesta de `/api/health`:

```json
{ "status": "ok", "uptime": 12, "timestamp": "2026-11-25T14:00:00.000Z" }
```

Comprobación de la base de datos:

```bash
npm run supabase -- status
```

Y la interfaz web de Supabase Studio:

```text
http://127.0.0.1:54323
```

## 1.10 Swagger

La documentación OpenAPI se monta **únicamente si `NODE_ENV` no es
`production`** (`src/common/swagger/setup-swagger.ts`):

```text
http://localhost:3000/api/docs        # interfaz
http://localhost:3000/api/docs-json   # documento OpenAPI
```

Con `NODE_ENV=production` ambas rutas responden `404` (cubierto por la prueba
e2e de `test/simon.e2e-spec.ts`).

El documento declara dos esquemas de seguridad:

- `admin-session` (Bearer / JWT), para la sesión de administrador.
- `device-code` (API key en la cabecera `x-device-code`), para control remoto o
  botonera.

## 1.11 Detener el entorno local

```text
Ctrl + C              # detener NestJS
npm run supabase -- stop   # detener Supabase
```

---

# 2. Pruebas

## Unitarias

```bash
npm test          # jest
npm run test:watch
npm run test:cov
npm run test:debug
```

Configuración en `package.json`: `rootDir: src`, `testRegex: .*\.spec\.ts$`,
entorno `node`, cobertura en `../coverage`.

Ficheros `*.spec.ts` existentes:

```text
src/app.controller.spec.ts
src/config/env.validation.spec.ts
src/database/supabase.service.spec.ts
src/health/health.controller.spec.ts
src/modules/actividades/actividades.service.spec.ts
src/modules/ordenes/ordenes.service.spec.ts
src/modules/puntos/puntos.service.spec.ts
src/modules/rptech/rptech.mapper.spec.ts
src/modules/rptech/rptech.sync.service.spec.ts
src/modules/vistas/vistas.service.spec.ts
src/seed/seed.spec.ts
```

## End-to-end

```bash
npm run test:e2e
```

Configuración en `test/jest-e2e.json` (`testRegex: .e2e-spec.ts$`). Ficheros:
`test/app.e2e-spec.ts` y `test/simon.e2e-spec.ts`. Este último arranca la
aplicación completa, fija el reloj a `2026-11-25T14:00:00.000Z`, reinicia el
dataset en memoria y comprueba el paquete de las 6 vistas, la autorización por
`x-device-code`, la bitácora obligatoria en actividades y la visibilidad de
Swagger.

## Lint, formato y build

```bash
npm run lint
npm run lint:fix
npm run format
npm run format:check
npm run build       # genera dist/
```

## CI

`.github/workflows/ci.yml` ejecuta en cada push/PR a `main`, con Node 22:
`npm ci` → `npm run lint` → `npm run format:check` → `npm test` →
`npm run test:e2e` → `npm run build`.

---

# 3. Estructura del proyecto

```text
simon-back/
├── src/
│   ├── main.ts                     Bootstrap: prefijo, pipes, filtro, interceptor, Swagger
│   ├── app.module.ts               Módulo raíz
│   ├── app.controller.ts           GET /api
│   ├── app.service.ts
│   ├── common/
│   │   ├── filters/all-exceptions.filter.ts     Filtro global de errores
│   │   ├── interceptors/logging.interceptor.ts  Log de peticiones
│   │   ├── swagger/setup-swagger.ts              Montaje de OpenAPI
│   │   └── utils/
│   │       ├── points-calculator.util.ts         Cálculo de puntos y resumen mensual
│   │       └── time-punctuality.util.ts          Horario, tolerancia y puntualidad
│   ├── config/
│   │   ├── app.config.ts           app.*   (nodeEnv, port, apiPrefix)
│   │   ├── simon.config.ts         simon.* (empresa, admin token, claves Supabase)
│   │   ├── rptech.config.ts        rptech.* (url, clave, intervalos, flags)
│   │   ├── configuration.ts        Índice de configuraciones
│   │   └── env.validation.ts       Validación de entorno al arrancar
│   ├── database/
│   │   ├── database.module.ts      Módulo global: SupabaseService + SimonStoreService
│   │   ├── supabase.service.ts     Cliente de Supabase (perezoso)
│   │   ├── simon-store.service.ts  Acceso a datos (PostgreSQL o memoria)
│   │   └── database.types.ts       Tipos de las 18 tablas y del dataset
│   ├── health/                     Sonda de salud
│   ├── modules/
│   │   ├── actividades/            T07
│   │   ├── ordenes/                T06
│   │   ├── puntos/                 T09
│   │   ├── rptech/                 T08 (parcial: solo RP-TECH)
│   │   └── vistas/                 T05
│   └── seed/
│       ├── run-seed.ts             npm run seed
│       ├── seed-builder.ts
│       ├── seed.spec.ts
│       └── data/*.json
├── supabase/
│   ├── config.jsonc                Configuración del stack local (CLI v3)
│   ├── migrations/                 4 migraciones
│   ├── seed.sql                    Datos de prueba
│   └── .temp/                      Estado local de la CLI (ignorado por git)
├── test/                           Pruebas e2e
├── docs/
│   ├── arquitectura.md
│   ├── contratos/                  rp-tech.md · sinot.md · notas-sheet.md
│   └── decisiones/                 ADR 0001–0005
├── .env.example
├── package.json
└── README.md
```

---

# 4. Arquitectura

## Capas

```text
Controller  →  Service  →  Repository  →  SimonStoreService  →  Supabase / memoria
```

- El controlador nunca accede a Supabase: delega en el servicio.
- El repositorio es el único que conoce las tablas y sus columnas.
- Los DTO se validan con `class-validator` mediante el `ValidationPipe` global
  (`whitelist: true`, `forbidNonWhitelisted: true`, `transform: true`).
- Ninguna credencial se lee con `process.env` fuera de `src/config/`; el resto
  del código usa `ConfigService`.

## Configuración global (`src/main.ts`)

- `app.enableCors()`
- `app.setGlobalPrefix(apiPrefix)` → prefijo `api`
- `ValidationPipe` global
- `AllExceptionsFilter` global: normaliza los errores a
  `{ statusCode, message, path, timestamp }` y no filtra stack traces
- `LoggingInterceptor` global: log de `METHOD url Nms`
- `setupSwagger(...)`: solo fuera de `production`
- `app.enableShutdownHooks()`

## Modelo de datos

18 tablas, todas con `id` (uuid), `empresa_id`, `creado_en` y `actualizado_en`,
RLS habilitado y enums implementados como `CHECK` constraints:

`personas`, `pantallas`, `pantallas_vistas`, `pantallas_estado`,
`dispositivos`, `ordenes`, `servicios_copia`, `marcaciones_copia`,
`notas_copia`, `reglas_puntos`, `puntos`, `metas`, `anuncios`, `marquesina`,
`actividades`, `actividad_registros`, `sincronizaciones`, `configuracion`.

## Parámetros configurables (no hardcodeados)

Se leen de la tabla `configuracion` (clave/valor, por empresa):

| Clave | Qué configura |
|---|---|
| `hora_entrada` | Hora de entrada del equipo (texto, p. ej. `09:05`) |
| `tolerancia` | Minutos de tolerancia de puntualidad |
| `segundos_por_defecto` | Segundos por vista por defecto |
| `minutos_pausa` | Minutos de pausa automática (10 por defecto) |

Las reglas de puntaje viven aparte, en `reglas_puntos` (componente, evento,
puntos, provisional, vigencia).

## Multiempresa y RLS

El alcance es por `empresa_id`. `anon` no tiene acceso; `authenticated` tiene
políticas por tabla filtradas por `empresa_id`; `service_role` ignora RLS y es
el rol que usa el backend para las sincronizaciones. Funciones:
`public.empresa_id_actual()` y `public.pertenece_a_empresa(uuid)`.

---

# 5. Autenticación

Implementada en `src/modules/ordenes/ordenes.service.ts`
(`validarAutorizacion`). Aplica a:

- `POST /api/pantallas/:codigo/ordenes`
- `PATCH /api/pantallas/:codigo/configuracion/pausa`

Dos mecanismos alternativos:

**a) Dispositivo (control remoto / botonera)**

Cabecera `x-device-code` (o el campo `codigo_dispositivo` del cuerpo). El
código se hashea con SHA-256 y se compara con `dispositivos.codigo_hash` en
constante de tiempo (`timingSafeEqual`). Solo dispositivos `activo` y
pertenecientes a esa pantalla. Se registra `ultimo_uso`. El origen de la orden
queda como `control remoto` o `botonera` (según `origen` del cuerpo).

**b) Sesión de administrador**

Cabecera `Authorization: Bearer <token>`. Se acepta si:

- el token coincide con `SIMON_ADMIN_TOKEN` (configurado), o
- Supabase está configurado y `auth.getUser(token)` devuelve un usuario.

El origen de la orden queda como `administrador`.

Si no hay ninguno de los dos, la respuesta es `401`.

> No hay guards globales de autenticación: la autorización se aplica
> endpoint a endpoint, y solo en el módulo de órdenes. El resto de endpoints
> (`vistas`, `actividades`, `puntos`) **no** exigen credencial en el código
> actual.

---

# 6. Endpoints implementados

Todos con prefijo `/api` (`API_PREFIX`).

## Información y salud

```http
GET /api
GET /api/health
```

## Pantallas y vistas (T05) — `src/modules/vistas`

```http
GET   /api/pantallas/:codigo/datos                            # paquete completo: 6 vistas + marquesina + estado + sync
PATCH /api/pantallas/:codigo/datos                            # meta, anuncio o mensajes manuales (admin)
GET   /api/pantallas/:codigo/estado                           # estado de reproducción y pausa
GET   /api/pantallas/:codigo/sincronizacion                   # estado de la última sincronización
GET   /api/pantallas/:codigo/vistas/servicios                 # vista 1/6
GET   /api/pantallas/:codigo/vistas/puntualidad               # vista 2/6
GET   /api/pantallas/:codigo/vistas/ranking                   # vista 3/6 (top 3)
GET   /api/pantallas/:codigo/vistas/meta                      # vista 4/6
GET   /api/pantallas/:codigo/vistas/anuncio                   # vista 5/6
GET   /api/pantallas/:codigo/anuncios                         # anuncios vigentes
GET   /api/pantallas/:codigo/vistas/actividades               # vista 6/6
GET   /api/pantallas/:codigo/actividades/bitacora             # bitácora resumida
GET   /api/pantallas/:codigo/actividades/:id/bitacora         # bitácora de una actividad
GET   /api/pantallas/:codigo/marquesina                       # marquesina (manual + automática)
```

`:codigo` es el código de la pantalla (ejemplo en el código: `TV-SALA-01`).

## Órdenes de pantalla (T06) — `src/modules/ordenes`

```http
POST  /api/pantallas/:codigo/ordenes                # anterior | siguiente | pausa | play | ir_a
GET   /api/pantallas/:codigo/ordenes                # historial de órdenes
PATCH /api/pantallas/:codigo/configuracion/pausa    # minutos de levantamiento automático de pausa
```

Cuerpo de `POST .../ordenes` (`CrearOrdenDto`):

| Campo | Tipo | Obligatorio | Notas |
|---|---|---|---|
| `accion` | `anterior` \| `siguiente` \| `pausa` \| `play` \| `ir_a` | sí | |
| `vista` | `number` (1..6) \| `TipoVista` | no | obligatorio para `ir_a` |
| `origen` | `control remoto` \| `botonera` \| `administrador` | no | |
| `codigo_dispositivo` | `string` | no | alternativa a la cabecera `x-device-code` |
| `usuario_id` | uuid | no | cuando la orden viene del administrador |

`Tipos de vista`: `servicios`, `puntualidad`, `ranking`, `meta`, `anuncio`,
`actividades`.

`PATCH .../configuracion/pausa` recibe `{ "minutos_pausa": number }` (1..120) y
lo persiste en `configuracion` bajo la clave `minutos_pausa`.

La pausa tiene vencimiento (`pantallas_estado.pausa_hasta`) y el backend
programa el levantamiento automático.

## Actividades internas (T07) — `src/modules/actividades`

```http
GET   /api/actividades
GET   /api/actividades/:id
GET   /api/actividades/:id/bitacora
POST  /api/actividades
PATCH /api/actividades/:id/asignar
PATCH /api/actividades/:id/estado
POST  /api/actividades/:id/bitacora
```

`GET /api/actividades` acepta el query opcional `incluirValidadas=true`.

Estados: `asignada`, `en_curso`, `pausada_por_servicio`, `bloqueada`,
`lista_para_revision`, `validada` (el DTO normaliza variantes con espacios y
tildes). Acciones de bitácora: `inicio`, `avance`, `pausa`, `retoma`,
`bloqueo`, `entrega`, `validacion`.

**Cambiar de estado exige el registro en bitácora**: `PATCH /:id/estado` pide
`estado` y un objeto `registro` (con `autor_id`, `que_hizo`, `pendiente`,
`siguiente_paso` y `motivo` opcional). Si falta, responde `400`.

## Puntos (T09) — `src/modules/puntos`

```http
GET   /api/puntos/reglas
POST  /api/puntos/reglas
PATCH /api/puntos/reglas/:id
POST  /api/puntos/recalcular
GET   /api/puntos/resumen            # ?mes=YYYY-MM
GET   /api/puntos/persona/:personaId  # ?mes=YYYY-MM
```

Componentes de regla: `puntualidad`, `asistencia`, `capacitacion`,
`servicios`. `POST /api/puntos/recalcular` acepta `{ "mes": "YYYY-MM" }`
(opcional) y vuelve a calcular los puntos guardando su origen de trazabilidad.
El resumen mensual desglosa Actitud, Aptitud, Mas pesa y Crecio.

---

# 7. Módulos principales

| Módulo | Tarea | Responsabilidad |
|---|---|---|
| `vistas` | T05 | API calculada de las 6 vistas de la TV, estado de sincronización y marquesina dinámica. |
| `ordenes` | T06 | Órdenes de pantalla (`anterior`, `siguiente`, `pausa`, `play`, `ir_a`), pausa automática configurable, autorización por dispositivo o administrador. |
| `actividades` | T07 | Actividades internas, máquina de estados y bitácora obligatoria en cada cambio. |
| `puntos` | T09 | Reglas configurables de puntos, recálculo mensual y trazabilidad del origen. |
| `rptech` | T08 (parcial) | Conector de solo lectura con RP-TECH → `servicios_copia`. |
| `health` | — | Sonda de salud (`status`, `uptime`, `timestamp`). |

## Utilidades compartidas

- `src/common/utils/points-calculator.util.ts`: selección de regla vigente,
  desglose por componente (Actitud / Aptitud / Mas pesa / Crecio), UUID
  determinista y resumen mensual.
- `src/common/utils/time-punctuality.util.ts`: parseo de hora, umbral de
  puntualidad y evaluación de asistencia.

---

# 8. Conectores e integraciones

## RP-TECH — implementado (T08, parcial)

`src/modules/rptech/`:

| Fichero | Contenido |
|---|---|
| `rptech.client.ts` | Cliente HTTP de solo lectura (`fetch`) contra la URL configurada, cabecera `x-simon-clave`, timeout y paginación por cursor (`cambios_desde`, `despues_de`). |
| `rptech.mapper.ts` | Mapeo de estados y validación de cada fila (`numero_orden`, fecha, estado conocido, motivo de espera). |
| `rptech.sync.service.ts` | Ciclo de sincronización programado. |
| `rptech.types.ts` | Tipos del contrato. |

Comportamiento del ciclo (`RpTechSyncService`):

- Solo se activa si hay `RP_TECH_URL` y `RP_TECH_CLAVE`; si no, el conector
  queda **apagado** y se registra en el log.
- Se ejecuta al arrancar y luego cada `RP_TECH_INTERVALO_SEGUNDOS` (30 s por
  defecto). Los ciclos no se solapan.
- Registra cada ciclo en `sincronizaciones`
  (`en_proceso` → `exitosa` | `fallida`, con `inicio`, `fin`, `filas`, `error`).
- Guarda el cursor incremental en `configuracion`, clave `rptech.cursor`, y lo
  actualiza después de cada página (hasta 20 páginas por ciclo).
- Mapea a `servicios_copia` con `upsert` por clave natural
  (`empresa_id` + `numero_orden`); nunca borra filas.
- Cada técnico se vincula por `personas.rptech_id`. Si llega un técnico sin
  persona en SIMON, se crea con rol `tecnico` (se desactiva con
  `RP_TECH_CREAR_PERSONAS=false`).
- Si RP-TECH falla, **la copia anterior se conserva intacta**.
- Sin Supabase configurado, se vacía `servicios_copia` en memoria para no
  mezclar datos de prueba con datos reales.

> Este conector es **externo al flujo local principal**: sin `RP_TECH_URL` y
> `RP_TECH_CLAVE` no se ejecuta nada. El contrato de acceso está marcado como
> *pendiente de acuerdo* en `docs/contratos/rp-tech.md`.

## SINOT y Google Sheet (notas) — no implementados

No hay código de conector. Lo que sí existe:

- Contratos documentados en `docs/contratos/sinot.md` y
  `docs/contratos/notas-sheet.md` (modelo de la copia local definido; mecanismo
  de acceso y literales **pendientes de acuerdo**).
- Columnas de vínculo en `personas`: `sinot_id` y `nombre_en_notas`.
- Tablas destino `marcaciones_copia` y `notas_copia` en el modelo.
- El enum `FuenteSincronizacionDb` incluye `'sinot'` y `'notas-sheet'`, y el
  seed registra sincronizaciones simuladas con esas dos fuentes.
- `SINOT_BASE_URL` aparece **comentada** en `.env.example`, sin uso en el
  código.

Los datos de `marcaciones_copia` y `notas_copia` que usa la API provienen del
seed, no de un conector.

---

# 9. Funcionalidades T05–T10 realmente implementadas

| Tarea | Estado en el código | Evidencia |
|---|---|---|
| **T05** Vistas calculadas | **Implementado** | `src/modules/vistas/` (servicios, puntualidad, ranking, meta, anuncio, actividades), marquesina y estado de sincronización |
| **T06** Órdenes de pantalla | **Implementado** | `src/modules/ordenes/` (5 acciones, pausa con vencimiento, pausa configurable, autorización por dispositivo/administrador) |
| **T07** Actividades internas | **Implementado** | `src/modules/actividades/` (máquina de 6 estados, bitácora obligatoria, asignación, disponibilidad para tomar) |
| **T08** Conectores | **Parcial** | Solo RP-TECH (`src/modules/rptech/`). SINOT y Google Sheet sin conector |
| **T09** Puntos | **Implementado** | `src/modules/puntos/` + `src/common/utils/points-calculator.util.ts` (reglas configurables, recálculo, resumen mensual, trazabilidad) |
| **T10** Despliegue | **No implementado en el repositorio** | No hay `Dockerfile` ni `docker-compose.yml`. El despliegue automatizado no está versionado; solo existe el script de build (`npm run build` → `dist/`, `npm run start:prod`) |

Además, ya está implementado el modelo de datos, RLS y la sonda de salud
(etapas anteriores a T05).

---

# 10. Comandos disponibles

Todos los scripts están en `package.json`:

| Comando | Qué hace |
|---|---|
| `npm run build` | Compila a `dist/` (`nest build`) |
| `npm run format` | Prettier `--write` sobre `src/` y `test/` |
| `npm run format:check` | Prettier `--check` |
| `npm start` | `nest start` |
| `npm run start:dev` | `nest start --watch` |
| `npm run start:debug` | `nest start --debug --watch` |
| `npm run start:prod` | `node dist/main` |
| `npm run lint` | ESLint sobre `{src,test}/**/*.ts` |
| `npm run lint:fix` | ESLint con `--fix` |
| `npm test` | Jest (unitarias) |
| `npm run test:watch` | Jest en modo watch |
| `npm run test:cov` | Jest con cobertura |
| `npm run test:debug` | Jest con `--inspect-brk` |
| `npm run test:e2e` | Jest con `test/jest-e2e.json` |
| `npm run seed` | `src/seed/run-seed.ts` (datos de prueba) |
| `npm run supabase -- <cmd>` | Supabase CLI v3 (dependencia de desarrollo) |

Comandos de la CLI de Supabase usados en este proyecto:

```bash
npm run supabase -- start
npm run supabase -- stop
npm run supabase -- status
npm run supabase -- db reset
npm run supabase -- migration new <nombre>
npm run supabase -- db diff -f <nombre>
```

---

# 11. Checklist local

- [ ] Node.js 22 o superior.
- [ ] `npm ci` ejecutado.
- [ ] `.env` creado desde `.env.example` (opcionalmente `.env.local`).
- [ ] Docker iniciado (`docker ps` responde).
- [ ] `npm run supabase -- start` y `npm run supabase -- status`.
- [ ] `SUPABASE_URL` y `SUPABASE_ANON_KEY` (o `SUPABASE_SERVICE_ROLE_KEY`) en `.env`.
- [ ] `npm run supabase -- db reset` (migraciones + seed).
- [ ] `npm run start:dev` en la segunda terminal.
- [ ] `GET /api` responde.
- [ ] `GET /api/health` responde.
- [ ] `GET /api/pantallas/TV-SALA-01/datos` responde con las 6 vistas.
- [ ] Swagger visible en `/api/docs`.

---

# 12. Puntos que no se pueden determinar leyendo el proyecto

- **Credenciales concretas del stack local**: `anon key` y `service role key`
  las genera la Supabase CLI en cada máquina (`npm run supabase -- status`).
  No están en el repositorio.
- **Valores de `SUPABASE_URL` / claves de RP-TECH en uso**: `.env` de esta
  máquina las tiene vacías o comentadas; no hay ninguna credencial real
  versionada.
- **Usuario y contraseña de PostgreSQL local**: los asigna la CLI, no el
  repositorio.
- **Estado real de Docker en el entorno**: `docs/decisiones/0002-…md` registra
  que en la Etapa 1 la CLI de Docker estaba instalada pero el daemon no estaba
  activo; el estado actual no se puede leer desde los archivos.
- **Implementación de T10 (despliegue)**: no hay artefactos de despliegue
  versionados (ni `Dockerfile`, ni `docker-compose.yml`, ni unidad `systemd`),
  por lo que el procedimiento real de despliegue no se puede deducir del
  repositorio.
- **Mecanismo de acceso a SINOT y al Google Sheet**: los contratos los marcan
  explícitamente como *pendientes de acuerdo*.
- **Permisos diferenciados por rol** (`tecnico`, `coordinacion`,
  `administrativo`, `gerencia`): no hay permisos por rol definidos; el único
  permiso definido es el alcance por `empresa_id`.
- **Mecanismo por el que `empresa_id` llega al JWT**: está pendiente; el punto
  único a cambiar es `public.empresa_id_actual()`.
