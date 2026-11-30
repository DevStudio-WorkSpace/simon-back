import baseSeed from './data/base.json';
import personasSeed from './data/personas.json';
import serviciosSeed from './data/servicios.json';
import marcacionesSeed from './data/marcaciones.json';
import notasSeed from './data/notas.json';
import marquesinaSeed from './data/marquesina.json';
import actividadesSeed from './data/actividades.json';
import {
  AccionBitacoraDb,
  ActividadRegistroRow,
  ActividadRow,
  AnuncioRow,
  ComponentePuntosDb,
  ConfiguracionRow,
  DispositivoRow,
  EstadoActividadDb,
  EstadoServicioDb,
  MarquesinaRow,
  MarcacionCopiaRow,
  MetaRow,
  NotaCopiaRow,
  OrigenMarquesinaDb,
  PantallaEstadoRow,
  PantallaRow,
  PantallaVistaRow,
  PersonaRow,
  PrioridadServicioDb,
  ReglaPuntosRow,
  RolPersona,
  ServicioCopiaRow,
  SimonDataset,
  SincronizacionRow,
  TipoMarquesinaDb,
  TipoVista,
} from '../database/database.types';
import {
  evaluateAttendance,
  resolvePunctualityThreshold,
} from '../common/utils/time-punctuality.util';
import {
  calculatePointsFromFacts,
  deterministicUuid,
} from '../common/utils/points-calculator.util';

function formatDateUtc(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addDaysUtc(base: Date, days: number): Date {
  const copy = new Date(
    Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate()),
  );
  copy.setUTCDate(copy.getUTCDate() + days);
  return copy;
}

function mondayOfUtcWeek(base: Date): Date {
  const day = base.getUTCDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;
  return addDaysUtc(base, diffToMonday);
}

function dateInOffsetMonth(
  base: Date,
  monthOffset: number,
  dayOfMonth: number,
): string {
  const targetMonthStart = new Date(
    Date.UTC(base.getUTCFullYear(), base.getUTCMonth() + monthOffset, 1),
  );
  const maxDaysInMonth = new Date(
    Date.UTC(
      targetMonthStart.getUTCFullYear(),
      targetMonthStart.getUTCMonth() + 1,
      0,
    ),
  ).getUTCDate();
  const safeDay = Math.max(1, Math.min(dayOfMonth, maxDaysInMonth));
  targetMonthStart.setUTCDate(safeDay);
  return formatDateUtc(targetMonthStart);
}

/**
 * Construye el conjunto completo de datos de prueba (T03) relativo a la fecha
 * de referencia para que las vistas del dia y del mes tengan datos vigentes.
 */
export function buildSeedDataset(referenceDate = new Date()): SimonDataset {
  const nowIso = referenceDate.toISOString();
  const empresaId = baseSeed.empresaId;
  const todayUtc = new Date(
    Date.UTC(
      referenceDate.getUTCFullYear(),
      referenceDate.getUTCMonth(),
      referenceDate.getUTCDate(),
    ),
  );
  const todayStr = formatDateUtc(todayUtc);
  const mondayThisWeek = mondayOfUtcWeek(todayUtc);

  const personas: PersonaRow[] = personasSeed.map((p) => ({
    id: p.id,
    empresa_id: empresaId,
    nombre_mostrar: p.nombre_mostrar,
    rol: p.rol as RolPersona,
    activo: p.activo,
    rptech_id: p.rptech_id,
    sinot_id: p.sinot_id,
    nombre_en_notas: p.nombre_en_notas,
    creado_en: nowIso,
    actualizado_en: nowIso,
  }));

  const pantalla: PantallaRow = {
    id: baseSeed.pantalla.id,
    empresa_id: empresaId,
    codigo: baseSeed.pantalla.codigo,
    nombre: baseSeed.pantalla.nombre,
    ubicacion: baseSeed.pantalla.ubicacion,
    activa: baseSeed.pantalla.activa,
    creado_en: nowIso,
    actualizado_en: nowIso,
  };

  const pantallasVistas: PantallaVistaRow[] = baseSeed.vistas.map((v) => ({
    id: v.id,
    empresa_id: empresaId,
    pantalla_id: pantalla.id,
    tipo: v.tipo as TipoVista,
    orden: v.orden,
    segundos: v.segundos,
    activa: v.activa,
    creado_en: nowIso,
    actualizado_en: nowIso,
  }));

  const pantallasEstado: PantallaEstadoRow[] = [
    {
      id: baseSeed.estadoInicial.id,
      empresa_id: empresaId,
      pantalla_id: pantalla.id,
      vista_actual: baseSeed.estadoInicial.vista_actual as TipoVista,
      en_pausa: baseSeed.estadoInicial.en_pausa,
      pausa_hasta: baseSeed.estadoInicial.pausa_hasta,
      creado_en: nowIso,
      actualizado_en: nowIso,
    },
  ];

  const dispositivos: DispositivoRow[] = baseSeed.dispositivos.map((d) => ({
    id: d.id,
    empresa_id: empresaId,
    pantalla_id: pantalla.id,
    codigo_hash: d.codigo_hash,
    activo: d.activo,
    ultimo_uso: null,
    creado_en: nowIso,
    actualizado_en: nowIso,
  }));

  const configuracion: ConfiguracionRow[] = baseSeed.configuracion.map((c) => ({
    id: c.id,
    empresa_id: empresaId,
    clave: c.clave,
    valor: c.valor,
    creado_en: nowIso,
    actualizado_en: nowIso,
  }));

  const threshold = resolvePunctualityThreshold(configuracion);

  const serviciosCopia: ServicioCopiaRow[] = serviciosSeed.map((s) => {
    const fecha =
      typeof s.dias_offset === 'number'
        ? formatDateUtc(addDaysUtc(todayUtc, s.dias_offset))
        : dateInOffsetMonth(todayUtc, s.mes_offset ?? 0, s.dia_mes ?? 1);

    return {
      id: s.id,
      empresa_id: empresaId,
      numero_orden: s.numero_orden,
      fecha,
      hora: s.hora,
      prioridad: s.prioridad as PrioridadServicioDb,
      persona_id: s.persona_id,
      cliente: s.cliente,
      modalidad: s.modalidad,
      tipo_servicio: s.tipo_servicio,
      linea_maquina: s.linea_maquina,
      estado: s.estado as EstadoServicioDb,
      motivo_espera: s.motivo_espera,
      posventa_pendiente: s.posventa_pendiente,
      sincronizado_en: nowIso,
      creado_en: nowIso,
      actualizado_en: nowIso,
    };
  });

  const marcacionesCopia: MarcacionCopiaRow[] = [];

  for (const semana of marcacionesSeed.semanas) {
    for (const dia of semana.dias) {
      const fecha =
        semana.semana_offset === 0 && dia.dia_idx === 0
          ? todayStr
          : formatDateUtc(
              addDaysUtc(
                mondayThisWeek,
                semana.semana_offset * 7 + dia.dia_idx,
              ),
            );

      for (const [personaId, horaRaw] of Object.entries(dia.llegadas)) {
        const horaEntrada = typeof horaRaw === 'string' ? horaRaw : null;
        const evaluated = evaluateAttendance(horaEntrada, threshold);

        marcacionesCopia.push({
          id: deterministicUuid(`marcacion:${empresaId}:${personaId}:${fecha}`),
          empresa_id: empresaId,
          persona_id: personaId,
          fecha,
          hora_entrada: horaEntrada,
          estado: evaluated.estado,
          minutos_tardanza: evaluated.minutosTardanza,
          sincronizado_en: nowIso,
          creado_en: nowIso,
          actualizado_en: nowIso,
        });
      }
    }
  }

  for (const prevDia of marcacionesSeed.mesAnterior) {
    const fecha = dateInOffsetMonth(todayUtc, -1, prevDia.dia_mes);
    const existingKeys = new Set(
      marcacionesCopia.map((m) => `${m.persona_id}:${m.fecha}`),
    );

    for (const [personaId, horaRaw] of Object.entries(prevDia.llegadas)) {
      if (existingKeys.has(`${personaId}:${fecha}`)) {
        continue;
      }
      const evaluated = evaluateAttendance(horaRaw, threshold);
      marcacionesCopia.push({
        id: deterministicUuid(`marcacion:${empresaId}:${personaId}:${fecha}`),
        empresa_id: empresaId,
        persona_id: personaId,
        fecha,
        hora_entrada: horaRaw,
        estado: evaluated.estado,
        minutos_tardanza: evaluated.minutosTardanza,
        sincronizado_en: nowIso,
        creado_en: nowIso,
        actualizado_en: nowIso,
      });
    }
  }

  const notasCopia: NotaCopiaRow[] = notasSeed.map((n) => ({
    id: n.id,
    empresa_id: empresaId,
    persona_id: n.persona_id,
    actividad: n.actividad,
    fecha: dateInOffsetMonth(todayUtc, n.mes_offset, n.dia_mes),
    nota: n.nota,
    sincronizado_en: nowIso,
    creado_en: nowIso,
    actualizado_en: nowIso,
  }));

  const reglasPuntos: ReglaPuntosRow[] = baseSeed.reglasPuntos.map((r) => ({
    id: r.id,
    empresa_id: empresaId,
    componente: r.componente as ComponentePuntosDb,
    evento: r.evento,
    puntos: r.puntos,
    provisional: r.provisional,
    vigente_desde: r.vigente_desde,
    vigente_hasta: r.vigente_hasta,
    creado_en: nowIso,
    actualizado_en: nowIso,
  }));

  const puntos = calculatePointsFromFacts({
    empresaId,
    reglas: reglasPuntos,
    configuracion,
    marcaciones: marcacionesCopia,
    notas: notasCopia,
    servicios: serviciosCopia,
    timestampIso: nowIso,
  });

  const metas: MetaRow[] = [
    {
      id: baseSeed.metaActual.id,
      empresa_id: empresaId,
      mes: dateInOffsetMonth(todayUtc, 0, 1),
      porcentaje: baseSeed.metaActual.porcentaje,
      creado_en: nowIso,
      actualizado_en: nowIso,
    },
  ];

  const startOfDayIso = new Date(
    Date.UTC(
      todayUtc.getUTCFullYear(),
      todayUtc.getUTCMonth(),
      todayUtc.getUTCDate(),
      0,
      0,
      0,
    ),
  ).toISOString();
  const endOfNextDayIso = new Date(
    Date.UTC(
      todayUtc.getUTCFullYear(),
      todayUtc.getUTCMonth(),
      todayUtc.getUTCDate() + 2,
      23,
      59,
      59,
    ),
  ).toISOString();
  const eventTimeIso = `${todayStr}T${baseSeed.anuncio.hora_evento}:00.000Z`;

  const anuncios: AnuncioRow[] = [
    {
      id: baseSeed.anuncio.id,
      empresa_id: empresaId,
      titulo: baseSeed.anuncio.titulo,
      descripcion: baseSeed.anuncio.descripcion,
      fecha_hora: eventTimeIso,
      responsables: baseSeed.anuncio.responsables,
      inicio: startOfDayIso,
      fin: endOfNextDayIso,
      creado_en: nowIso,
      actualizado_en: nowIso,
    },
  ];

  const marquesina: MarquesinaRow[] = marquesinaSeed.map((m) => ({
    id: m.id,
    empresa_id: empresaId,
    tipo: m.tipo as TipoMarquesinaDb,
    texto: m.texto,
    origen: m.origen as OrigenMarquesinaDb,
    inicio: startOfDayIso,
    fin: endOfNextDayIso,
    activa: m.activa,
    creado_en: nowIso,
    actualizado_en: nowIso,
  }));

  const actividades: ActividadRow[] = actividadesSeed.actividades.map((a) => ({
    id: a.id,
    empresa_id: empresaId,
    titulo: a.titulo,
    responsable_id: a.responsable_id,
    estado: a.estado as EstadoActividadDb,
    siguiente_paso: a.siguiente_paso,
    condicion_para_tomar: a.condicion_para_tomar,
    creada_por: a.creada_por,
    validada_por: a.validada_por,
    validada_en: null,
    creado_en: nowIso,
    actualizado_en: nowIso,
  }));

  const actividadRegistros: ActividadRegistroRow[] =
    actividadesSeed.registros.map((reg) => {
      const regTime = new Date(
        referenceDate.getTime() - reg.minutos_atras * 60_000,
      ).toISOString();
      return {
        id: reg.id,
        empresa_id: empresaId,
        actividad_id: reg.actividad_id,
        autor_id: reg.autor_id,
        accion: reg.accion as AccionBitacoraDb,
        que_hizo: reg.que_hizo,
        pendiente: reg.pendiente,
        motivo: reg.motivo,
        siguiente_paso: reg.siguiente_paso,
        creado_en: regTime,
        actualizado_en: regTime,
      };
    });

  const sincronizaciones: SincronizacionRow[] = [
    {
      id: '90000000-0000-4000-8000-000000000001',
      empresa_id: empresaId,
      fuente: 'rp-tech',
      inicio: nowIso,
      fin: nowIso,
      resultado: 'exitosa',
      filas: serviciosCopia.length,
      error: null,
      creado_en: nowIso,
      actualizado_en: nowIso,
    },
    {
      id: '90000000-0000-4000-8000-000000000002',
      empresa_id: empresaId,
      fuente: 'sinot',
      inicio: nowIso,
      fin: nowIso,
      resultado: 'exitosa',
      filas: marcacionesCopia.length,
      error: null,
      creado_en: nowIso,
      actualizado_en: nowIso,
    },
    {
      id: '90000000-0000-4000-8000-000000000003',
      empresa_id: empresaId,
      fuente: 'notas-sheet',
      inicio: nowIso,
      fin: nowIso,
      resultado: 'exitosa',
      filas: notasCopia.length,
      error: null,
      creado_en: nowIso,
      actualizado_en: nowIso,
    },
  ];

  return {
    personas,
    pantallas: [pantalla],
    pantallas_vistas: pantallasVistas,
    pantallas_estado: pantallasEstado,
    dispositivos,
    ordenes: [],
    servicios_copia: serviciosCopia,
    marcaciones_copia: marcacionesCopia,
    notas_copia: notasCopia,
    reglas_puntos: reglasPuntos,
    puntos,
    metas,
    anuncios,
    marquesina,
    actividades,
    actividad_registros: actividadRegistros,
    sincronizaciones,
    configuracion,
  };
}
