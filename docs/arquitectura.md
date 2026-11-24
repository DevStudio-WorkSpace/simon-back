# Arquitectura

> Documento vivo. Se actualiza a medida que avanza el proyecto.
> Es responsabilidad del lider tecnico (Edwin) mantenerlo al dia.

## Estado actual

El proyecto se encuentra en la **Etapa 1 (base del proyecto)**. La
infraestructura esta construida y verificada, pero **aun no existe logica de
negocio**: ni modelo de datos, ni endpoints de dominio, ni integraciones
externas.

## Componentes

| Componente      | Tecnologia              | Responsabilidad                                  |
| --------------- | ----------------------- | ------------------------------------------------ |
| `simon-back`    | NestJS 11 + TypeScript  | API HTTP del sistema SIMON.                       |
| Base de datos   | Supabase (preparada)    | Persistencia. El modelo se define en una etapa posterior. |

La **Supabase CLI v3** esta instalada como dependencia de desarrollo. El
proyecto usa `supabase/config.jsonc` (formato de la v3) y las migraciones
viven en `supabase/migrations/`.

El frontend del modulo SIMON se incorporara mas adelante como un proyecto
independiente. No forma parte de este repositorio.

## Capas del backend

El codigo se organiza en las siguientes capas dentro de `src/`:

```
src/
├── main.ts                 Bootstrap: prefijos, pipes, filtros, interceptores.
├── app.module.ts           Modulo raiz. Compone Config, Database y Health.
├── app.controller.ts       Endpoint raiz de informacion del servicio.
├── app.service.ts          Logica del endpoint raiz.
├── config/                 Configuracion tipada y validacion de entorno.
│   ├── app.config.ts         Configuracion de la aplicacion (registerAs).
│   ├── configuration.ts      Indice de configuraciones.
│   └── env.validation.ts     Validacion de variables de entorno al arrancar.
├── common/                Utilidades transversales.
│   ├── filters/              Manejo global de errores HTTP.
│   └── interceptors/         Registro de peticiones HTTP.
├── database/              Acceso a datos.
│   └── supabase.service.ts   Cliente de Supabase (perezoso, sin modelo).
├── health/                Sonda de salud del servicio.
└── modules/               Modulos de dominio (ver modules/README.md).
```

### Convenciones

- **Modulos de dominio**: cada entidad de negocio (personas, pantallas,
  dispositivos, ordenes, etc.) se implementara como un modulo NestJS en
  `src/modules/<entidad>/`, con `*.controller.ts`, `*.service.ts` y su
  repositorio de datos.
- **Capas**: los controladores no acceden a Supabase directamente; lo hacen
  a traves de los servicios, que a su vez usan la capa `database/`.
- **Entorno**: ninguna credencial se lee directamente con `process.env` fuera
  de `src/config/`. El resto del codigo usa `ConfigService`.

## Modelo de datos

Pendiente. Las tablas requeridas fueron identificadas en la especificacion
del proyecto:

`personas`, `pantallas`, `pantallas_vistas`, `pantallas_estado`, `dispositivos`,
`ordenes`, `servicios_copia`, `marcaciones_copia`, `notas_copia`,
`reglas_puntos`, `puntos`, `metas`, `anuncios`, `marquesina`, `actividades`,
`actividad_registros`, `sincronizaciones`, `configuracion`.

Todas deberan conservar al menos `id`, `empresa_id`, `creado_en` y
`actualizado_en`.

El modelo concreto (columnas, tipos, relaciones, indices y politicas RLS) se
definira en la etapa de modelo de datos y quedara registrado aqui.

## Integraciones

| Servicio      | Estado                        |
| ------------- | ----------------------------- |
| RP-TECH       | No iniciada.                  |
| SINOT         | No iniciada.                  |
| Notas (Sheet) | No iniciada.                  |
| Realtime      | No iniciada.                  |

Las integraciones son de solo lectura respecto de los sistemas de origen.
Los contratos se documentan en `docs/contratos/`.

## Decisiones

Las decisiones arquitectónicas estan registradas en `docs/decisiones/`.
