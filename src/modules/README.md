# Modulos de dominio

Cada area funcional de SIMON se implementa aqui como un **modulo NestJS**
independiente.

## Convencion

```
src/modules/<modulo>/
├── <modulo>.module.ts        Modulo NestJS
├── <modulo>.controller.ts    Endpoints HTTP y decoradores OpenAPI
├── <modulo>.service.ts       Logica de negocio
├── <modulo>.repository.ts    Acceso a datos a traves de DatabaseModule
└── <modulo>.dto.ts           Contratos de entrada/salida (class-validator)
```

## Modulos implementados (Parte 2)

| Modulo        | Tareas | Responsabilidad                                                                 |
| ------------- | ------ | ------------------------------------------------------------------------------- |
| `vistas`      | T05    | API calculada para las 6 vistas de la TV, sincronizacion y marquesina dinamica. |
| `ordenes`     | T06    | Ordenes de pantalla (`anterior`, `siguiente`, `pausa`, `play`, `ir_a`) y pausa automatica configurable. |
| `actividades` | T07    | Actividades internas, maquina de estados y bitacora obligatoria por cambio.     |
| `puntos`      | T09    | Reglas configurables de puntos, calculo mensual y trazabilidad de origen.       |

## Reglas

- El controlador no accede a Supabase ni al almacen directamente: delega en el servicio.
- El repositorio es el unico que conoce las tablas y sus columnas.
- Los DTO usan `class-validator` y se validan con el `ValidationPipe` global.
- Ningun umbral de horario, tolerancia, pausa o puntaje se quema en el codigo: se consulta desde `configuracion` y `reglas_puntos`.
