# Migraciones de Supabase

Las migraciones de este directorio se generan en la etapa de modelo de datos,
cuando el modelo (tablas, columnas, relaciones y politicas RLS) este definido.

Convencion de nombres:

```
<timestamp>_<descripcion_corta>.sql
```

Ejemplo:

```
20260101000000_create_personas.sql
```

Reglas:

- Una migracion por archivo, en orden cronologico.
- Los archivos nunca se editan una vez aplicados; se agrega una migracion nueva.
- La CLI se ejecuta con `supabase db diff` / `supabase migration new`.
