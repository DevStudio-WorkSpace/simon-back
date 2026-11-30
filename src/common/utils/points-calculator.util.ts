import { createHash } from 'node:crypto';
import {
  ComponentePuntosDb,
  ConfiguracionRow,
  MarcacionCopiaRow,
  NotaCopiaRow,
  PersonaRow,
  PuntoRow,
  ReglaPuntosRow,
  ServicioCopiaRow,
} from '../../database/database.types';
import {
  evaluateAttendance,
  resolvePunctualityThreshold,
} from './time-punctuality.util';

export interface ComponentBreakdown {
  punctuality: number;
  attendance: number;
  training: number;
  services: number;
}

export interface PersonMonthlyPointsSummary {
  personaId: string;
  technicianName: string;
  rol: PersonaRow['rol'];
  totalPoints: number;
  previousMonthTotal: number;
  breakdown: ComponentBreakdown;
  previousBreakdown: ComponentBreakdown;
  attitudeSubtotal: number;
  aptitudeSubtotal: number;
  dominantFactor: string;
  growthHighlight: {
    factor: string;
    gain: number;
  };
}

const FACTOR_LABELS: {
  key: keyof ComponentBreakdown;
  componente: ComponentePuntosDb;
  label: string;
}[] = [
  { key: 'punctuality', componente: 'puntualidad', label: 'Puntualidad' },
  { key: 'attendance', componente: 'asistencia', label: 'Asistencia' },
  { key: 'training', componente: 'capacitacion', label: 'Capacitación' },
  { key: 'services', componente: 'servicios', label: 'Servicios' },
];

/**
 * Genera un UUID deterministico v4-compatible a partir de una clave natural
 * para que recalcular puntos o ejecutar el seed sea idempotente.
 */
export function deterministicUuid(seedKey: string): string {
  const hex = createHash('sha256').update(seedKey).digest('hex');
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    `4${hex.slice(13, 16)}`,
    `8${hex.slice(17, 20)}`,
    hex.slice(20, 32),
  ].join('-');
}

export function findActiveRule(
  reglas: ReglaPuntosRow[],
  empresaId: string,
  componente: ComponentePuntosDb,
  fecha: string,
): ReglaPuntosRow | undefined {
  const candidates = reglas
    .filter(
      (r) =>
        r.empresa_id === empresaId &&
        r.componente === componente &&
        r.vigente_desde <= fecha &&
        (r.vigente_hasta === null || r.vigente_hasta >= fecha),
    )
    .sort((a, b) => b.vigente_desde.localeCompare(a.vigente_desde));

  return candidates[0];
}

export function resolveMinExamScore(
  configRows: Pick<ConfiguracionRow, 'clave' | 'valor'>[],
): number {
  const found = configRows.find(
    (c) => c.clave === 'nota_minima_capacitacion' && c.valor !== null,
  );
  if (!found || found.valor === null) {
    return 16;
  }
  const parsed = Number.parseFloat(found.valor);
  return Number.isNaN(parsed) ? 16 : parsed;
}

export interface CalculatePointsInput {
  empresaId: string;
  reglas: ReglaPuntosRow[];
  configuracion: Pick<ConfiguracionRow, 'clave' | 'valor'>[];
  marcaciones: MarcacionCopiaRow[];
  notas: NotaCopiaRow[];
  servicios: ServicioCopiaRow[];
  timestampIso: string;
}

/**
 * Calcula los registros de puntos con trazabilidad de origen usando
 * exclusivamente `reglas_puntos` y `configuracion`.
 */
export function calculatePointsFromFacts(
  input: CalculatePointsInput,
): PuntoRow[] {
  const {
    empresaId,
    reglas,
    configuracion,
    marcaciones,
    notas,
    servicios,
    timestampIso,
  } = input;

  const threshold = resolvePunctualityThreshold(configuracion);
  const minExamScore = resolveMinExamScore(configuracion);
  const puntosGenerados: PuntoRow[] = [];

  for (const marcacion of marcaciones) {
    if (marcacion.empresa_id !== empresaId || !marcacion.persona_id) {
      continue;
    }

    const evaluated = evaluateAttendance(marcacion.hora_entrada, threshold);

    if (evaluated.estado === 'a_tiempo') {
      const reglaPuntual = findActiveRule(
        reglas,
        empresaId,
        'puntualidad',
        marcacion.fecha,
      );
      if (reglaPuntual && reglaPuntual.puntos !== 0) {
        puntosGenerados.push({
          id: deterministicUuid(
            `punto:${empresaId}:puntualidad:${marcacion.id}`,
          ),
          empresa_id: empresaId,
          persona_id: marcacion.persona_id,
          regla_id: reglaPuntual.id,
          puntos: reglaPuntual.puntos,
          origen_tipo: 'marcacion_puntual',
          origen_id: marcacion.id,
          fecha: marcacion.fecha,
          creado_en: timestampIso,
          actualizado_en: timestampIso,
        });
      }
    }

    if (evaluated.estado !== 'falta') {
      const reglaAsistencia = findActiveRule(
        reglas,
        empresaId,
        'asistencia',
        marcacion.fecha,
      );
      if (reglaAsistencia && reglaAsistencia.puntos !== 0) {
        puntosGenerados.push({
          id: deterministicUuid(
            `punto:${empresaId}:asistencia:${marcacion.id}`,
          ),
          empresa_id: empresaId,
          persona_id: marcacion.persona_id,
          regla_id: reglaAsistencia.id,
          puntos: reglaAsistencia.puntos,
          origen_tipo: 'asistencia_sin_falta',
          origen_id: marcacion.id,
          fecha: marcacion.fecha,
          creado_en: timestampIso,
          actualizado_en: timestampIso,
        });
      }
    }
  }

  for (const nota of notas) {
    if (nota.empresa_id !== empresaId || !nota.persona_id || !nota.nota) {
      continue;
    }
    const calificacion = Number.parseFloat(nota.nota);
    if (Number.isNaN(calificacion) || calificacion < minExamScore) {
      continue;
    }

    const reglaCap = findActiveRule(
      reglas,
      empresaId,
      'capacitacion',
      nota.fecha,
    );
    if (reglaCap && reglaCap.puntos !== 0) {
      puntosGenerados.push({
        id: deterministicUuid(`punto:${empresaId}:capacitacion:${nota.id}`),
        empresa_id: empresaId,
        persona_id: nota.persona_id,
        regla_id: reglaCap.id,
        puntos: reglaCap.puntos,
        origen_tipo: 'examen_capacitacion',
        origen_id: nota.id,
        fecha: nota.fecha,
        creado_en: timestampIso,
        actualizado_en: timestampIso,
      });
    }
  }

  for (const servicio of servicios) {
    if (
      servicio.empresa_id !== empresaId ||
      !servicio.persona_id ||
      servicio.estado !== 'Cerrado'
    ) {
      continue;
    }

    const reglaServicio = findActiveRule(
      reglas,
      empresaId,
      'servicios',
      servicio.fecha,
    );
    if (reglaServicio && reglaServicio.puntos !== 0) {
      puntosGenerados.push({
        id: deterministicUuid(`punto:${empresaId}:servicios:${servicio.id}`),
        empresa_id: empresaId,
        persona_id: servicio.persona_id,
        regla_id: reglaServicio.id,
        puntos: reglaServicio.puntos,
        origen_tipo: 'servicio_cerrado',
        origen_id: servicio.id,
        fecha: servicio.fecha,
        creado_en: timestampIso,
        actualizado_en: timestampIso,
      });
    }
  }

  return puntosGenerados;
}

function resolveComponentFromPoint(
  punto: PuntoRow,
  reglaById: Map<string, ReglaPuntosRow>,
): ComponentePuntosDb {
  if (punto.regla_id) {
    const regla = reglaById.get(punto.regla_id);
    if (regla) {
      return regla.componente;
    }
  }

  switch (punto.origen_tipo) {
    case 'marcacion_puntual':
      return 'puntualidad';
    case 'asistencia_sin_falta':
      return 'asistencia';
    case 'examen_capacitacion':
      return 'capacitacion';
    case 'servicio_cerrado':
      return 'servicios';
    default:
      return 'servicios';
  }
}

function emptyBreakdown(): ComponentBreakdown {
  return {
    punctuality: 0,
    attendance: 0,
    training: 0,
    services: 0,
  };
}

export function summarizeMonthlyPoints(
  personas: PersonaRow[],
  puntos: PuntoRow[],
  reglas: ReglaPuntosRow[],
  currentYearMonth: string,
  previousYearMonth: string,
): PersonMonthlyPointsSummary[] {
  const reglaById = new Map<string, ReglaPuntosRow>(
    reglas.map((r) => [r.id, r]),
  );

  const currentByPerson = new Map<string, ComponentBreakdown>();
  const prevByPerson = new Map<string, ComponentBreakdown>();

  for (const p of personas) {
    if (!p.activo) continue;
    currentByPerson.set(p.id, emptyBreakdown());
    prevByPerson.set(p.id, emptyBreakdown());
  }

  for (const punto of puntos) {
    const ym = punto.fecha.slice(0, 7);
    const targetMap =
      ym === currentYearMonth
        ? currentByPerson
        : ym === previousYearMonth
          ? prevByPerson
          : null;

    if (!targetMap) continue;
    const breakdown = targetMap.get(punto.persona_id);
    if (!breakdown) continue;

    const comp = resolveComponentFromPoint(punto, reglaById);
    if (comp === 'puntualidad') breakdown.punctuality += punto.puntos;
    else if (comp === 'asistencia') breakdown.attendance += punto.puntos;
    else if (comp === 'capacitacion') breakdown.training += punto.puntos;
    else breakdown.services += punto.puntos;
  }

  const summaries: PersonMonthlyPointsSummary[] = [];

  for (const persona of personas) {
    if (!persona.activo) continue;

    const current = currentByPerson.get(persona.id) ?? emptyBreakdown();
    const previous = prevByPerson.get(persona.id) ?? emptyBreakdown();

    const attitudeSubtotal = current.punctuality + current.attendance;
    const aptitudeSubtotal = current.training + current.services;
    const totalPoints = attitudeSubtotal + aptitudeSubtotal;
    const previousMonthTotal =
      previous.punctuality +
      previous.attendance +
      previous.training +
      previous.services;

    let dominant = FACTOR_LABELS[0];
    for (const candidate of FACTOR_LABELS) {
      if (current[candidate.key] > current[dominant.key]) {
        dominant = candidate;
      }
    }

    let bestGrowth = FACTOR_LABELS[0];
    let bestGain = current[bestGrowth.key] - previous[bestGrowth.key];
    for (const candidate of FACTOR_LABELS.slice(1)) {
      const gain = current[candidate.key] - previous[candidate.key];
      if (gain > bestGain) {
        bestGrowth = candidate;
        bestGain = gain;
      }
    }

    summaries.push({
      personaId: persona.id,
      technicianName: persona.nombre_mostrar,
      rol: persona.rol,
      totalPoints,
      previousMonthTotal,
      breakdown: current,
      previousBreakdown: previous,
      attitudeSubtotal,
      aptitudeSubtotal,
      dominantFactor: dominant.label,
      growthHighlight: {
        factor: bestGrowth.label,
        gain: bestGain,
      },
    });
  }

  return summaries.sort(
    (a, b) =>
      b.totalPoints - a.totalPoints ||
      b.aptitudeSubtotal - a.aptitudeSubtotal ||
      b.attitudeSubtotal - a.attitudeSubtotal ||
      a.technicianName.localeCompare(b.technicianName, 'es'),
  );
}
