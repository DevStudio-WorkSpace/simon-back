import { Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { VistasRepository } from './vistas.repository';
import { OrdenesService } from '../ordenes/ordenes.service';
import { PuntosService } from '../puntos/puntos.service';
import {
  ActivityLogEntryView,
  AnnouncementViewData,
  InternalActivitiesViewData,
  MonthlyGoalMilestoneView,
  MonthlyGoalViewData,
  PunctualityViewData,
  RankingContributorView,
  RankingViewData,
  ScreenAllViewData,
  ScreenSyncStatusView,
  ScreenTickerItemView,
  ServiceItemView,
  ServiceModalityView,
  ServiceStateView,
  ServicesViewData,
  UpdateScreenDataDto,
} from './vistas.dto';
import {
  EstadoActividadDb,
  EstadoServicioDb,
  MarquesinaRow,
  PantallaRow,
  ServicioCopiaRow,
  TipoMarquesinaDb,
} from '../../database/database.types';
import {
  evaluateAttendance,
  formatTimeDisplay,
  resolvePunctualityThreshold,
} from '../../common/utils/time-punctuality.util';

const PAGE_SIZE_SERVICIOS = 9;

const MESES_CORTOS = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'sep',
  'oct',
  'nov',
  'dic',
];

const MESES_MINUSCULAS = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

const ESTADO_ACTIVIDAD_LABELS: Record<EstadoActividadDb, string> = {
  asignada: 'Asignada',
  en_curso: 'En curso',
  pausada_por_servicio: 'Pausada por servicio',
  bloqueada: 'Bloqueada',
  lista_para_revision: 'Lista para revisión',
  validada: 'Validada',
};

function formatDateUtc(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

// "Hoy" en Lima (UTC-5, sin horario de verano). Las fechas de los servicios
// de RP-TECH son de Lima: con el dia UTC, desde las 19:00 la pantalla pasaba
// al dia siguiente y dejaba de mostrar los servicios de hoy.
const DESFASE_LIMA_MS = 5 * 60 * 60 * 1000;
function hoyLima(ahora: Date): string {
  return formatDateUtc(new Date(ahora.getTime() - DESFASE_LIMA_MS));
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
  const diff = day === 0 ? -6 : 1 - day;
  return addDaysUtc(base, diff);
}

function normalizeModalidad(raw: string | null): ServiceModalityView {
  const normalized = raw?.trim().toLowerCase();
  if (normalized === 'remoto') return 'remoto';
  if (normalized === 'taller') return 'taller';
  return 'visita';
}

function mapServicioEstado(row: ServicioCopiaRow): {
  state: ServiceStateView;
  label: string;
} {
  if (!row.persona_id || row.estado === 'Sin técnico') {
    return { state: 'sin_tecnico', label: 'Sin técnico' };
  }

  const estado: EstadoServicioDb = row.estado;
  switch (estado) {
    case 'Atendiendo':
      return { state: 'atendiendo', label: 'Atendiendo' };
    case 'Espera':
      return {
        state: 'espera_repuesto',
        label: row.motivo_espera?.trim() || 'Espera',
      };
    case 'Terminado':
      return { state: 'terminado', label: 'Terminado' };
    case 'Programado':
    default:
      return { state: 'programado', label: 'Programado' };
  }
}

function prioridadOrdenGrupo(item: ServiceItemView): number {
  if (item.state === 'terminado') return 2;
  if (item.priority === 'urgente') return 0;
  return 1;
}

function tickerPriorityOrder(tipo: TipoMarquesinaDb): number {
  if (tipo === 'urgente') return 0;
  if (tipo === 'alerta') return 1;
  if (tipo === 'anuncio') return 2;
  if (tipo === 'por_mejorar') return 3;
  return 4;
}

@Injectable()
export class VistasService {
  constructor(
    private readonly repository: VistasRepository,
    private readonly ordenesService: OrdenesService,
    private readonly puntosService: PuntosService,
  ) {}

  private async obtenerPantallaActiva(codigo: string): Promise<PantallaRow> {
    const pantalla = await this.repository.buscarPantallaPorCodigo(codigo);
    if (!pantalla || !pantalla.activa) {
      throw new NotFoundException(
        `La pantalla con codigo "${codigo}" no existe o esta inactiva.`,
      );
    }
    return pantalla;
  }

  /**
   * Vista 1/6 Servicios de hoy.
   * Excluye Cerrado y Anulado, marca como `Sin técnico` cualquier servicio sin
   * responsable y entrega el orden ya resuelto (urgentes -> hora -> terminados).
   */
  async obtenerServicios(codigo: string): Promise<ServicesViewData> {
    const pantalla = await this.obtenerPantallaActiva(codigo);
    const todayStr = hoyLima(this.repository.now());

    const [serviciosRaw, personas] = await Promise.all([
      this.repository.listarServicios(pantalla.empresa_id),
      this.repository.listarPersonas(pantalla.empresa_id),
    ]);

    const personaMap = new Map(personas.map((p) => [p.id, p.nombre_mostrar]));

    const noAnuladosNiCerrados = serviciosRaw.filter(
      (s) => s.estado !== 'Anulado' && s.estado !== 'Cerrado',
    );

    const pendingFollowupCount = noAnuladosNiCerrados.filter(
      (s) => s.posventa_pendiente,
    ).length;

    const visiblesHoy = noAnuladosNiCerrados.filter(
      (s) => s.fecha === todayStr,
    );

    const mapped: ServiceItemView[] = visiblesHoy.map((s) => {
      const { state, label } = mapServicioEstado(s);
      const isUrgent = s.prioridad === 'Urgente';
      const sinTecnico = state === 'sin_tecnico';
      const technicianName = sinTecnico
        ? 'Sin técnico'
        : (personaMap.get(s.persona_id!) ?? 'Sin técnico');

      const rawHora = s.hora ? s.hora.slice(0, 5) : '00:00';

      return {
        id: s.id,
        orderNumber: s.numero_orden,
        priority: isUrgent ? 'urgente' : 'programado',
        priorityLabel: isUrgent ? 'Urgente' : 'Programado',
        time: rawHora,
        technicianName,
        clientName: s.cliente ?? 'Cliente',
        modality: normalizeModalidad(s.modalidad),
        serviceDescription: s.tipo_servicio ?? 'Servicio técnico',
        machineModel: s.linea_maquina ?? 'General',
        state,
        stateLabel: label,
        ...(s.motivo_espera ? { waitReason: s.motivo_espera } : {}),
        closed: false,
        cancelled: false,
      };
    });

    const ordered = [...mapped].sort(
      (a, b) =>
        prioridadOrdenGrupo(a) - prioridadOrdenGrupo(b) ||
        a.time.padStart(5, '0').localeCompare(b.time.padStart(5, '0')) ||
        a.orderNumber.localeCompare(b.orderNumber),
    );

    const urgentCount = ordered.filter((i) => i.priority === 'urgente').length;
    const inProgressCount = ordered.filter(
      (i) => i.state === 'atendiendo',
    ).length;
    const unassignedCount = ordered.filter(
      (i) => i.state === 'sin_tecnico',
    ).length;

    return {
      metrics: {
        totalToday: ordered.length,
        urgentCount,
        inProgressCount,
        unassignedCount,
        pendingFollowupCount,
      },
      items: ordered,
      pageSize: PAGE_SIZE_SERVICIOS,
      totalPages: Math.max(1, Math.ceil(ordered.length / PAGE_SIZE_SERVICIOS)),
    };
  }

  /**
   * Vista 2/6 Puntualidad de hoy.
   * Evalua el umbral desde `configuracion` (9:05 a tiempo, 9:06 tardanza por
   * defecto) y omite por completo los nombres de quienes llegaron tarde.
   */
  async obtenerPuntualidad(codigo: string): Promise<PunctualityViewData> {
    const pantalla = await this.obtenerPantallaActiva(codigo);
    const now = this.repository.now();
    const todayUtc = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
    );
    const todayStr = formatDateUtc(todayUtc);

    const [marcaciones, personas, configRows] = await Promise.all([
      this.repository.listarMarcaciones(pantalla.empresa_id),
      this.repository.listarPersonas(pantalla.empresa_id),
      this.repository.listarConfiguracion(pantalla.empresa_id),
    ]);

    const activas = personas.filter((p) => p.activo);
    const personaMap = new Map(activas.map((p) => [p.id, p.nombre_mostrar]));
    const threshold = resolvePunctualityThreshold(configRows);

    const marcacionesEvaluadas = marcaciones
      .filter((m) => m.persona_id !== null && personaMap.has(m.persona_id))
      .map((m) => {
        const ev = evaluateAttendance(m.hora_entrada, threshold);
        return {
          ...m,
          estadoCalculado: ev.estado,
          minutosCalculados: ev.minutosTardanza ?? 0,
        };
      });

    const hoy = marcacionesEvaluadas.filter((m) => m.fecha === todayStr);

    const aTiempoHoy = hoy
      .filter((m) => m.estadoCalculado === 'a_tiempo' && m.hora_entrada)
      .sort((a, b) =>
        (a.hora_entrada ?? '').localeCompare(b.hora_entrada ?? ''),
      );

    const tardanzasHoy = hoy.filter((m) => m.estadoCalculado === 'tardanza');
    const idsTardeHoy = new Set(
      tardanzasHoy.map((m) => m.persona_id).filter(Boolean),
    );

    const onTimeList = aTiempoHoy.map((m, idx) => ({
      position: idx + 1,
      technicianName: personaMap.get(m.persona_id!) ?? 'Técnico',
      arrivalTime: formatTimeDisplay(m.hora_entrada!),
    }));

    const totalTardinessMinutes = tardanzasHoy.reduce(
      (sum, m) => sum + m.minutosCalculados,
      0,
    );

    const mondayCurrent = mondayOfUtcWeek(todayUtc);
    const weeklyTardinessHistory = [-2, -1, 0].map((weekOffset) => {
      const weekStart = addDaysUtc(mondayCurrent, weekOffset * 7);
      const weekEnd = addDaysUtc(weekStart, 6);
      const startStr = formatDateUtc(weekStart);
      const endStr = formatDateUtc(weekEnd);

      const count = marcacionesEvaluadas.filter(
        (m) =>
          m.fecha >= startStr &&
          m.fecha <= endStr &&
          m.estadoCalculado === 'tardanza',
      ).length;

      const label = `${weekStart.getUTCDate()} ${
        MESES_CORTOS[weekStart.getUTCMonth()] ?? ''
      }`;

      return {
        weekLabel: label,
        count,
        ...(weekOffset === 0 ? { isCurrentWeek: true } : {}),
      };
    });

    // Racha activa hasta hoy: excluye a cualquiera que haya llegado tarde hoy para no exponer su nombre en ninguna propiedad.
    let bestStreakName = onTimeList[0]?.technicianName ?? 'Equipo';
    let bestStreakDays = 0;

    for (const persona of activas) {
      if (idsTardeHoy.has(persona.id)) {
        continue;
      }

      const historialPersona = marcacionesEvaluadas
        .filter((m) => m.persona_id === persona.id && m.fecha <= todayStr)
        .sort((a, b) => b.fecha.localeCompare(a.fecha));

      let streak = 0;
      for (const reg of historialPersona) {
        if (reg.estadoCalculado === 'a_tiempo') {
          streak += 1;
        } else {
          break;
        }
      }

      if (streak > bestStreakDays) {
        bestStreakDays = streak;
        bestStreakName = persona.nombre_mostrar;
      }
    }

    return {
      onTimeCount: onTimeList.length,
      totalTeamCount: activas.length,
      tardinessCountToday: tardanzasHoy.length,
      totalTardinessMinutes,
      onTimeList,
      weeklyTardinessHistory,
      anonymousTardinessBadge: tardanzasHoy.length,
      longestStreak: {
        technicianName: bestStreakName,
        consecutiveDays: bestStreakDays,
      },
      improvementNotice: {
        targetTardiness: 0,
        entryTime: threshold.entryTimeLabel,
        toleranceTime: threshold.toleranceTimeLabel,
      },
    };
  }

  /**
   * Vista 3/6 Ranking del mes.
   * Devuelve estrictamente las tres primeras personas para no exponer el ultimo lugar.
   */
  async obtenerRanking(codigo: string): Promise<RankingViewData> {
    const pantalla = await this.obtenerPantallaActiva(codigo);
    const resumen = await this.puntosService.obtenerResumenMensual(
      undefined,
      pantalla.empresa_id,
    );

    const topTres: RankingContributorView[] = resumen.summaries
      .slice(0, 3)
      .map((item, idx) => ({
        position: (idx + 1) as 1 | 2 | 3,
        technicianName: item.technicianName,
        totalPoints: item.totalPoints,
        breakdown: item.breakdown,
        attitudeSubtotal: item.attitudeSubtotal,
        aptitudeSubtotal: item.aptitudeSubtotal,
        dominantFactor: item.dominantFactor,
        growthHighlight: item.growthHighlight,
      }));

    return {
      monthName: resumen.monthName,
      contributors: topTres,
    };
  }

  /**
   * Vista 4/6 Meta del mes (solo porcentajes e hitos, nunca montos en soles).
   */
  async obtenerMeta(codigo: string): Promise<MonthlyGoalViewData> {
    const pantalla = await this.obtenerPantallaActiva(codigo);
    const now = this.repository.now();
    const yearMonth = `${now.getUTCFullYear()}-${String(
      now.getUTCMonth() + 1,
    ).padStart(2, '0')}`;
    const monthName = MESES_MINUSCULAS[now.getUTCMonth()] ?? 'mes actual';

    const metas = await this.repository.listarMetas(pantalla.empresa_id);
    const metaMes =
      metas.find((m) => m.mes.startsWith(yearMonth)) ?? metas[0] ?? null;

    const rawPercentage = metaMes ? Number(metaMes.porcentaje) : 0;
    const progressPercentage = Math.max(
      0,
      Math.min(100, Math.round(rawPercentage * 100) / 100),
    );

    const milestones: MonthlyGoalMilestoneView[] = [
      {
        level: 'bronce',
        label: 'Bronce 25%',
        percentage: 25,
        reached: progressPercentage >= 25,
      },
      {
        level: 'plata',
        label: 'Plata 50%',
        percentage: 50,
        reached: progressPercentage >= 50,
      },
      {
        level: 'oro',
        label: 'Oro 75%',
        percentage: 75,
        reached: progressPercentage >= 75,
      },
      {
        level: 'meta',
        label: 'Meta 100%',
        percentage: 100,
        reached: progressPercentage >= 100,
      },
    ];

    let currentMilestone = 'En camino al hito bronce (25%)';
    let nextMilestone = 'Próximo hito: bronce al 25%';

    if (progressPercentage >= 100) {
      currentMilestone = 'Meta mensual alcanzada';
      nextMilestone = 'Objetivo del 100% completado';
    } else if (progressPercentage >= 75) {
      currentMilestone = 'Hito oro alcanzado';
      nextMilestone = 'Próximo hito: meta al 100%';
    } else if (progressPercentage >= 50) {
      currentMilestone = 'Hito plata alcanzado';
      nextMilestone = 'Próximo hito: oro al 75%';
    } else if (progressPercentage >= 25) {
      currentMilestone = 'Hito bronce alcanzado';
      nextMilestone = 'Próximo hito: plata al 50%';
    }

    return {
      monthName,
      progressPercentage,
      currentMilestone,
      nextMilestone,
      milestones,
    };
  }

  /**
   * Vista 5/6 Anuncios vigentes del dia.
   */
  async obtenerAnuncios(codigo: string): Promise<AnnouncementViewData[]> {
    const pantalla = await this.obtenerPantallaActiva(codigo);
    const now = this.repository.now();
    const todayStr = formatDateUtc(now);

    const anuncios = await this.repository.listarAnuncios(pantalla.empresa_id);
    const vigentes = anuncios.filter((a) => {
      const inicioOk =
        a.inicio === null || new Date(a.inicio).getTime() <= now.getTime();
      const finOk =
        a.fin === null || new Date(a.fin).getTime() >= now.getTime();
      return inicioOk && finOk;
    });

    return vigentes.map((a) => {
      let timeTag = 'Hoy';
      if (a.fecha_hora) {
        const dt = new Date(a.fecha_hora);
        const datePart = formatDateUtc(dt);
        const hh = String(dt.getUTCHours()).padStart(2, '0');
        const mm = String(dt.getUTCMinutes()).padStart(2, '0');
        const dayPrefix =
          datePart === todayStr
            ? 'Hoy'
            : `${dt.getUTCDate()} ${MESES_CORTOS[dt.getUTCMonth()] ?? ''}`;
        timeTag = `${dayPrefix} · ${hh}:${mm}`;
      }

      const guides = (a.responsables ?? '')
        .split(',')
        .map((s) => s.trim())
        .filter((s) => s.length > 0);

      return {
        id: a.id,
        timeTag,
        title: a.titulo,
        description: a.descripcion ?? '',
        responsibleGuides: guides.length > 0 ? guides : ['Coordinación'],
        remainingSeconds: 10,
        startsAt: a.inicio ?? a.creado_en,
        endsAt: a.fin ?? now.toISOString(),
        active: true,
      };
    });
  }

  async obtenerAnuncioProtagonista(
    codigo: string,
  ): Promise<AnnouncementViewData> {
    const vigentes = await this.obtenerAnuncios(codigo);
    if (vigentes.length > 0) {
      return vigentes[0];
    }

    const nowIso = this.repository.now().toISOString();
    return {
      id: 'sin-anuncio',
      timeTag: 'Hoy',
      title: 'Sin anuncios programados',
      description: 'No hay anuncios vigentes en este momento.',
      responsibleGuides: ['Coordinación'],
      startsAt: nowIso,
      endsAt: nowIso,
      active: false,
    };
  }

  /**
   * Vista 6/6 Actividades internas (las validadas salen de la TV).
   */
  async obtenerActividadesVista(
    codigo: string,
  ): Promise<InternalActivitiesViewData> {
    const pantalla = await this.obtenerPantallaActiva(codigo);
    const [actividades, registros, personas] = await Promise.all([
      this.repository.listarActividades(pantalla.empresa_id),
      this.repository.listarRegistrosActividades(pantalla.empresa_id),
      this.repository.listarPersonas(pantalla.empresa_id),
    ]);

    const personaMap = new Map(personas.map((p) => [p.id, p.nombre_mostrar]));

    const activasAsignadas = actividades.filter(
      (a) => a.responsable_id !== null && a.estado !== 'validada',
    );
    const disponible = actividades.find(
      (a) => a.responsable_id === null && a.estado !== 'validada',
    );

    const items = activasAsignadas.map((a) => ({
      id: a.id,
      technicianName: personaMap.get(a.responsable_id!) ?? 'Técnico',
      activityTitle: a.titulo,
      state: a.estado,
      stateLabel: ESTADO_ACTIVIDAD_LABELS[a.estado],
      nextStep: a.siguiente_paso ?? 'Confirmar siguiente paso',
    }));

    const logOrdered: ActivityLogEntryView[] = [...registros]
      .sort((a, b) => a.creado_en.localeCompare(b.creado_en))
      .map((r) => ({
        id: r.id,
        activityId: r.actividad_id,
        authorName: r.autor_id
          ? (personaMap.get(r.autor_id) ?? 'Equipo')
          : 'Equipo',
        action: r.accion,
        whatDidYouDo: r.que_hizo ?? '',
        pending: r.pendiente ?? '',
        ...(r.motivo ? { reason: r.motivo } : {}),
        nextStep: r.siguiente_paso ?? '',
        createdAt: r.creado_en,
      }));

    return {
      title: 'Qué avanzar cuando estás disponible',
      inProgressCount: activasAsignadas.filter((a) => a.estado === 'en_curso')
        .length,
      pausedByServiceCount: activasAsignadas.filter(
        (a) => a.estado === 'pausada_por_servicio',
      ).length,
      readyForReviewCount: activasAsignadas.filter(
        (a) => a.estado === 'lista_para_revision',
      ).length,
      activities: items,
      activityLog: logOrdered,
      availableToTake: disponible
        ? {
            title: disponible.titulo,
            requirement:
              disponible.condicion_para_tomar ??
              'Según nivel y autorización de coordinación',
          }
        : {
            title: 'Sin actividades libres por ahora',
            requirement: 'Consultar con coordinación',
          },
    };
  }

  async obtenerBitacoraPantalla(
    codigo: string,
    actividadId?: string,
  ): Promise<ActivityLogEntryView[]> {
    const vista = await this.obtenerActividadesVista(codigo);
    if (!actividadId) {
      return vista.activityLog;
    }
    return vista.activityLog.filter((item) => item.activityId === actividadId);
  }

  /**
   * Marquesina: mensajes manuales vigentes mas automaticos vivos de servicios
   * urgentes y servicios sin tecnico, con urgentes siempre primero.
   */
  async obtenerMarquesina(codigo: string): Promise<ScreenTickerItemView[]> {
    const pantalla = await this.obtenerPantallaActiva(codigo);
    const now = this.repository.now();
    const todayStr = hoyLima(now);
    const nowIso = now.toISOString();

    const [marquesinaRows, serviciosRaw, personas] = await Promise.all([
      this.repository.listarMarquesina(pantalla.empresa_id),
      this.repository.listarServicios(pantalla.empresa_id),
      this.repository.listarPersonas(pantalla.empresa_id),
    ]);

    const personaMap = new Map(personas.map((p) => [p.id, p.nombre_mostrar]));

    const manualesVigentes: ScreenTickerItemView[] = marquesinaRows
      .filter((m) => {
        if (!m.activa || m.origen !== 'manual') return false;
        const inicioOk =
          m.inicio === null || new Date(m.inicio).getTime() <= now.getTime();
        const finOk =
          m.fin === null || new Date(m.fin).getTime() >= now.getTime();
        return inicioOk && finOk;
      })
      .map((m) => ({
        id: m.id,
        type: m.tipo,
        text: m.texto,
        origin: 'manual',
        startsAt: m.inicio ?? m.creado_en,
        endsAt: m.fin ?? nowIso,
        active: true,
      }));

    const automaticos: ScreenTickerItemView[] = [];
    const serviciosActivosHoy = serviciosRaw.filter(
      (s) =>
        s.fecha === todayStr &&
        s.estado !== 'Cerrado' &&
        s.estado !== 'Anulado' &&
        s.estado !== 'Terminado',
    );

    for (const srv of serviciosActivosHoy) {
      const sinTecnico = !srv.persona_id || srv.estado === 'Sin técnico';

      if (srv.prioridad === 'Urgente') {
        const responsable = sinTecnico
          ? 'Sin técnico'
          : `${personaMap.get(srv.persona_id!) ?? 'Técnico'} ${srv.estado.toLowerCase()}`;
        automaticos.push({
          id: `auto-urgente-${srv.id}`,
          type: 'urgente',
          text: `${srv.numero_orden} · ${srv.cliente ?? 'Cliente'} · ${srv.tipo_servicio ?? 'máquina parada'} · ${responsable}`,
          origin: 'automatico',
          startsAt: nowIso,
          endsAt: nowIso,
          active: true,
        });
      } else if (sinTecnico) {
        const horaCorta = srv.hora ? srv.hora.slice(0, 5) : 'hoy';
        automaticos.push({
          id: `auto-sintecnico-${srv.id}`,
          type: 'alerta',
          text: `${srv.numero_orden} · ${srv.cliente ?? 'Cliente'} · ${horaCorta} sin técnico asignado`,
          origin: 'automatico',
          startsAt: nowIso,
          endsAt: nowIso,
          active: true,
        });
      }
    }

    return [...automaticos, ...manualesVigentes].sort(
      (a, b) => tickerPriorityOrder(a.type) - tickerPriorityOrder(b.type),
    );
  }

  async obtenerEstadoSincronizacion(
    codigo: string,
  ): Promise<ScreenSyncStatusView> {
    const pantalla = await this.obtenerPantallaActiva(codigo);
    const syncs = await this.repository.listarSincronizaciones(
      pantalla.empresa_id,
    );

    const exitosas = syncs
      .filter((s) => s.resultado === 'exitosa')
      .sort((a, b) => (b.fin ?? b.inicio).localeCompare(a.fin ?? a.inicio));

    const fallidas = syncs
      .filter((s) => s.resultado === 'fallida')
      .sort((a, b) => (b.fin ?? b.inicio).localeCompare(a.fin ?? a.inicio));

    const lastDataAt =
      exitosas[0]?.fin ??
      exitosas[0]?.inicio ??
      this.repository.now().toISOString();

    return {
      connection: 'connected',
      lastDataAt,
      ...(fallidas[0]
        ? { lastErrorAt: fallidas[0].fin ?? fallidas[0].inicio }
        : {}),
      retryCount: 0,
    };
  }

  async obtenerDatosCompletosPantalla(
    codigo: string,
  ): Promise<ScreenAllViewData> {
    const [
      screenState,
      services,
      punctuality,
      ranking,
      goal,
      announcements,
      announcement,
      activities,
      tickerItems,
      syncStatus,
    ] = await Promise.all([
      this.ordenesService.obtenerEstadoPantalla(codigo),
      this.obtenerServicios(codigo),
      this.obtenerPuntualidad(codigo),
      this.obtenerRanking(codigo),
      this.obtenerMeta(codigo),
      this.obtenerAnuncios(codigo),
      this.obtenerAnuncioProtagonista(codigo),
      this.obtenerActividadesVista(codigo),
      this.obtenerMarquesina(codigo),
      this.obtenerEstadoSincronizacion(codigo),
    ]);

    return {
      screenState,
      services,
      punctuality,
      ranking,
      goal,
      announcement,
      announcements,
      activities,
      tickerItems,
      lastDataAt: syncStatus.lastDataAt,
      syncStatus,
    };
  }

  async actualizarDatosAdministrador(
    codigo: string,
    dto: UpdateScreenDataDto,
  ): Promise<ScreenAllViewData> {
    const pantalla = await this.obtenerPantallaActiva(codigo);
    const nowIso = this.repository.now().toISOString();

    if (dto.goal?.progressPercentage !== undefined) {
      await this.repository.guardarMetaMensual(
        pantalla.empresa_id,
        nowIso.slice(0, 10),
        dto.goal.progressPercentage,
      );
    }

    if (dto.announcement) {
      await this.repository.guardarAnuncioPrincipal(pantalla.empresa_id, {
        ...(dto.announcement.title !== undefined
          ? { titulo: dto.announcement.title }
          : {}),
        ...(dto.announcement.description !== undefined
          ? { descripcion: dto.announcement.description }
          : {}),
        ...(dto.announcement.responsibleGuides !== undefined
          ? { responsables: dto.announcement.responsibleGuides.join(', ') }
          : {}),
        ...(dto.announcement.startsAt !== undefined
          ? { inicio: dto.announcement.startsAt }
          : {}),
        ...(dto.announcement.endsAt !== undefined
          ? { fin: dto.announcement.endsAt }
          : {}),
      });
    }

    if (dto.tickerItems) {
      const filasManuales: MarquesinaRow[] = dto.tickerItems.map((item) => ({
        id: randomUUID(),
        empresa_id: pantalla.empresa_id,
        tipo: item.type,
        texto: item.text,
        origen: 'manual',
        inicio: item.startsAt ?? nowIso,
        fin: item.endsAt ?? null,
        activa: item.active ?? true,
        creado_en: nowIso,
        actualizado_en: nowIso,
      }));
      await this.repository.reemplazarMarquesinaManual(
        pantalla.empresa_id,
        filasManuales,
      );
    }

    return this.obtenerDatosCompletosPantalla(codigo);
  }
}
