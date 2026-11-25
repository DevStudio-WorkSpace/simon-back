# Contrato de integracion con SINOT

- Fuente: **SINOT** (sistema de asistencia del personal)
- Modo: **solo lectura**
- Estado: **PENDIENTE DE ACUERDO — formato de las marcaciones no definido**
- Tabla destino en SIMON: `public.marcaciones_copia`
- Registro de sincronizaciones: `public.sincronizaciones`

---

## 1. Proposito

SINOT es la fuente de la **asistencia** del equipo de Soporte Tecnico. De
ella salen las marcaciones de entrada que alimentan:

- La vista **2/6 Puntualidad de hoy**: quien llego a tiempo y a que hora.
- El indicador de tardanzas del dia.
- El componente **asistencia** del ranking (3/6).

El manual describe SINOT como **"en desarrollo"** y aclara que la asistencia
y las notas usan **datos de prueba con el formato acordado** hasta
conectarlas en el Sprint 2.

---

## 2. Estado del acuerdo

> **PENDIENTE — el formato de las marcaciones que entrega SINOT todavia no
> esta acordado.**

El manual lo lista explicitamente entre las *Decisiones pendientes*:

| Tema | Quien decide |
| --- | --- |
| Formato de las marcaciones que entrega SINOT | Equipos de SINOT y de SIMON |

La tarea T04 pide precisamente "acordar con el equipo de SINOT el formato
de las marcaciones". Ese acuerdo **no consta** todavia.

### Que NO se hace aqui

Este documento **no fija** el formato de origen. No se inventa:

- el nombre de los campos que entrega SINOT;
- el formato del identificador de persona;
- el tipo o la granularidad de la fecha y la hora;
- el mecanismo de acceso.

Se documenta **que necesita SIMON de SINOT** y cual es la forma en que
quedara el dato una vez acordado. Esa es la parte util antes del acuerdo:
el modelo de la copia local ya esta listo para recibirlo.

---

## 3. Datos que SIMON necesita

Mapeo a la tabla `marcaciones_copia`. La columna "Origen en SINOT" queda
**pendiente de confirmar**: es precisamente el objeto del acuerdo.

La columna "Obligatorio" refleja el modelo tal como esta en la base.

| Campo en `marcaciones_copia` | Tipo | Obligatorio | Que es | Origen en SINOT |
| --- | --- | --- | --- | --- |
| `empresa_id` | `uuid` | Si | Empresa a la que pertenece la copia | id de empresa |
| `persona_id` | `uuid` | No | Persona (FK a `personas`) | PENDIENTE |
| `fecha` | `date` | Si | Dia de la marcacion | PENDIENTE |
| `hora_entrada` | `time` | No | Hora de entrada | PENDIENTE |
| `estado` | `text` | Si | `a_tiempo` \| `tardanza` \| `falta` | Derivado por SIMON |
| `minutos_tardanza` | `integer` | No | Minutos de retraso (NULL si no hay retraso) | Derivado por SIMON |
| `sincronizado_en` | `timestamptz` | Si | Momento de la copia | Definido |

Notas sobre obligatoriedad:

- `fecha` y `estado` son `NOT NULL`: sin dia no hay marcacion, y el estado
  lo calcula SIMON siempre.
- `hora_entrada` admite `NULL`. Una marcacion sin hora de entrada no
  permite clasificar la puntualidad; se conserva en la copia y se reporta
  en `sincronizaciones.error` para su diagnostico.
- `persona_id` admite `NULL` (vease la seccion 8).
- `minutos_tardanza` admite `NULL` y, cuando tiene valor, no puede ser
  negativo (`CHECK marcaciones_copia_minutos_check`).

### 3.1 Identificacion de la persona

La vinculacion se hace por `personas.sinot_id`, que guarda el identificador
de la persona **en SINOT**. El formato exacto de ese identificador es parte
del acuerdo pendiente.

> Nota: el identificador de persona **no** se deduce del nombre. El Sheet de
> notas tiene su propio identificador (`personas.nombre_en_notas`), porque
> alli la persona se identifica por nombre. Son tres identificadores
> distintos para tres fuentes distintas, y por eso `personas` tiene tres
> columnas de vinculo.

### 3.2 El estado lo calcula SIMON

`estado` **no viene de SINOT**: lo deriva SIMON comparando `hora_entrada`
con la hora de entrada y la tolerancia configuradas. El manual lo dice de
forma explicita:

> "Por ahora: a tiempo hasta las 9:05; tardanza desde las 9:06. (Reglamento
> Interno v1). Hora y tolerancia configurables."

Por tanto:

- `hora_entrada` y `fecha` vienen de SINOT.
- `estado` y `minutos_tardanza` los calcula SIMON.
- La hora de entrada y la tolerancia salen de `configuracion`
  (claves `hora_entrada` y `tolerancia`), nunca del codigo.

Los valores de `configuracion` se guardan como **texto** (una clave por
empresa); la conversion a hora y a minutos ocurre en la capa de codigo que
los lee. La tabla `configuracion` no tiene columna de tipo ni de unidad:
el tipo de cada clave es conocimiento de la aplicacion.

El umbral de 9:05/9:06 es el valor **provisional** que el manual declara.
La regla definitiva la define Gerencia segun el reglamento.

---

## 4. Vista 2/6 y regla de privacidad

La vista 2/6 tiene una restriccion que el backend debe respetar al exponer
los datos:

> "Quienes llegaron tarde no aparecen con nombre: se muestra una
> representacion gris con la cantidad, por ejemplo `+2`."

Por eso `marcaciones_copia` guarda el detalle (persona, minutos) pero la
capa de vistas **no devuelve nombres de quienes llegaron tarde**. Es una
regla de la vista, no una regla de la tabla: la copia conserva el dato
completo para poder calcular los indicadores.

---

## 5. Ejemplo

Ficticio. Formato **de la copia local**, no del origen: el formato de SINOT
esta pendiente de acuerdo.

| Columna | Valor |
| --- | --- |
| `persona_id` | `<uuid de la persona con sinot_id = 'P-104'>` |
| `fecha` | `2026-11-24` |
| `hora_entrada` | `08:52` |
| `estado` | `a_tiempo` |
| `minutos_tardanza` | `null` |
| `sincronizado_en` | `2026-11-24 09:05:01+00` |

Otro caso, el mismo dia:

| Columna | Valor |
| --- | --- |
| `persona_id` | `<uuid de la persona con sinot_id = 'P-112'>` |
| `fecha` | `2026-11-24` |
| `hora_entrada` | `09:14` |
| `estado` | `tardanza` |
| `minutos_tardanza` | `8` |
| `sincronizado_en` | `2026-11-24 09:05:01+00` |

---

## 6. Frecuencia de consulta

| Aspecto | Definicion |
| --- | --- |
| Frecuencia exacta | **PENDIENTE**, se define con el acuerdo de acceso. |
| Referencia | La vista 2/6 muestra la puntualidad **de hoy**, por lo que la copia debe estar al dia al momento de rotar a esa vista. |
| Momento de la ultima copia | `sincronizaciones.inicio` / `fin` y `marcaciones_copia.sincronizado_en` |

## 7. Errores y ultima copia valida

Mismo criterio que RP-TECH, porque es el mismo tipo de fuente:

| Situacion | Comportamiento de SIMON |
| --- | --- |
| SINOT no responde o da error | La copia local **no se toca**. Se conserva el ultimo estado conocido. |
| Fila incompleta o con formato inesperado | La fila se **descarta** y el error se registra; no se escribe a medias. |
| Sincronizacion fallida | Queda registrada en `sincronizaciones` con `resultado = 'fallida'` y el detalle en `error`. |

La **ultima copia valida** es la del ultimo registro de `sincronizaciones`
con `fuente = 'sinot'` y `resultado = 'exitosa'`.

---

## 8. Idempotencia de la copia

La tabla tiene clave natural sobre `(empresa_id, persona_id, fecha)`:
`marcaciones_copia_empresa_persona_fecha_uidx`. Volver a copiar el mismo
dia actualiza la fila existente en lugar de duplicarla.

> `persona_id` es nullable en la copia (una marcacion podria llegar sin
> persona identificada). El indice cubre ese caso con `coalesce`, de modo
> que las marcaciones huerfanas no colisionan entre si por fecha.

---

## 9. Pendientes de acuerdo

| # | Pendiente | Quien decide |
| --- | --- | --- |
| 1 | Formato de las marcaciones que entrega SINOT (campos, tipos, literales) | Equipos de SINOT y de SIMON |
| 2 | Identificador de persona en SINOT y su correspondencia con `personas.sinot_id` | Equipos de SINOT y de SIMON |
| 3 | Mecanismo de acceso y credencial | Equipos de SINOT y de SIMON |
| 4 | Frecuencia de consulta | Backend 1 + equipo de SINOT |
| 5 | Si SINOT entrega la hora de entrada o un estado ya calculado | Equipos de SINOT y de SIMON |

Ninguno de estos pendientes **bloquea** la Etapa 2: el modelo de la copia
local ya esta definido y el conector simulado de T08 trabaja contra datos
de prueba con el mismo contrato.

---

## 10. Nota de implementacion

Mientras el formato no este acordado, T08 trabaja con un **conector
simulado** que produce filas con la estructura de `marcaciones_copia`. El
cambio del simulado a la fuente real se hace **por configuracion**, tal
como pide el manual para los conectores:

> "Si el acceso todavia no esta, se trabaja contra los datos de prueba con
> el mismo contrato y se cambia por configuracion."
