# Contratos de integracion

Esta carpeta documenta los contratos de integracion con servicios externos.

SIMON **solo lee** RP-TECH, SINOT y el Sheet de notas. Nunca escribe en
ellos. Cada fuente tiene una **copia local** en la base de datos de SIMON.

## Estado

| Servicio     | Archivo                    | Modelo de la copia | Acceso y formato literales |
| ------------ | -------------------------- | ------------------ | -------------------------- |
| RP-TECH      | [`rp-tech.md`](rp-tech.md) | **Definido**        | Pendiente de acuerdo      |
| SINOT        | [`sinot.md`](sinot.md)     | **Definido**        | **PENDIENTE de acuerdo**   |
| Notas (Sheet)| [`notas-sheet.md`](notas-sheet.md) | **Definido** | Pendiente de confirmar    |

Que un contrato tenga el modelo definido **no** significa que el acceso este
acordado. Los tres contratos separan deliberadamente dos cosas:

1. **Que necesita SIMON** de la fuente (campos, tipos, estados, ejemplo).
   Esto ya esta decidido y es lo que implementa la copia local.
2. **Como se obtiene** de la fuente (mecanismo, credencial, literales
   exactos, frecuencia). Esto se acuerda con la contraparte.

## Copias locales

| Fuente      | Tabla en SIMON          | Vinculo de persona          |
| ----------- | ----------------------- | --------------------------- |
| RP-TECH     | `servicios_copia`       | `personas.rptech_id`        |
| SINOT       | `marcaciones_copia`     | `personas.sinot_id`         |
| Google Sheet| `notas_copia`          | `personas.nombre_en_notas`  |

Las tres copias comparten tres reglas:

- Cada fila guarda `sincronizado_en`: el instante de su propia actualizacion.
- La resincronizacion es **idempotente**: la clave natural de cada tabla
  evita duplicar filas.
- Si la fuente falla, **la copia anterior se conserva intacta**.

## Registro de sincronizaciones

Toda sincronizacion queda registrada en la tabla `sincronizaciones`, con
`fuente`, `inicio`, `fin`, `resultado`, `filas` y `error`. La ultima copia
valida de cada fuente es la del ultimo registro con `resultado = 'exitosa'`.

## Reglas de redactado

Cada documento de contrato incluye, cuando la informacion esta definida:

1. **Proposito**: que datos se obtienen y para que se usan.
2. **Alcance del acceso**: modo solo lectura y mecanismos y credenciales.
3. **Datos requeridos**: campos de la copia local, con tipo y estado.
4. **Mapeo de estados** (o identificadores, en el caso del Sheet).
5. **Ejemplo** completo.
6. **Frecuencia de consulta**.
7. **Errores y ultima copia valida**.
8. **Pendientes de acuerdo**, con quien decide cada punto.

> No se incluyen URLs, credenciales ni claves de API reales en esta
> documentacion. Se usan marcadores de posicion.

## Lo que no se hace en estos documentos

No se inventan reglas de negocio. Cuando el manual declara una decision
pendiente (la prioridad de RP-TECH, el formato de las marcaciones de
SINOT, las reglas finales de puntos, el desempate del ranking, el horario
y la tolerancia, quien crea y valida actividades, o la participacion del
gerente en el ranking), el contrato la registra como **pendiente** y
senala quien decide. No se resuelve por cuenta propia.
