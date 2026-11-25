# Documentacion tecnica de SIMON

Este directorio contiene la documentacion tecnica del backend `simon-back`.

## Estructura

| Ruta                  | Contenido                                                        |
| --------------------- | ---------------------------------------------------------------- |
| `arquitectura.md`     | Arquitectura del backend: capas, modulos, flujo de datos.          |
| `contratos/`          | Contratos de integracion con servicios externos.                   |
| `decisiones/`         | Decisiones arquitectónicas (ADR) con su contexto y consecuencias.  |

## Contratos

Los contratos de integracion con las tres fuentes externas estan definidos:

| Servicio     | Archivo                       | Estado              |
| ------------ | ----------------------------- | ------------------- |
| RP-TECH      | `contratos/rp-tech.md`        | Modelo definido; acceso y literales pendientes de acuerdo |
| SINOT        | `contratos/sinot.md`          | Modelo definido; formato de las marcaciones pendiente de acuerdo |
| Notas (Sheet)| `contratos/notas-sheet.md`    | Modelo definido; encabezados del Sheet pendientes de confirmar |

> Cada contrato separa lo que **ya esta decidido** (que necesita SIMON de la
> fuente y con que forma se guarda en la copia local) de lo que **se acuerda
> con la contraparte** (mecanismo de acceso, credencial, literales exactos,
> frecuencia). No se documentan contratos de forma anticipada: cada uno se
> redacta en la etapa en que la integracion se implementa, tomando como
> fuente el acuerdo alcanzado con la contraparte.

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
