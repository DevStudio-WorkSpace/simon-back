# 002. Supabase CLI como dependencia de desarrollo

- Estado: aceptada
- Fecha: 2026-11-24

## Contexto

El proyecto usara Supabase como base de datos. Las migraciones deben poder
aplicarse de forma reproducible por cualquiera de los dos developers, tanto
en local como contra el proyecto remoto.

La Supabase CLI se puede instalar de varias formas: instalador nativo,
`brew`, `npx` o como dependencia de desarrollo de npm.

## Decision

La Supabase CLI se instala **como dependencia de desarrollo** del propio
proyecto (`supabase@^3.4.0`), y se invoca a traves del script:

```bash
npm run supabase -- <comando>
```

Consecuencias practicas:

- La version de la CLI queda fijada en `package-lock.json`: todos los
  developers usan exactamente la misma version.
- No requiere instalacion global ni permisos de administrador.
- El binario queda disponible en CI sin pasos extra.

Se usa el formato de configuracion **`supabase/config.jsonc`**, que es el
que genera `supabase init` en la v3 de la CLI (las versiones 1 y 2 usaban
`config.toml`).

## Alternativas consideradas

- **Instalador nativo / `brew`**: cada developer debe instalarlo y mantenerlo
  actualizado por su cuenta; el proyecto no controla la version.
- **`npx supabase`**: descarga la version mas reciente en cada invocacion, lo
  que introduce variabilidad entre ejecuciones y ejecuciones mas lentas.
- **`config.toml`**: se descarto porque la CLI v3 ya no lo genera de forma
  nativa; mantenerlo a mano seria propenso a quedar desactualizado.

## Consecuencias

- Positivas: version reproducible, sin instalacion global, sin divergencias
  entre entornos.
- Negativas: `node_modules` es mas pesado; el primer `npm ci` tarda un poco
  mas. `supabase start` requiere ademas el daemon de Docker disponible.
- Mitigaciones: el uso de Docker para el stack local esta documentado en el
  README, con su requisito explicito.

## Seguimiento

Aplica a la etapa de modelo de datos (Etapa 2), donde se crearan las
migraciones en `supabase/migrations/`.

## Nota operativa

El stack local (`supabase start`) requiere el daemon de Docker en ejecucion.
En el entorno de desarrollo verificado, Docker CLI esta instalado pero el
daemon no estaba activo; por lo que el stack local no se pudo levantar en la
Etapa 1. No es bloqueante: en esta etapa no hay migraciones que aplicar ni
datos que sembrar.
