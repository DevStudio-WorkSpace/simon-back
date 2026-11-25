# Contrato de integracion con el Sheet de notas

- Fuente: **Google Sheets** — pestana `Registro de notas – Nivel 1`
- Modo: **solo lectura**
- Estado: **modelo de la copia local DEFINIDO · estructura literal del Sheet PENDIENTE DE CONFIRMAR**
- Tabla destino en SIMON: `public.notas_copia`
- Registro de sincronizaciones: `public.sincronizaciones`

---

## 1. Proposito

El Sheet `Registro de notas – Nivel 1` es la fuente de las **notas de
capacitacion** del equipo de Soporte Tecnico. De ella sale:

- El componente **capacitacion** del ranking (3/6), que puntua el examen con
  16 o mas.
- El historico de notas asociado a las actividades de capacitacion.

El manual es explicito sobre el modo de integracion:

> "Las notas de capacitacion, del Google Sheet `Registro de notas – Nivel 1`."

> "La asistencia y las notas usan datos de prueba con el formato acordado
> hasta conectarlas en el Sprint 2."

Y sobre el modo de escritura:

> "SIMON solo lee RP-TECH, SINOT y el Sheet de notas; nunca escribe en
> ellos."

---

## 2. Alcance del acceso

| Aspecto | Definicion |
| --- | --- |
| Direccion | Google Sheets -> SIMON. SIMON **nunca escribe** en el Sheet. |
| Modo | Solo lectura. |
| Mecanismo | **PENDIENTE**: la API de Google Sheets con credencial de servicio, o exportacion periodica. Se define al implementar el conector (T08). |
| Credencial | **PENDIENTE**. Se configura por variable de entorno, nunca se versiona. |

---

## 3. Datos que SIMON necesita

Mapeo a la tabla `notas_copia`. La columna "Columna en el Sheet" describe la
**semantica esperada**; el encabezado literal del Sheet se confirma al
implementar la lectura.

La columna "Obligatorio" refleja el modelo tal como esta en la base.

| Campo en `notas_copia` | Tipo | Obligatorio | Que es | Columna en el Sheet | Estado |
| --- | --- | --- | --- | --- | --- |
| `empresa_id` | `uuid` | Si | Empresa a la que pertenece la copia | — | Definido |
| `persona_id` | `uuid` | No | Persona a la que se registra la nota (FK a `personas`) | columna de persona | Confirmar literal |
| `actividad` | `text` | Si | Actividad de capacitacion | columna de actividad | Confirmar literal |
| `fecha` | `date` | Si | Fecha de la nota | columna de fecha | Confirmar literal |
| `nota` | `text` | No | Contenido de la nota (calificacion, comentario) | columna de nota | Confirmar literal |
| `sincronizado_en` | `timestamptz` | Si | Momento de la copia. Lo escribe SIMON | — | Definido |

Notas sobre obligatoriedad:

- `actividad` y `fecha` son `NOT NULL`: sin ambos, la nota no es
  registrable.
- `persona_id` y `nota` admiten `NULL` (vease la seccion 3.1 y la 7.1).
- `empresa_id` y `sincronizado_en` los escribe SIMON, no el Sheet.

### 3.1 Identificacion de la persona

El Sheet identifica a las personas **por nombre**, no por un id tecnico. Por
eso la vinculacion usa `personas.nombre_en_notas`, que guarda el nombre con
el que la persona aparece en el Sheet.

Reglas:

- La resolucion `nombre_en_notas -> persona_id` ocurre en la capa de
  sincronizacion.
- Si el nombre del Sheet **no coincide** con ninguna persona, la nota se
  **conserva con `persona_id = NULL`** y el nombre no resuelto se registra
  en `sincronizaciones.error`. No se inventa una persona ni se asigna la
  nota a alguien que no le corresponde.
- `persona_id` es nullable en la tabla, y el indice de clave natural aplica
  `COALESCE` precisamente para que estas notas huerfanas no colisionen
  entre si al resincronizar.
- Una nota huerfana **no computa puntos** ni sirve para el ranking: solo se
  conserva para no perder informacion y para su diagnostico.

> `nombre_en_notas` no es unico (la tabla `personas` no lo restringe). Si en
> el futuro aparecieran dos personas con el mismo nombre en el Sheet, la
> vinculacion es ambigua: se documenta el caso pendiente de resolver, no se
> resuelve con una regla inventada.

---

## 4. Columnas del Sheet

> **PENDIENTE DE CONFIRMAR.** El manual nombra la pestana
> (`Registro de notas – Nivel 1`) y los cuatro datos que se necesitan, pero
> no publica los encabezados literales de las columnas ni su orden.

La estructura que SIMON espera, en terminos de semantica:

| # | Semantica | Campo de destino | Obligatoria |
| --- | --- | --- | --- |
| 1 | Persona | `persona_id` | No (admite `NULL`) |
| 2 | Actividad | `actividad` | Si |
| 3 | Fecha | `fecha` | Si |
| 4 | Nota | `nota` | No (admite `NULL`) |

El nombre de la columna 1 debe estar presente en el Sheet, pero su valor
puede no resolverse: en ese caso la nota queda huerfana (seccion 3.1).

Al implementar la lectura se confirma si el encabezado es exactamente
`Persona`, `Actividad`, `Fecha` y `Nota`, o si el Sheet usa otra redaccion
(por ejemplo `Tecnico` en lugar de `Persona`, o `Calificacion` en lugar de
`Nota`). La lectura debe **resolver por encabezado**, no por posicion de
columna, para que reordenar el Sheet no rompa el conector.

### 4.1 Fecha

El formato de fecha del Sheet esta **pendiente de confirmar**. La copia
local la guarda como `date`. Si el Sheet entrega fecha y hora, la parte de
la hora se descarta: la vista de capacitacion trabaja por dia.

---

## 5. Ejemplo

Ficticio. Nombres y notas de ejemplo, no datos reales.

**Fila del Sheet** (segun la semantica esperada):

| Persona | Actividad | Fecha | Nota |
| --- | --- | --- | --- |
| `Billy` | `Examen de operación` | `2026-11-18` | `18` |

**Fila resultante en `notas_copia`:**

| Columna | Valor |
| --- | --- |
| `persona_id` | `<uuid de la persona con nombre_en_notas = 'Billy'>` |
| `actividad` | `Examen de operación` |
| `fecha` | `2026-11-18` |
| `nota` | `18` |
| `sincronizado_en` | `2026-11-19 06:00:02+00` |

**Uso en el ranking:** el componente `capacitacion` de `reglas_puntos`
evalua la nota (`examen con 16 o mas +50`, regla provisional del manual).

---

## 6. Frecuencia de lectura

| Aspecto | Definicion |
| --- | --- |
| Frecuencia exacta | **PENDIENTE** en el acuerdo. |
| Referencia | La lectura alimenta el componente `capacitacion` del ranking mensual, que no es una vista de hoy: una lectura diaria es suficiente. |
| Momento de la ultima copia | `sincronizaciones.inicio` / `fin` y `notas_copia.sincronizado_en` |

La lectura es **periodica**, no en vivo: el ranking se recalcula por mes y
la nota de una capacitacion no cambia en tiempo real.

---

## 7. Errores y ultima copia valida

| Situacion | Comportamiento de SIMON |
| --- | --- |
| El Sheet no responde o da error | La copia local **no se toca**. Se conserva el ultimo estado conocido. |
| Fila sin persona reconocible | La nota se conserva para diagnostico y se registra el nombre no resuelto en `sincronizaciones.error`. No se asigna a ninguna persona. |
| Fila sin fecha o sin actividad | La fila se **descarta** (ambos campos son obligatorios en la copia). |
| El Sheet tiene menos filas que la copia local | **No se borran** las notas ya copiadas. La copia es incremental: solo se actualizan o anaden las filas recibidas. |
| Sincronizacion fallida | Queda registrada en `sincronizaciones` con `resultado = 'fallida'` y el detalle en `error`. |

### 7.1 Idempotencia

La tabla tiene clave natural sobre
`(empresa_id, persona_id, actividad, fecha, nota)`:
`notas_copia_clave_natural_uidx`.

Volver a leer el mismo Sheet **actualiza** las filas existentes en lugar de
duplicarlas. Sin esta clave, cada resincronizacion multiplicaria las notas
y el componente `capacitacion` quedaria inflado.

> La clave incluye la nota porque una misma persona puede tener **varias
> notas** para la misma actividad en la misma fecha (por ejemplo, dos
> parciales). La fecha y la actividad solas no bastan.
>
> El indice real aplica `COALESCE` a `persona_id` y a `nota`, porque las
> dos columnas admiten `NULL`. Asi una nota sin persona y sin texto no
> colisiona consigo misma al resincronizar, y dos notas huerfanas distintas
> conviven sin pisarse.

### 7.2 Ultima copia valida

Es la del ultimo registro de `sincronizaciones` con
`fuente = 'notas-sheet'` y `resultado = 'exitosa'`. Cada fila de
`notas_copia` guarda ademas su propio `sincronizado_en`.

---

## 8. Pendientes

| # | Pendiente | Quien decide |
| --- | --- | --- |
| 1 | Encabezados literales de las columnas del Sheet | Backend 1, al leer el Sheet real |
| 2 | Formato de la fecha en el Sheet | Backend 1, al leer el Sheet real |
| 3 | Mecanismo de lectura y credencial (API de Google Sheets o exportacion) | Backend 1 |
| 4 | Frecuencia de lectura concreta | Backend 1 |
| 5 | Comportamiento ante nombres duplicados en el Sheet | Coordinacion |

Ninguno de estos pendientes **bloquea** la Etapa 2: la tabla destino y su
clave natural ya estan definidas.

---

## 9. Nota de implementacion

Hasta que se confirme la estructura literal, el conector trabaja con datos
de prueba que respetan exactamente la semantica de la seccion 4 y el mismo
contrato, y se cambia a la fuente real por configuracion, tal como indica
el manual.
