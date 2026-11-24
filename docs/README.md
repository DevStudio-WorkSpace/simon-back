# Documentacion tecnica de SIMON

Este directorio contiene la documentacion tecnica del backend `simon-back`.

## Estructura

| Ruta                  | Contenido                                                        |
| --------------------- | ---------------------------------------------------------------- |
| `arquitectura.md`     | Arquitectura del backend: capas, modulos, flujo de datos.          |
| `contratos/`          | Contratos de integracion con servicios externos.                   |
| `decisiones/`         | Decisiones arquitectónicas (ADR) con su contexto y consecuencias.  |

## Contratos

Los contratos de integracion se documentaran aqui cuando esten definidos:

| Servicio     | Archivo                       | Estado              |
| ------------ | ----------------------------- | ------------------- |
| RP-TECH      | `contratos/rp-tech.md`        | Pendiente de definir |
| SINOT        | `contratos/sinot.md`          | Pendiente de definir |
| Notas (Sheet)| `contratos/notas-sheet.md`    | Pendiente de definir |

> No se documentan contratos de forma anticipada: cada uno se redacta en la
> etapa en la que la integracion se implementa, tomando como fuente el
> acuerdo alcanzado con la contraparte.

## Decisiones

Las decisiones arquitectónicas se registran como ADR (Architecture Decision
Records), numeradas de forma correlativa:

```
docs/decisiones/0001-titulo-corto.md
```

Cada ADR sigue esta estructura:

- **Contexto**: situacion y restricciones que motivan la decision.
- **Decision**: que se decide y que alternativas se descartaron.
- **Consecuencias**: efectos positivos, negativos y mitigaciones.
- **Estado**: `propuesta`, `aceptada` o `reemplazada`.
