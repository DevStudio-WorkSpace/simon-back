# Contratos de integracion

Esta carpeta documenta los contratos de integracion con servicios externos.

## Estado

Todos los contratos estan **pendientes de definicion**. No se redactan de
forma anticipada: cada contrato se escribe en la etapa en la que la
integracion se implementa, tomando como fuente el acuerdo alcanzado con la
contraparte.

| Servicio      | Archivo                    | Etapa prevista |
| ------------- | -------------------------- | --------------- |
| RP-TECH       | `rp-tech.md`               | Integraciones   |
| SINOT         | `sinot.md`                 | Integraciones   |
| Notas (Sheet) | `notas-sheet.md`           | Integraciones   |

## Reglas de redactado

Cada documento de contrato debe incluir:

1. **Proposito**: que datos se obtienen del servicio y para que se usan.
2. **Transporte**: protocolo, endpoints y metodo de autenticacion.
3. **Operaciones**: listado de operaciones disponibles, con parametros.
4. **Formato de datos**: esquema de request y response, con ejemplos reales.
5. **Mapeo de estados**: como se traducen los estados del origen al modelo
   interno de SIMON.
6. **Errores y reintentos**: comportamiento ante fallos y timeouts.
7. **Frecuencia de sincronizacion**: cada cuanto se consulta el origen.
8. **Ejemplo completo**: una peticion y una respuesta de muestra.

> No se incluyen URLs, credenciales ni claves de API reales en esta
> documentacion. Se usan marcadores de posicion.
