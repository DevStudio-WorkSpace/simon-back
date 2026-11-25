# Contrato de integracion con RP-TECH

- Fuente: **RP-TECH** (sistema de ordenes de servicio del area de Soporte Tecnico)
- Modo: **solo lectura**
- Estado: **modelo de la copia local DEFINIDO · acceso y campos literales PENDIENTES DE ACUERDO**
- Tabla destino en SIMON: `public.servicios_copia`
- Registro de sincronizaciones: `public.sincronizaciones`

---

## 1. Proposito

SIMON muestra en la vista **1/6 Servicios de hoy** los servicios del dia
(atendiendo, programados, en espera, sin tecnico) y el indicador de
**por llamar (seguimiento)**.

RP-TECH es el unico sistema con la verdad de esos servicios. SIMON **los
copia de forma local** y nunca los calcula ni los modifica.

Por que una copia local y no consultas en vivo:

- La pantalla debe seguir funcionando aunque RP-TECH no responda.
- La vista debe responder en menos de un segundo, sin depender de la
  latencia de un sistema externo.
- SIMON **solo lee** RP-TECH: la copia local es el unico punto donde los
  datos de origen se materializan.

---

## 2. Alcance del acceso

| Aspecto | Definicion |
| --- | --- |
| Direccion | RP-TECH -> SIMON. SIMON **nunca escribe** en RP-TECH. |
| Modo | Solo lectura. |
| Mecanismo | **PENDIENTE DE ACUERDO** con el equipo de RP-TECH. |
| Credencial | **PENDIENTE DE ACUERDO**. Se configura por variable de entorno, nunca se versiona. |

La forma exacta del acceso (vista o funcion de base de datos, endpoint
HTTP, o exportacion periodica) la acuerda Backend 1 con el equipo de
RP-TECH. El manual deja claro que se reutilizan los patrones de RP-TECH,
incluidos el login y los permisos con RLS.

> **Pendiente de acuerdo.** Este documento define *que* necesita SIMON de
> RP-TECH, no *como* se obtiene. El como se cierra con la contraparte y se
> documenta aqui en la version siguiente del contrato.

---

## 3. Datos que SIMON necesita

Mapeo a la tabla `servicios_copia`. La columna "Tipo esperado en RP-TECH"
describe el tipo **esperado**; el nombre literal del campo en RP-TECH se
confirma al acordar el acceso.

La columna "Obligatorio" refleja el modelo tal como esta en la base: las
columnas `NOT NULL` sin valor por defecto son las que el conector debe
traer siempre; las marcadas "con valor por defecto" las rellena el motor
si el conector las omite; las opcionales admiten `NULL` en la copia.

| Campo en `servicios_copia` | Tipo | Obligatorio | Que es | Tipo esperado en RP-TECH | Estado |
| --- | --- | --- | --- | --- | --- |
| `empresa_id` | `uuid` | Si | Empresa a la que pertenece la copia | id de empresa | Definido |
| `numero_orden` | `text` | Si | Identificador visible del servicio (ej. `OS-0152`) | texto | Confirmar literal |
| `fecha` | `date` | Si | Fecha en que se agenda el servicio | fecha | Confirmar literal |
| `hora` | `time` | No | Hora de atencion prevista | hora | Confirmar literal |
| `prioridad` | `text` | Si (con valor por defecto) | **No existe en el origen.** Ver seccion 5 | — | PENDIENTE (Gerencia) |
| `persona_id` | `uuid` | No | Tecnico asignado (FK a `personas`) | id de persona | Confirmar literal |
| `cliente` | `text` | No | Cliente del servicio | texto | Confirmar literal |
| `modalidad` | `text` | No | `visita`, `remoto`, `taller` | texto enumerado | Confirmar literal |
| `tipo_servicio` | `text` | No | Tipo de servicio | texto enumerado | Confirmar literal |
| `linea_maquina` | `text` | No | Linea o maquina del cliente | texto | Confirmar literal |
| `estado` | `text` | Si | Estado del servicio. Ver seccion 4 | texto enumerado | Confirmar literal |
| `motivo_espera` | `text` | No | Motivo de la espera (ej. `Espera repuesto`) | texto | Confirmar literal |
| `posventa_pendiente` | `boolean` | Si (con valor por defecto) | El servicio tiene posventa pendiente (seguimiento) | booleano o derivable | Confirmar literal |
| `sincronizado_en` | `timestamptz` | Si | Momento de la copia. Lo escribe SIMON, no RP-TECH | — | Definido |

Notas sobre obligatoriedad:

- `prioridad` y `posventa_pendiente` son `NOT NULL` con valor por defecto
  (`Programado` y `false`). El conector puede omitirlos y el motor los
  rellena; el valor por defecto de `prioridad` es justamente el que exige el
  manual mientras RP-TECH no exponga ese campo.
- `hora`, `cliente`, `modalidad`, `tipo_servicio`, `linea_maquina`,
  `motivo_espera` y `persona_id` admiten `NULL`: un dato que falta no
  invalida el servicio.

### 3.1 Identificadores

- `numero_orden` es el identificador **visible** del servicio y el que aparece
  en pantalla y en la marquesina.
- Es la clave natural de la copia: el indice unico
  `servicios_copia_empresa_numero_orden_uidx` es sobre `(empresa_id, numero_orden)`.
- La resincronizacion es **idempotente**: volver a copiar el mismo servicio
  actualiza la fila existente en lugar de duplicarla.
- La persona se vincula por `personas.rptech_id`, que guarda el identificador
  de la persona **en RP-TECH**. La resolucion `rptech_id -> persona_id` ocurre
  en la capa de sincronizacion, no en la base.

### 3.2 Modalidad

El manual define tres modalidades, con su icono en la vista 1/6:

| Modalidad | Icono |
| --- | --- |
| `visita` | pin |
| `remoto` | monitor |
| `taller` | herramienta |

Los literales exactos en RP-TECH estan **pendientes de confirmar**. En
SIMON se guardan ya normalizados a estos tres valores.

> `modalidad` y `tipo_servicio` son `text` sin `CHECK` constraint: la base
> no restringe su dominio, y la normalizacion a los tres valores de la
> tabla es responsabilidad de la capa de sincronizacion. Los unicos
> dominios que la base impone en esta tabla son `estado` y `prioridad`.

---

## 4. Mapeo de estados

Mapeo definido en el manual, en la seccion *Reglas de las vistas*:

| Estado en RP-TECH | Estado en SIMON (`estado`) | Se muestra |
| --- | --- | --- |
| `Por programar` | `Sin técnico` | Si |
| `Programado` | `Programado` | Si |
| `En atención` | `Atendiendo` | Si |
| `En espera` | `Espera` (+ `motivo_espera`) | Si |
| `Atendido` | `Terminado` | Si |
| Cerrados | `Cerrado` | **No** |
| Anulados | `Anulado` | **No** |

Notas:

- `Espera` **debe** traer su motivo (por ejemplo `Espera repuesto`). Un
  servicio en espera sin motivo se considera un dato incompleto.
- `Cerrado` y `Anulado` **se conservan en la copia local** y se excluyen en
  la capa de vistas. Guardarlos permite que la regla de "un servicio anulado
  no cuenta" (prueba de T05) se verifique sobre datos reales en lugar de
  sobre datos inventados.
- El campo `estado` de `servicios_copia` admite exactamente los siete
  valores de la tabla anterior, por el `CHECK` `servicios_copia_estado_check`.
  Los valores de `prioridad` son un dominio **distinto**, definido por
  `servicios_copia_prioridad_check` (vease la seccion 5).

> **Pendiente de confirmar con RP-TECH:** los literales exactos de los
> estados cerrados y anulados (por ejemplo, si el origen distingue
> `Cerrado` de `Cancelado` o `Anulado por cliente`). Se mapearan a `Cerrado`
> y `Anulado` respectivamente.

---

## 5. Prioridad — PENDIENTE

**RP-TECH no tiene campo de prioridad.** El manual lo dice de forma
explicita:

> "RP-TECH todavia no tiene campo de prioridad. Mientras no exista, todos
> los servicios se muestran como **Programado**."

Consecuencias ya aplicadas en el modelo:

- `servicios_copia.prioridad` admite `Urgente` y `Programado`.
- **Toda** fila sincronizada desde RP-TECH se guarda con
  `prioridad = 'Programado'`. La sincronizacion **no** deduce la prioridad
  a partir del estado: son cosas distintas.
- El valor `Urgente` existe en el modelo porque los datos de prueba de T03
  exigen "9 servicios del dia con todos los estados y dos urgentes", y
  porque la vista 1/6 ordena "urgentes primero" y la marquesina distingue
  el tipo `urgente` (color rojo).

> **Decision pendiente de Gerencia** (manual, *Decisiones pendientes*):
> "Campo de prioridad en RP-TECH (hoy se atiende por orden de llegada)".
> SIMON esta preparado para consumirlo: cuando RP-TECH exponga el campo,
> el conector pasa a leerlo y el modelo ya admite el valor. Hasta entonces
> no se inventa ninguna prioridad.

---

## 6. Operaciones requeridas

El conector de T08 debe cubrir estas dos consultas:

| Operacion | Que trae | Para que se usa |
| --- | --- | --- |
| Servicios del dia | Servicios con `fecha` del dia en curso, en estado visible (se excluyen cerrados y anulados) | Vista 1/6 y sus indicadores |
| Servicios con posventa pendiente | Servicios con `posventa_pendiente = true` | Indicador "por llamar (seguimiento)" y servicios que no debe perder el seguimiento |

Ambas operaciones son de lectura sobre el mismo conjunto de datos de
servicios.

---

## 7. Ejemplo

Ficticio. Nombres y numeros de ejemplo, no datos reales.

**Fila resultante en `servicios_copia`:**

| Columna | Valor |
| --- | --- |
| `numero_orden` | `OS-0152` |
| `fecha` | `2026-11-24` |
| `hora` | `10:00` |
| `prioridad` | `Programado` |
| `persona_id` | `<uuid de la persona con rptech_id = 'T-017'>` |
| `cliente` | `Jazmin` |
| `modalidad` | `visita` |
| `tipo_servicio` | `Mantenimiento preventivo` |
| `linea_maquina` | `L-04` |
| `estado` | `Atendiendo` |
| `motivo_espera` | `null` |
| `posventa_pendiente` | `false` |
| `sincronizado_en` | `2026-11-24 10:00:04+00` |

**Equivalente en la vista 1/6** (columna Prioridad = `Programado`, porque
RP-TECH no aporta prioridad):

> `OS-0152` · Programado · 10:00 · York · pin Jazmin · Mantenimiento
> preventivo · L-04 · Atendiendo

**Equivalente en la marquesina** (mensaje automatico). Solo los servicios
con `prioridad = 'Urgente'` generan un mensaje de tipo `urgente`; un
servicio `Programado` no genera mensaje automatico de urgente. Para el
ejemplo del manual, con la fila anterior marcada como urgente:

> Urgente · OS-0152 · Jazmin · maquina parada · York atendiendo

---

## 8. Frecuencia de consulta

| Aspecto | Definicion |
| --- | --- |
| Frecuencia exacta | **PENDIENTE DE ACUERDO.** Se define al cerrar el mecanismo de acceso. |
| Requisito minimo | El caso de ejemplo del manual exige que un servicio que empieza en RP-TECH aparezca en la vista 1/6 en **menos de un minuto**. La consulta no puede ser mas lenta que eso. |
| Momento de la ultima copia | `sincronizaciones.inicio` / `sincronizaciones.fin` y `servicios_copia.sincronizado_en` |

La sincronizacion es **periodica** (un proceso programado del backend), no
por webhook: RP-TECH no expone un mecanismo de aviso y el manual no lo
define.

---

## 9. Errores, reintentos y ultima copia valida

Regla del manual: **"Si RP-TECH falla, se conserva la ultima copia."**

| Situacion | Comportamiento de SIMON |
| --- | --- |
| RP-TECH no responde o da error | La copia local **no se toca**. La pantalla sigue mostrando el ultimo estado conocido. |
| Timeout | Se abandona el intento, se reintenta en el siguiente ciclo. |
| Respuesta con datos invalidos (campo obligatorio vacio, estado desconocido) | La fila se **descarta** y se registra el error; no se escribe a medias. |
| El origen devuelve menos servicios de los esperados | **No se borran** las filas que ya estan copiadas. La copia es incremental: solo se actualizan o anaden las filas recibidas. |
| Sincronizacion fallida | Queda registrada en `sincronizaciones` con `resultado = 'fallida'` y el detalle en la columna `error`. |

### 9.1 Como se sabe cual es la ultima copia valida

La tabla `sincronizaciones` es el registro:

| Columna | Significado |
| --- | --- |
| `fuente` | `rp-tech` |
| `inicio` | Instante en que empezo la sincronizacion |
| `fin` | Instante en que termino (NULL si sigue en curso) |
| `resultado` | `en_proceso` \| `exitosa` \| `fallida` |
| `filas` | Filas procesadas en la ultima sincronizacion |
| `error` | Detalle del error, si lo hubo |

La **ultima copia valida** es la del ultimo registro con
`resultado = 'exitosa'`. Cada fila de `servicios_copia` guarda ademas en
`sincronizado_en` el instante de su propia actualizacion, de modo que se
puede saber que datos son recientes y cuales son de una copia anterior.

---

## 10. Pendientes de acuerdo

| # | Pendiente | Quien decide |
| --- | --- | --- |
| 1 | Mecanismo concreto de acceso de solo lectura (vista, funcion o endpoint) | Equipo de RP-TECH + Backend 1 |
| 2 | Credencial y su entrega por variable de entorno | Equipo de RP-TECH |
| 3 | Literales exactos de los campos de RP-TECH | Equipo de RP-TECH |
| 4 | Literales exactos de los estados cerrados y anulados | Equipo de RP-TECH |
| 5 | Frecuencia de consulta concreta | Backend 1 + equipo de RP-TECH |
| 6 | Campo de prioridad en el origen (mientras tanto: `Programado`) | Gerencia |
| 7 | Formato de la modalidad (visita / remoto / taller) en el origen | Equipo de RP-TECH |

Ninguno de estos pendientes **bloquea** la Etapa 2: el modelo de la copia
local ya esta definido y el conector trabaja contra datos de prueba con el
mismo contrato (ver T08 en el manual).
