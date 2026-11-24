# Modulos de dominio

Cada entidad de negocio de SIMON se implementara aqui como un **modulo
NestJS** independiente.

## Convencion

```
src/modules/<entidad>/
├── <entidad>.module.ts      Modulo NestJS
├── <entidad>.controller.ts   Endpoints HTTP
├── <entidad>.service.ts      Logica de negocio
├── <entidad>.repository.ts   Acceso a Supabase
└── <entidad>.dto.ts          Contratos de entrada/salida (class-validator)
```

## Entidades previstas

Las siguientes entidades forman parte del alcance del modulo SIMON. **Ninguna
esta implementada todavia**: el modelo de datos se define en la etapa de
modelo de datos.

| Entidad              | Modulo                     | Estado      |
| -------------------- | -------------------------- | ----------- |
| Personas             | `personas`                 | Pendiente   |
| Pantallas            | `pantallas`                | Pendiente   |
| Pantallas vistas     | `pantallas-vistas`         | Pendiente   |
| Pantallas estado     | `pantallas-estado`         | Pendiente   |
| Dispositivos         | `dispositivos`             | Pendiente   |
| Ordenes              | `ordenes`                  | Pendiente   |
| Servicios (copia)    | `servicios-copia`          | Pendiente   |
| Marcaciones (copia)  | `marcaciones-copia`        | Pendiente   |
| Notas (copia)        | `notas-copia`              | Pendiente   |
| Reglas de puntos     | `reglas-puntos`            | Pendiente   |
| Puntos               | `puntos`                   | Pendiente   |
| Metas                | `metas`                    | Pendiente   |
| Anuncios             | `anuncios`                 | Pendiente   |
| Marquesina           | `marquesina`               | Pendiente   |
| Actividades           | `actividades`              | Pendiente   |
| Actividad registros  | `actividad-registros`      | Pendiente   |
| Sincronizaciones     | `sincronizaciones`         | Pendiente   |
| Configuracion        | `configuracion`            | Pendiente   |

## Reglas

- El controlador no accede a Supabase: delega en el servicio.
- El repositorio es el unico que conoce las tablas y sus columnas.
- Los DTO usan `class-validator` y se validan con el `ValidationPipe` global.
- Cada entidad corresponde a una tabla con `id`, `empresa_id`, `creado_en` y
  `actualizado_en`.
