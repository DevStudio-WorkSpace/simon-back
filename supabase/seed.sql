-- ============================================================
-- SIMON · T03 · Datos de prueba iniciales (supabase db reset)
-- Todos los nombres son ficticios.
-- Incluye:
--   - 10 personas ficticias
--   - 1 pantalla (TV-SALA-01), 6 vistas, estado inicial y 2 dispositivos
--   - Parametros en `configuracion` y 4 `reglas_puntos` provisionales
--   - 9 servicios visibles de hoy (todos los estados y 2 urgentes) + cerrado y anulado
--   - Marcaciones de 10 personas durante 3 semanas con tardanzas y 1 falta
--   - Notas de 3 actividades de capacitacion
--   - Puntos del mes actual y del mes anterior con su origen
--   - Meta comercial del mes, 1 anuncio vigente y 5 mensajes de marquesina
--   - 4 actividades internas con bitacora + 1 disponible para tomar
-- ============================================================

-- 1. Personas (10 ficticias)
insert into public.personas (id, empresa_id, nombre_mostrar, rol, activo, rptech_id, sinot_id, nombre_en_notas)
values
  ('30000000-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'Mateo Quispe', 'tecnico', true, 'RPT-101', 'SIN-101', 'Mateo Quispe'),
  ('30000000-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', 'Valeria Rojas', 'tecnico', true, 'RPT-102', 'SIN-102', 'Valeria Rojas'),
  ('30000000-0000-4000-8000-000000000003', '11111111-1111-4111-8111-111111111111', 'Lucas Paredes', 'tecnico', true, 'RPT-103', 'SIN-103', 'Lucas Paredes'),
  ('30000000-0000-4000-8000-000000000004', '11111111-1111-4111-8111-111111111111', 'Camila Vargas', 'tecnico', true, 'RPT-104', 'SIN-104', 'Camila Vargas'),
  ('30000000-0000-4000-8000-000000000005', '11111111-1111-4111-8111-111111111111', 'Diego Salazar', 'tecnico', true, 'RPT-105', 'SIN-105', 'Diego Salazar'),
  ('30000000-0000-4000-8000-000000000006', '11111111-1111-4111-8111-111111111111', 'Sofía Mendoza', 'tecnico', true, 'RPT-106', 'SIN-106', 'Sofía Mendoza'),
  ('30000000-0000-4000-8000-000000000007', '11111111-1111-4111-8111-111111111111', 'Nicolás Castro', 'tecnico', true, 'RPT-107', 'SIN-107', 'Nicolás Castro'),
  ('30000000-0000-4000-8000-000000000008', '11111111-1111-4111-8111-111111111111', 'Lucía Herrera', 'tecnico', true, 'RPT-108', 'SIN-108', 'Lucía Herrera'),
  ('30000000-0000-4000-8000-000000000009', '11111111-1111-4111-8111-111111111111', 'Sebastián Flores', 'coordinacion', true, 'RPT-109', 'SIN-109', 'Sebastián Flores'),
  ('30000000-0000-4000-8000-000000000010', '11111111-1111-4111-8111-111111111111', 'Elena Medina', 'administrativo', true, 'RPT-110', 'SIN-110', 'Elena Medina')
on conflict (id) do nothing;

-- 2. Pantalla, vistas, estado y dispositivos
insert into public.pantallas (id, empresa_id, codigo, nombre, ubicacion, activa)
values ('20000000-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'TV-SALA-01', 'Televisor Sala Soporte Técnico', 'Sala principal de Soporte Técnico', true)
on conflict (id) do nothing;

insert into public.pantallas_vistas (id, empresa_id, pantalla_id, tipo, "orden", segundos, activa)
values
  ('22000000-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', '20000000-0000-4000-8000-000000000001', 'servicios', 1, 10, true),
  ('22000000-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', '20000000-0000-4000-8000-000000000001', 'puntualidad', 2, 10, true),
  ('22000000-0000-4000-8000-000000000003', '11111111-1111-4111-8111-111111111111', '20000000-0000-4000-8000-000000000001', 'ranking', 3, 10, true),
  ('22000000-0000-4000-8000-000000000004', '11111111-1111-4111-8111-111111111111', '20000000-0000-4000-8000-000000000001', 'meta', 4, 10, true),
  ('22000000-0000-4000-8000-000000000005', '11111111-1111-4111-8111-111111111111', '20000000-0000-4000-8000-000000000001', 'anuncio', 5, 10, true),
  ('22000000-0000-4000-8000-000000000006', '11111111-1111-4111-8111-111111111111', '20000000-0000-4000-8000-000000000001', 'actividades', 6, 10, true)
on conflict (id) do nothing;

insert into public.pantallas_estado (id, empresa_id, pantalla_id, vista_actual, en_pausa, pausa_hasta)
values ('23000000-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', '20000000-0000-4000-8000-000000000001', 'servicios', false, null)
on conflict (id) do nothing;

insert into public.dispositivos (id, empresa_id, pantalla_id, codigo_hash, activo)
values
  ('21000000-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', '20000000-0000-4000-8000-000000000001', '0795a801ca709d5e5639a738ce99a342dddb8fcdf7a49f65ae569d3b52a054c2', true),
  ('21000000-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', '20000000-0000-4000-8000-000000000001', 'bbd46dd763d6da1a100ed9b954b60d280ca73be9cbc3d2db1d00c2c84bfa97fd', true)
on conflict (id) do nothing;

-- 3. Configuracion y reglas de puntos
insert into public.configuracion (id, empresa_id, clave, valor)
values
  ('24000000-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'hora_entrada', '09:00'),
  ('24000000-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', 'tolerancia', '5'),
  ('24000000-0000-4000-8000-000000000003', '11111111-1111-4111-8111-111111111111', 'segundos_por_defecto', '10'),
  ('24000000-0000-4000-8000-000000000004', '11111111-1111-4111-8111-111111111111', 'minutos_pausa', '10'),
  ('24000000-0000-4000-8000-000000000005', '11111111-1111-4111-8111-111111111111', 'nota_minima_capacitacion', '16')
on conflict (id) do nothing;

insert into public.reglas_puntos (id, empresa_id, componente, evento, puntos, provisional, vigente_desde, vigente_hasta)
values
  ('40000000-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'puntualidad', 'dia_puntual', 10, true, '2026-01-01', null),
  ('40000000-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', 'asistencia', 'dia_sin_falta', 5, true, '2026-01-01', null),
  ('40000000-0000-4000-8000-000000000003', '11111111-1111-4111-8111-111111111111', 'capacitacion', 'examen_aprobado_16', 50, true, '2026-01-01', null),
  ('40000000-0000-4000-8000-000000000004', '11111111-1111-4111-8111-111111111111', 'servicios', 'servicio_cerrado_sin_reapertura', 20, true, '2026-01-01', null)
on conflict (id) do nothing;

-- 4. Servicios del dia (9 visibles con todos los estados y 2 urgentes + cerrado y anulado) + historico cerrado
insert into public.servicios_copia (id, empresa_id, numero_orden, fecha, hora, prioridad, persona_id, cliente, modalidad, tipo_servicio, linea_maquina, estado, motivo_espera, posventa_pendiente)
values
  ('60000000-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'OS-0201', current_date, '09:15', 'Urgente', '30000000-0000-4000-8000-000000000001', 'Textiles Andinos', 'visita', 'Diagnóstico de cabezal detenido', 'Sublimación', 'Atendiendo', null, false),
  ('60000000-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', 'OS-0202', current_date, '09:45', 'Urgente', '30000000-0000-4000-8000-000000000002', 'Imprenta Sol', 'visita', 'Falla eléctrica en carro principal', 'DTF UV', 'Atendiendo', null, false),
  ('60000000-0000-4000-8000-000000000003', '11111111-1111-4111-8111-111111111111', 'OS-0203', current_date, '09:00', 'Programado', '30000000-0000-4000-8000-000000000003', 'Gráfica Norte', 'visita', 'Cambio de bomba de tinta', 'Secadora', 'Espera', 'Espera repuesto', true),
  ('60000000-0000-4000-8000-000000000004', '11111111-1111-4111-8111-111111111111', 'OS-0204', current_date, '10:30', 'Programado', '30000000-0000-4000-8000-000000000004', 'Estampados Pacífico', 'visita', 'Mantenimiento preventivo', 'DTF', 'Programado', null, false),
  ('60000000-0000-4000-8000-000000000005', '11111111-1111-4111-8111-111111111111', 'OS-0205', current_date, '11:15', 'Programado', '30000000-0000-4000-8000-000000000005', 'Confecciones Luna', 'taller', 'Calibración de perfiles ICC', 'DTF UV', 'Programado', null, true),
  ('60000000-0000-4000-8000-000000000006', '11111111-1111-4111-8111-111111111111', 'OS-0206', current_date, '12:00', 'Programado', '30000000-0000-4000-8000-000000000006', 'Bordados Horizonte', 'remoto', 'Configuración de software RIP', 'Sublimación', 'Programado', null, false),
  ('60000000-0000-4000-8000-000000000007', '11111111-1111-4111-8111-111111111111', 'OS-0207', current_date, '14:30', 'Programado', '30000000-0000-4000-8000-000000000007', 'Diseño Prisma', 'visita', 'Capacitación al operador', 'DTF', 'Programado', null, false),
  ('60000000-0000-4000-8000-000000000008', '11111111-1111-4111-8111-111111111111', 'OS-0208', current_date, '15:30', 'Programado', null, 'Publicidad Cumbre', 'visita', 'Instalación de capping station', 'Sublimación', 'Sin técnico', null, false),
  ('60000000-0000-4000-8000-000000000009', '11111111-1111-4111-8111-111111111111', 'OS-0209', current_date, '08:30', 'Programado', '30000000-0000-4000-8000-000000000008', 'Taller Creativo Sur', 'remoto', 'Actualización de firmware', 'Sublimación', 'Terminado', null, true),
  ('60000000-0000-4000-8000-000000000010', '11111111-1111-4111-8111-111111111111', 'OS-0210', current_date, '08:00', 'Programado', '30000000-0000-4000-8000-000000000001', 'Editorial Brisa', 'remoto', 'Revisión de cabezales cerrada', 'DTF', 'Cerrado', null, false),
  ('60000000-0000-4000-8000-000000000011', '11111111-1111-4111-8111-111111111111', 'OS-0211', current_date, '16:30', 'Programado', '30000000-0000-4000-8000-000000000002', 'Artes Gráficas Surco', 'visita', 'Inspección cancelada por cliente', 'DTF', 'Anulado', null, false),
  ('60000000-0000-4000-8000-000000000016', '11111111-1111-4111-8111-111111111111', 'OS-0140', (date_trunc('month', current_date) - interval '15 days')::date, '09:30', 'Programado', '30000000-0000-4000-8000-000000000001', 'Textiles Andinos', 'visita', 'Limpieza ultrasónica', 'Sublimación', 'Cerrado', null, false),
  ('60000000-0000-4000-8000-000000000017', '11111111-1111-4111-8111-111111111111', 'OS-0141', (date_trunc('month', current_date) - interval '12 days')::date, '11:00', 'Programado', '30000000-0000-4000-8000-000000000003', 'Gráfica Norte', 'visita', 'Reemplazo de encoder', 'DTF', 'Cerrado', null, false)
on conflict (id) do nothing;

-- 5. Marcaciones de 10 personas durante 3 semanas (con tardanzas y 1 falta)
insert into public.marcaciones_copia (empresa_id, persona_id, fecha, hora_entrada, estado, minutos_tardanza)
select
  '11111111-1111-4111-8111-111111111111'::uuid,
  p.id,
  d.fecha,
  case
    when d.offset_dias = -7 and p.sinot_id = 'SIN-107' then null
    when d.offset_dias = 0 and p.sinot_id = 'SIN-108' then '09:05'::time
    when d.offset_dias = 0 and p.sinot_id = 'SIN-109' then '09:06'::time
    when d.offset_dias = 0 and p.sinot_id = 'SIN-110' then '09:19'::time
    when d.offset_dias in (-14, -6) and p.sinot_id = 'SIN-103' then '09:12'::time
    when d.offset_dias in (-13, -5) and p.sinot_id = 'SIN-105' then '09:15'::time
    when d.offset_dias in (-12) and p.sinot_id = 'SIN-106' then '09:11'::time
    else ('08:' || lpad((42 + (row_number() over (partition by d.fecha order by p.sinot_id)))::text, 2, '0'))::time
  end as hora_entrada,
  case
    when d.offset_dias = -7 and p.sinot_id = 'SIN-107' then 'falta'
    when d.offset_dias = 0 and p.sinot_id in ('SIN-109', 'SIN-110') then 'tardanza'
    when d.offset_dias in (-14, -6) and p.sinot_id = 'SIN-103' then 'tardanza'
    when d.offset_dias in (-13, -5) and p.sinot_id = 'SIN-105' then 'tardanza'
    when d.offset_dias in (-12) and p.sinot_id = 'SIN-106' then 'tardanza'
    else 'a_tiempo'
  end as estado,
  case
    when d.offset_dias = -7 and p.sinot_id = 'SIN-107' then null
    when d.offset_dias = 0 and p.sinot_id = 'SIN-109' then 6
    when d.offset_dias = 0 and p.sinot_id = 'SIN-110' then 19
    when d.offset_dias in (-14, -6) and p.sinot_id = 'SIN-103' then 12
    when d.offset_dias in (-13, -5) and p.sinot_id = 'SIN-105' then 15
    when d.offset_dias in (-12) and p.sinot_id = 'SIN-106' then 11
    else null
  end as minutos_tardanza
from public.personas p
cross join (
  select (current_date + s.off)::date as fecha, s.off as offset_dias
  from (values (-14), (-13), (-12), (-11), (-10), (-7), (-6), (-5), (-4), (-3), (0)) as s(off)
) d
where p.empresa_id = '11111111-1111-4111-8111-111111111111'
on conflict do nothing;

-- 6. Notas de 3 actividades de capacitacion
insert into public.notas_copia (id, empresa_id, persona_id, actividad, fecha, nota)
values
  ('70000000-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', '30000000-0000-4000-8000-000000000001', 'Diagnóstico eléctrico Nivel 1', date_trunc('month', current_date)::date + 3, '19'),
  ('70000000-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', '30000000-0000-4000-8000-000000000001', 'Calibración de color y perfiles ICC', date_trunc('month', current_date)::date + 8, '18'),
  ('70000000-0000-4000-8000-000000000003', '11111111-1111-4111-8111-111111111111', '30000000-0000-4000-8000-000000000002', 'Diagnóstico eléctrico Nivel 1', date_trunc('month', current_date)::date + 3, '18'),
  ('70000000-0000-4000-8000-000000000004', '11111111-1111-4111-8111-111111111111', '30000000-0000-4000-8000-000000000002', 'Calibración de color y perfiles ICC', date_trunc('month', current_date)::date + 8, '17'),
  ('70000000-0000-4000-8000-000000000005', '11111111-1111-4111-8111-111111111111', '30000000-0000-4000-8000-000000000002', 'Mantenimiento preventivo de cabezales', date_trunc('month', current_date)::date + 12, '16'),
  ('70000000-0000-4000-8000-000000000006', '11111111-1111-4111-8111-111111111111', '30000000-0000-4000-8000-000000000003', 'Diagnóstico eléctrico Nivel 1', date_trunc('month', current_date)::date + 3, '17'),
  ('70000000-0000-4000-8000-000000000007', '11111111-1111-4111-8111-111111111111', '30000000-0000-4000-8000-000000000004', 'Mantenimiento preventivo de cabezales', date_trunc('month', current_date)::date + 12, '14'),
  ('70000000-0000-4000-8000-000000000008', '11111111-1111-4111-8111-111111111111', '30000000-0000-4000-8000-000000000001', 'Mantenimiento preventivo de cabezales', (date_trunc('month', current_date) - interval '14 days')::date, '17')
on conflict (id) do nothing;

-- 7. Puntos del mes actual y del mes anterior con origen
insert into public.puntos (empresa_id, persona_id, regla_id, puntos, origen_tipo, origen_id, fecha)
select
  m.empresa_id,
  m.persona_id,
  '40000000-0000-4000-8000-000000000001'::uuid,
  10,
  'marcacion_puntual',
  m.id,
  m.fecha
from public.marcaciones_copia m
where m.persona_id is not null and m.estado = 'a_tiempo';

insert into public.puntos (empresa_id, persona_id, regla_id, puntos, origen_tipo, origen_id, fecha)
select
  m.empresa_id,
  m.persona_id,
  '40000000-0000-4000-8000-000000000002'::uuid,
  5,
  'asistencia_sin_falta',
  m.id,
  m.fecha
from public.marcaciones_copia m
where m.persona_id is not null and m.estado <> 'falta';

insert into public.puntos (empresa_id, persona_id, regla_id, puntos, origen_tipo, origen_id, fecha)
select
  n.empresa_id,
  n.persona_id,
  '40000000-0000-4000-8000-000000000003'::uuid,
  50,
  'examen_capacitacion',
  n.id,
  n.fecha
from public.notas_copia n
where n.persona_id is not null and n.nota::numeric >= 16;

insert into public.puntos (empresa_id, persona_id, regla_id, puntos, origen_tipo, origen_id, fecha)
select
  s.empresa_id,
  s.persona_id,
  '40000000-0000-4000-8000-000000000004'::uuid,
  20,
  'servicio_cerrado',
  s.id,
  s.fecha
from public.servicios_copia s
where s.persona_id is not null and s.estado = 'Cerrado';

-- 8. Meta comercial, anuncio y 5 mensajes de marquesina
insert into public.metas (id, empresa_id, mes, porcentaje)
values ('25000000-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', date_trunc('month', current_date)::date, 68.00)
on conflict (id) do nothing;

insert into public.anuncios (id, empresa_id, titulo, descripcion, fecha_hora, responsables, inicio, fin)
values (
  '26000000-0000-4000-8000-000000000001',
  '11111111-1111-4111-8111-111111111111',
  'Evaluación práctica de calibración UV',
  'Revisión de cabezales, conexión del sistema de tinta y perfilación en sala principal.',
  current_date + time '10:00',
  'Mateo Quispe, Valeria Rojas, Sebastián Flores',
  now() - interval '6 hours',
  now() + interval '36 hours'
)
on conflict (id) do nothing;

insert into public.marquesina (id, empresa_id, tipo, texto, origen, inicio, fin, activa)
values
  ('80000000-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'urgente', 'OS-0201 · Textiles Andinos · Diagnóstico de cabezal detenido · Mateo Quispe atendiendo', 'automatico', now() - interval '6 hours', now() + interval '36 hours', true),
  ('80000000-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', 'alerta', 'OS-0208 · Publicidad Cumbre · 15:30 sin técnico asignado', 'automatico', now() - interval '6 hours', now() + interval '36 hours', true),
  ('80000000-0000-4000-8000-000000000003', '11111111-1111-4111-8111-111111111111', 'anuncio', '10:00 Evaluación práctica de calibración UV en sala principal', 'manual', now() - interval '6 hours', now() + interval '36 hours', true),
  ('80000000-0000-4000-8000-000000000004', '11111111-1111-4111-8111-111111111111', 'por_mejorar', 'Recordar confirmar cierre de seguimiento posventa antes de las 17:00', 'manual', now() - interval '6 hours', now() + interval '36 hours', true),
  ('80000000-0000-4000-8000-000000000005', '11111111-1111-4111-8111-111111111111', 'logro', 'Hito plata superado en la meta comercial del mes', 'manual', now() - interval '6 hours', now() + interval '36 hours', true)
on conflict (id) do nothing;

-- 9. Actividades internas (4 en distintos estados + 1 disponible para tomar) y bitacora
insert into public.actividades (id, empresa_id, titulo, responsable_id, estado, siguiente_paso, condicion_para_tomar, creada_por)
values
  ('50000000-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'Completar maletín de herramientas 2', '30000000-0000-4000-8000-000000000001', 'pausada_por_servicio', 'Al quedar disponible: reponer dos puntas hexagonales.', null, '30000000-0000-4000-8000-000000000009'),
  ('50000000-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', 'Actualizar guía de instalación DTF', '30000000-0000-4000-8000-000000000002', 'en_curso', 'Agregar diagrama de purga inicial.', null, '30000000-0000-4000-8000-000000000009'),
  ('50000000-0000-4000-8000-000000000003', '11111111-1111-4111-8111-111111111111', 'Reparar bomba de vacío de banco', '30000000-0000-4000-8000-000000000005', 'bloqueada', 'Confirmar ingreso de válvula de retención en almacén.', null, '30000000-0000-4000-8000-000000000009'),
  ('50000000-0000-4000-8000-000000000004', '11111111-1111-4111-8111-111111111111', 'Clasificar lote de repuestos UV', '30000000-0000-4000-8000-000000000004', 'lista_para_revision', 'Coordinación: validar conteo físico.', null, '30000000-0000-4000-8000-000000000009'),
  ('50000000-0000-4000-8000-000000000005', '11111111-1111-4111-8111-111111111111', 'Revisar stock de insumos del taller', null, 'asignada', 'Verificar tintas de prueba y paños limpiadores.', 'Técnico Nivel 1 con autorización de coordinación', '30000000-0000-4000-8000-000000000009')
on conflict (id) do nothing;

insert into public.actividad_registros (id, empresa_id, actividad_id, autor_id, accion, que_hizo, pendiente, motivo, siguiente_paso, creado_en)
values
  ('51000000-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', '50000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', 'inicio', 'Inició revisión e inventario completo del maletín 2.', 'Verificar estado de llaves y puntas.', null, 'Completar conteo de puntas.', now() - interval '180 minutes'),
  ('51000000-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', '50000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', 'pausa', 'Terminó inventario físico; detectó dos puntas desgastadas.', 'Reponer dos puntas hexagonales.', 'Salida a atención urgente OS-0201.', 'Al quedar disponible: reponer dos puntas hexagonales.', now() - interval '110 minutes'),
  ('51000000-0000-4000-8000-000000000003', '11111111-1111-4111-8111-111111111111', '50000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000002', 'inicio', 'Estructuró los pasos de conexión del sistema de tinta.', 'Diagrama de purga inicial.', null, 'Agregar diagrama de purga inicial.', now() - interval '140 minutes'),
  ('51000000-0000-4000-8000-000000000004', '11111111-1111-4111-8111-111111111111', '50000000-0000-4000-8000-000000000003', '30000000-0000-4000-8000-000000000005', 'inicio', 'Desarmó bomba de vacío de prueba y limpió cámara interna.', 'Reemplazar válvula de retención.', null, 'Solicitar válvula en almacén.', now() - interval '130 minutes'),
  ('51000000-0000-4000-8000-000000000005', '11111111-1111-4111-8111-111111111111', '50000000-0000-4000-8000-000000000003', '30000000-0000-4000-8000-000000000005', 'bloqueo', 'Verificó stock físico junto a almacén.', 'Montaje de válvula nueva y prueba de presión.', 'Sin stock de válvula de retención de 6 mm.', 'Confirmar ingreso de válvula de retención en almacén.', now() - interval '95 minutes'),
  ('51000000-0000-4000-8000-000000000006', '11111111-1111-4111-8111-111111111111', '50000000-0000-4000-8000-000000000004', '30000000-0000-4000-8000-000000000004', 'inicio', 'Separó filtros, dampers y mangueras UV por modelo.', 'Etiquetado de bandejas.', null, 'Etiquetar bandejas y registrar cantidades.', now() - interval '160 minutes'),
  ('51000000-0000-4000-8000-000000000007', '11111111-1111-4111-8111-111111111111', '50000000-0000-4000-8000-000000000004', '30000000-0000-4000-8000-000000000004', 'entrega', 'Completó etiquetado y dejó planilla de conteo lista.', 'Revisión final de coordinación.', null, 'Coordinación: validar conteo físico.', now() - interval '45 minutes')
on conflict (id) do nothing;

-- 10. Sincronizaciones iniciales
insert into public.sincronizaciones (id, empresa_id, fuente, inicio, fin, resultado, filas, error)
values
  ('90000000-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'rp-tech', now(), now(), 'exitosa', 13, null),
  ('90000000-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', 'sinot', now(), now(), 'exitosa', 110, null),
  ('90000000-0000-4000-8000-000000000003', '11111111-1111-4111-8111-111111111111', 'notas-sheet', now(), now(), 'exitosa', 8, null)
on conflict (id) do nothing;
