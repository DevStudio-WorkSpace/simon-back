# 001. Stack tecnologica del backend

- Estado: aceptada
- Fecha: 2026-11-24

## Contexto

El backend `simon-back` parte desde cero y debe:

- Ser mantenible por dos developers (lider tecnico y un segundo developer)
  sin friccion entre sus entornos.
- Contar con validacion de tipos estricta, porque buena parte del dominio
  (estados de ordenes, puntos, reglas de calculo) es susceptible de errores
  silenciosos.
- Disponer de lint y formateo automaticos consistentes, ya que el codigo se
  comparte entre varias personas.
- Poder ejecutar pruebas unitarias y end-to-end de forma local y en CI sin
  dependencias externas.
- Mantener el camino abierto hacia Supabase, Realtime y despliegue en
  contenedores en etapas posteriores.

## Decision

El backend se construye con:

- **NestJS 11** (CommonJS) como framework HTTP.
- **TypeScript 5** en modo `strict` con comprobaciones adicionales
  (`noImplicitOverride`, `noImplicitReturns`, `noUnusedLocals`,
  `noUnusedParameters`, `noFallthroughCasesInSwitch`).
- **ESLint 9** con `typescript-eslint` en modo *type-aware*, mediante
  configuracion plana (`eslint.config.mjs`).
- **Prettier 3** como formateador, integrado en ESLint mediante
  `eslint-plugin-prettier`.
- **Jest 30** con `ts-jest` para pruebas unitarias y e2e.
- **npm** como gestor de paquetes.
- **Supabase JS** como cliente de base de datos y **Supabase CLI** para las
  migraciones.

## Alternativas consideradas

- **NestJS 12 (ESM)**: es la version estable actual, pero es ESM-only y su
  scaffold oficial esta orientado a `oxlint` + `vitest`. El requerimiento
  explicito del proyecto es **ESLint + Jest**, y la cadena
  `ts-jest` + `ESLint` no esta soportada de forma estable en ESM con el
  soporte de NestJS. Se descarto para no forcedar la combinacion pedida.
- **pnpm / yarn**: no se justificaba un gestor adicional con un solo
  workspace. `npm` viene con Node y es suficiente para este alcance.
- **Vitest**: es el runner por defecto de NestJS 12, pero el proyecto
  requiere Jest de forma explicita.
- **ESLint 8 con `.eslintrc`**: esta en desuso frente al sistema de
  configuracion plana que ya usa el scaffold.

## Consecuencias

- Positivas: stack coherente y bien soportada por la documentacion oficial de
  NestJS; pipeline local y en CI identico; tipado estricto como red de
  seguridad para el dominio de puntos y estados.
- Negativas: el proyecto queda en NestJS 11 mientras la version 12 esta
  disponible; la actualizacion futura exigiria migrar el runner de pruebas.
  El modulo CommonJS limita el uso de algunas bibliotecas ESM-only modernas.
- Mitigaciones: la migracion a NestJS 12 esta contemplada como tarea
  posterior, una vez definido el modelo de datos y con migraciones que
  permitan validar el cambio.

## Seguimiento

Aplica a todo el codigo de `simon-back`. Cualquier deviation debe quedar
documentada en un ADR nuevo que referencie este.
