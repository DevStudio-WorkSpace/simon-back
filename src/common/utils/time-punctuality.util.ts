import {
  ConfiguracionRow,
  EstadoMarcacionDb,
} from '../../database/database.types';

export interface PunctualityThreshold {
  entryMinutes: number;
  limitMinutes: number;
  entryTimeLabel: string;
  toleranceTimeLabel: string;
}

export interface EvaluatedAttendance {
  estado: EstadoMarcacionDb;
  minutosTardanza: number | null;
}

export function parseTimeToSeconds(rawTime: string): number {
  const parts = rawTime.trim().split(':');
  const hours = Number.parseInt(parts[0] ?? '0', 10);
  const minutes = Number.parseInt(parts[1] ?? '0', 10);
  const seconds = Number.parseInt(parts[2] ?? '0', 10);

  if (
    Number.isNaN(hours) ||
    Number.isNaN(minutes) ||
    Number.isNaN(seconds) ||
    hours < 0 ||
    hours > 23 ||
    minutes < 0 ||
    minutes > 59 ||
    seconds < 0 ||
    seconds > 59
  ) {
    throw new Error(`Formato de hora invalido: "${rawTime}"`);
  }

  return hours * 3600 + minutes * 60 + seconds;
}

export function formatMinutesToShortTime(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, totalMinutes));
  const hours = Math.floor(clamped / 60);
  const minutes = clamped % 60;
  return `${hours}:${String(minutes).padStart(2, '0')}`;
}

export function formatTimeDisplay(rawTime: string): string {
  const totalSeconds = parseTimeToSeconds(rawTime);
  const totalMinutes = Math.floor(totalSeconds / 60);
  return formatMinutesToShortTime(totalMinutes);
}

/**
 * Lee el horario de entrada y la tolerancia desde la tabla `configuracion`
 * para evitar quemar umbrales de negocio en el codigo.
 */
export function resolvePunctualityThreshold(
  configRows: Pick<ConfiguracionRow, 'clave' | 'valor'>[],
): PunctualityThreshold {
  const map = new Map<string, string>();
  for (const row of configRows) {
    if (row.valor !== null && row.valor.trim() !== '') {
      map.set(row.clave, row.valor.trim());
    }
  }

  const rawEntry = map.get('hora_entrada') ?? '09:00';
  const rawTolerance = map.get('tolerancia') ?? '5';

  const entryMinutes = Math.floor(parseTimeToSeconds(rawEntry) / 60);

  let limitMinutes: number;
  if (rawTolerance.includes(':')) {
    limitMinutes = Math.floor(parseTimeToSeconds(rawTolerance) / 60);
  } else {
    const parsedMinutes = Number.parseInt(rawTolerance, 10);
    const toleranceMinutes = Number.isNaN(parsedMinutes)
      ? 5
      : Math.max(0, parsedMinutes);
    limitMinutes = entryMinutes + toleranceMinutes;
  }

  return {
    entryMinutes,
    limitMinutes,
    entryTimeLabel: formatMinutesToShortTime(entryMinutes),
    toleranceTimeLabel: formatMinutesToShortTime(limitMinutes),
  };
}

export function evaluateAttendance(
  horaEntrada: string | null,
  threshold: PunctualityThreshold,
): EvaluatedAttendance {
  if (horaEntrada === null || horaEntrada.trim() === '') {
    return { estado: 'falta', minutosTardanza: null };
  }

  const arrivalSeconds = parseTimeToSeconds(horaEntrada);
  const limitSeconds = threshold.limitMinutes * 60;

  if (arrivalSeconds <= limitSeconds) {
    return { estado: 'a_tiempo', minutosTardanza: null };
  }

  const entrySeconds = threshold.entryMinutes * 60;
  const diffMinutes = Math.max(
    1,
    Math.ceil((arrivalSeconds - entrySeconds) / 60),
  );

  return {
    estado: 'tardanza',
    minutosTardanza: diffMinutes,
  };
}
