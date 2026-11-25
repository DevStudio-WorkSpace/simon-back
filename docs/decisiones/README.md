# Decisiones arquitectonicas (ADR)

Registro de decisiones arquitectonicas del backend `simon-back`.

## Formato

Cada decision se documenta en un archivo numerado de forma correlativa:

```
docs/decisiones/0001-nombre-de-la-decision.md
```

## Plantilla

```markdown
# NNN. Titulo de la decision

- Estado: propuesta | aceptada | reemplazada
- Fecha: AAAA-MM-DD

## Contexto

Situacion, restricciones y fuerzas en juego.

## Decision

Que se decide.

## Alternativas consideradas

Que otras opciones se evaluaron y por que se descartaron.

## Consecuencias

- Positivas
- Negativas
- Mitigaciones

## Seguimiento

Tareas o etapas donde esta decision aplica.
```

## Decisiones registradas

| #   | Decision                                              | Estado    |
| --- | ----------------------------------------------------- | --------- |
| 001 | [NestJS 11 + TypeScript estricto + ESLint + Jest](0001-stack-tecnologica-backend.md) | aceptada |
| 002 | [Supabase CLI como dependencia de desarrollo](0002-supabase-cli-como-dependencia.md) | aceptada |
| 003 | [Modelo multiempresa y RLS por `empresa_id`](0003-modelo-multiempresa-y-rls.md) | aceptada |
| 004 | [Enums como CHECK constraints en vez de tipos ENUM](0004-enums-como-check-constraints.md) | aceptada |
| 005 | [Correcciones al modelo inicial](0005-correcciones-al-modelo-inicial.md) | aceptada |
| 003 | [Modelo multiempresa y RLS por `empresa_id`](0003-modelo-multiempresa-y-rls.md) | aceptada |
| 004 | [Enums como CHECK constraints](0004-enums-como-check-constraints.md) | aceptada |
| 005 | [Correcciones al modelo inicial](0005-correcciones-al-modelo-inicial.md) | aceptada |

## Nota

Solo se registran decisiones **tomadas**. Las decisiones aun no tomadas no se
documentan por anticipado; cuando se adopten, se agrega su ADR con el
contexto que las motivo.
