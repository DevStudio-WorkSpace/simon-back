# simon-back

Backend del modulo **SIMON**.

---

## Que es SIMON

SIMON es el modulo de **cocina y operacion de pantallas** del restaurante. Su
alcance general incluye:

- La visualizacion del estado de las ordenes en pantallas de cocina.
- La integracion en modo **solo lectura** con los sistemas de origen del
  restaurante (RP-TECH, SINOT) para obtener servicios, estados y
  marcaciones, sin escribir en ellos.
- El registro de puntos, metas, actividades, anuncios y marquesina.
- La comunicacion en **tiempo real** entre el backend, las pantallas (TV) y
  la vista de administrador.

> **Estado actual:** el proyecto se encuentra en la **Etapa 1 (base del
> proyecto)**. La infraestructura esta construida y verificada, pero **todavia
> no hay logica de negocio**: no existe modelo de datos, ni endpoints de
> dominio, ni integraciones externas. Lo que hay ahora es la base sobre la
> que se construira el resto.

## Que es `simon-back`

Es el **backend HTTP** de SIMON. Se expone como API REST y es el unico
componente del modulo que habla con la base de datos (Supabase). El frontend
del modulo se incorporara mas adelante como un proyecto independiente y
**no forma parte de este repositorio**.

Tecnologias base:

| Pieza         | Tecnologia                                    |
| ------------- | --------------------------------------------- |
| Framework     | NestJS 11 (CommonJS)                          |
| Lenguaje     | TypeScript 5 en modo `strict`                 |
| Lint          | ESLint 9 (flat config, *type-aware*)          |
| Formato       | Prettier 3                                    |
| Pruebas       | Jest 30 + ts-jest (unitarias y e2e)           |
| Base de datos | Supabase (cliente preparado, modelo pendiente) |
| Paquetes      | npm                                           |

La justificacion completa de estas decisiones esta en
[`docs/decisiones/0001-stack-tecnologica-backend.md`](docs/decisiones/0001-stack-tecnologica-backend.md).

---

## Requisitos

- **Node.js >= 22** (LTS). Probado con Node 24.
- **npm** >= 10 (viene incluido con Node).
- **Git** (para el flujo de trabajo).
- Opcional: **Docker** y **Supabase CLI**, unicamente para las etapas de
  migraciones locales y despliegue.

Verificar versiones:

```bash
node --version
npm --version
git --version
```

## Instalacion

```bash
cd simon-back
npm install
```

## Configuracion y variables de entorno

El backend lee la configuracion desde un archivo `.env` en la raiz del
proyecto. `.env` **nunca** se versiona (esta en `.gitignore`).

1. Copiar el archivo de ejemplo:

   ```bash
   cp .env.example .env
   ```

2. Completar los valores necesarios.

Variables disponibles en esta etapa:

| Variable     | Requerida | Por defecto   | Descripcion                           |
| ------------ | --------- | ------------- | ------------------------------------- |
| `PORT`       | No        | `3000`        | Puerto HTTP del backend.              |
| `NODE_ENV`   | No        | `development` | `development`, `test` o `production`. |
| `API_PREFIX` | No        | `api`         | Prefijo global de las rutas HTTP.     |

Variables de Supabase (`SUPABASE_URL`, `SUPABASE_ANON_KEY`) y de las
integraciones externas (RP-TECH, SINOT, notas-sheet) estan **comentadas en
`.env.example` a proposito**: no se rellenan hasta que sus contratos esten
establecidos. El backend **arranca y responde sin ellas**, porque el cliente
de Supabase se crea de forma perezosa.

> Nunca se escriben credenciales reales en `.env.example` ni en la
> documentacion.

### Configuracion validada

`src/config/env.validation.ts` valida el entorno en el arranque. Si `PORT` es
invalido, la aplicacion no arranca y registra el motivo.

## Ejecucion en desarrollo

```bash
npm run start:dev
```

La API queda disponible en `http://localhost:3000/api`.

Endpoints disponibles en esta etapa:

| Metodo | Ruta            | Descripcion                       |
| ------ | --------------- | --------------------------------- |
| `GET`  | `/api`          | Informacion basica del servicio.  |
| `GET`  | `/api/health`   | Sonda de salud (estado y uptime). |

Otros comandos utiles:

```bash
npm run start        # ejecuta sin recarga automatica
npm run start:debug  # ejecuta con depurador de Node
```

## Pruebas

```bash
npm test          # pruebas unitarias
npm run test:watch    # modo watch
npm run test:cov      # con reporte de cobertura
npm run test:e2e      # pruebas end-to-end
```

Las pruebas unitarias viven junto al codigo como `*.spec.ts`. Las
end-to-end viven en `test/`.

## Lint y formato

```bash
npm run lint          # verifica (no modifica archivos)
npm run lint:fix      # corrige automaticamente
npm run format        # aplica Prettier
npm run format:check  # verifica el formato (usado en CI)
```

El lint se ejecuta en modo *type-aware* sobre `src/` y `test/`.

## Build

```bash
npm run build
```

Genera el bundle de produccion en `dist/`.

## Ejecucion en produccion

```bash
npm run build
npm run start:prod
```

`start:prod` ejecuta `node dist/main`. Las variables de entorno se inyectan
desde el sistema (contenedor, PM2, systemd o el proveedor de despliegue),
nunca desde un archivo versionado.

---

## Estructura del proyecto

```
simon-back/
├── .github/
│   └── workflows/
│       └── ci.yml             CI: install, lint, formato, tests, build
├── docs/
│   ├── arquitectura.md        Arquitectura del backend (documento vivo)
│   ├── contratos/             Contratos con servicios externos
│   │   └── README.md
│   └── decisiones/             ADR (Architecture Decision Records)
│       ├── README.md
│       └── 0001-stack-tecnologica-backend.md
├── supabase/
│   ├── config.jsonc           Configuracion de la Supabase CLI
│   ├── migrations/            Migraciones (se crearan en la etapa de modelo)
│   └── seed.sql               Datos iniciales (vacio en esta etapa)
├── src/
│   ├── main.ts                Bootstrap
│   ├── app.module.ts          Modulo raiz
│   ├── app.controller.ts      Endpoint raiz
│   ├── app.service.ts
│   ├── config/                Configuracion tipada y validacion de entorno
│   ├── common/
│   │   ├── filters/           Filtro global de errores
│   │   └── interceptors/      Log de peticiones
│   ├── database/              Cliente de Supabase
│   ├── health/                Sonda de salud
│   └── modules/               Modulos de dominio (convencion documentada)
├── test/                      Pruebas end-to-end
├── .env.example
├── eslint.config.mjs
├── nest-cli.json
├── package.json
├── tsconfig.json
└── README.md
```

### Como crecer

Cada entidad de negocio se implementara como un modulo NestJS en
`src/modules/<entidad>/`, con su `*.controller.ts`, `*.service.ts` y su
repositorio de datos. El flujo de datos es:

```
Controller -> Service -> Repositorio (database/) -> Supabase
```

Los controladores **no** acceden a Supabase directamente.

---

## Git y flujo de trabajo

El repositorio Git de este proyecto es **`simon-back`**, no la carpeta
contenedora.

### Ramas

- `main`: rama principal. Siempre estable y desplegable. **No se hace push
  directo**; todo cambio entra mediante Pull Request.
- `feature/<descripcion-corta>`: ramas de trabajo.

Ejemplos: `feature/modelo-datos`, `feature/conector-rp-tech`,
`fix/timeout-sincronizacion`.

### Flujo de trabajo

```bash
# 1. Partir de main actualizado
git checkout main
git pull

# 2. Crear la rama de trabajo
git checkout -b feature/mi-cambio

# 3. Trabajar y confirmar cambios
git add .
git commit -m "feat: descripcion breve del cambio"

# 4. Publicar la rama
git push -u origin feature/mi-cambio

# 5. Abrir un Pull Request hacia main y solicitar revision
```

### Pull Requests

1. La rama se publica y se abre el PR hacia `main`.
2. CI se ejecuta automaticamente (ver `.github/workflows/ci.yml`).
3. El PR **requiere** que CI pase y la aprobacion del lider tecnico.
4. Se usa *Squash and merge* con un mensaje en formato Conventional Commits
   (`feat:`, `fix:`, `docs:`, `chore:`, `refactor:`, `test:`).
5. La rama se elimina al integrar.

### Proteccion de `main`

La proteccion de `main` se configura **en GitHub**, una vez que exista el
repositorio remoto. La configuracion recomendada es:

- Require a pull request before merging.
- Require approvals: 1 (lider tecnico).
- Require status checks to pass: `build`.
- Require branches to be up to date before merging.
- Do not allow bypassing the above settings (sin permisos de administracion).

Esta configuracion **no se puede aplicar todavia** porque el repositorio
remoto aun no existe y no hay credenciales disponibles. Se activa manualmente
cuando se cree el repositorio en GitHub.

---

## CI (GitHub Actions)

Workflow en `.github/workflows/ci.yml`. Se ejecuta en cada `push` a `main` y
en cada Pull Request hacia `main`.

Pasos:

1. `npm ci` (instalacion reproducible desde `package-lock.json`).
2. `npm run lint`.
3. `npm run format:check`.
4. `npm test`.
5. `npm run test:e2e`.
6. `npm run build`.

El workflow **no usa secretos ni servicios externos**: corre tal cual esta
en un repositorio recien creado.

---

## Supabase

La carpeta `supabase/` esta preparada para la **Supabase CLI** (v3.4.0),
pero **el modelo de datos todavia no existe**. No hay tablas, columnas,
relaciones ni politicas RLS definidas.

Estado actual:

| Elemento                    | Estado                      |
| --------------------------- | --------------------------- |
| `supabase/config.jsonc`     | Generado por la CLI         |
| `supabase/migrations/`      | Vacio (solo guia de estilo) |
| `supabase/seed.sql`         | Vacio                       |
| Cliente en `src/database/`  | Preparado (acceso perezoso) |
| Tablas / RLS / `empresa_id` | Pendiente (Etapa 2)         |

El cliente de Supabase es **perezoso**: la aplicacion arranca y responde sin
credenciales, y solo falla si se intenta usar el cliente sin haberlas
configurado.

### Comandos

```bash
npm run supabase -- --version      # version de la CLI
npm run supabase -- start          # levanta el stack local (requiere Docker)
npm run supabase -- stop
npm run supabase -- migration new <nombre>
npm run supabase -- db diff -f <nombre>
npm run supabase -- db reset
```

> **Requisito:** el stack local (`supabase start`) necesita el daemon de
> Docker en ejecucion. Docker esta instalado en este entorno, pero el daemon
> no estaba activo al momento de verificar, por lo que el stack local **no se
> pudo levantar**. No es bloqueante para esta etapa: no hay migraciones que
> aplicar todavia.

### Nota sobre el formato de configuracion

La Supabase CLI v3 usa `supabase/config.jsonc` (JSON con comentarios). Las
versiones 1 y 2 usaban `config.toml`. El archivo del repositorio fue
**generado por la propia CLI** con `supabase init`, de modo que es
consistente con la version instalada.

---

## Documentacion

| Documento                                    | Contenido                                    |
| -------------------------------------------- | -------------------------------------------- |
| [`docs/arquitectura.md`](docs/arquitectura.md) | Arquitectura del backend (documento vivo)   |
| [`docs/decisiones/`](docs/decisiones/)         | ADR: decisiones arquitectonicas              |
| [`docs/contratos/`](docs/contratos/)           | Contratos con RP-TECH, SINOT y notas-sheet   |

## Licencia

Privado. Todos los derechos reservados.
