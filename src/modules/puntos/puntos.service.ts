import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { PuntosRepository } from './puntos.repository';
import {
  CreateReglaPuntosDto,
  RecalcularPuntosDto,
  UpdateReglaPuntosDto,
} from './puntos.dto';
import { PuntoRow, ReglaPuntosRow } from '../../database/database.types';
import {
  calculatePointsFromFacts,
  PersonMonthlyPointsSummary,
  summarizeMonthlyPoints,
} from '../../common/utils/points-calculator.util';

const NOMBRES_MESES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

export function resolveYearMonths(
  referenceDate: Date,
  requestedMonth?: string,
): {
  currentYearMonth: string;
  previousYearMonth: string;
  monthName: string;
} {
  let year: number;
  let monthIndex: number;

  if (requestedMonth) {
    const [yStr, mStr] = requestedMonth.split('-');
    year = Number.parseInt(yStr ?? '2026', 10);
    monthIndex = Number.parseInt(mStr ?? '1', 10) - 1;
  } else {
    year = referenceDate.getUTCFullYear();
    monthIndex = referenceDate.getUTCMonth();
  }

  const currentYearMonth = `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
  const prevDate = new Date(Date.UTC(year, monthIndex - 1, 1));
  const previousYearMonth = `${prevDate.getUTCFullYear()}-${String(
    prevDate.getUTCMonth() + 1,
  ).padStart(2, '0')}`;

  return {
    currentYearMonth,
    previousYearMonth,
    monthName: NOMBRES_MESES[monthIndex] ?? 'Mes actual',
  };
}

@Injectable()
export class PuntosService {
  constructor(private readonly repository: PuntosRepository) {}

  async listarReglas(empresaId?: string): Promise<ReglaPuntosRow[]> {
    const resolvedEmpresaId =
      empresaId ?? this.repository.getDefaultEmpresaId();
    const reglas = await this.repository.listarReglas(resolvedEmpresaId);
    return reglas.sort((a, b) => a.componente.localeCompare(b.componente));
  }

  async crearRegla(
    dto: CreateReglaPuntosDto,
    empresaId?: string,
  ): Promise<ReglaPuntosRow> {
    const nowIso = this.repository.now().toISOString();
    const vigenteDesde = dto.vigente_desde ?? nowIso.slice(0, 10);
    const vigenteHasta = dto.vigente_hasta ?? null;

    if (vigenteHasta !== null && vigenteHasta < vigenteDesde) {
      throw new BadRequestException(
        'vigente_hasta no puede ser anterior a vigente_desde.',
      );
    }

    const nueva: ReglaPuntosRow = {
      id: randomUUID(),
      empresa_id: empresaId ?? this.repository.getDefaultEmpresaId(),
      componente: dto.componente,
      evento: dto.evento.trim(),
      puntos: dto.puntos,
      provisional: dto.provisional ?? true,
      vigente_desde: vigenteDesde,
      vigente_hasta: vigenteHasta,
      creado_en: nowIso,
      actualizado_en: nowIso,
    };

    return this.repository.insertarRegla(nueva);
  }

  async actualizarRegla(
    id: string,
    dto: UpdateReglaPuntosDto,
  ): Promise<ReglaPuntosRow> {
    const actual = await this.repository.buscarReglaPorId(id);
    if (!actual) {
      throw new NotFoundException(`No existe la regla de puntos "${id}".`);
    }

    if (
      dto.vigente_hasta !== undefined &&
      dto.vigente_hasta !== null &&
      dto.vigente_hasta < actual.vigente_desde
    ) {
      throw new BadRequestException(
        'vigente_hasta no puede ser anterior a vigente_desde.',
      );
    }

    const actualizada = await this.repository.actualizarRegla(id, {
      ...(dto.puntos !== undefined ? { puntos: dto.puntos } : {}),
      ...(dto.provisional !== undefined
        ? { provisional: dto.provisional }
        : {}),
      ...(dto.vigente_hasta !== undefined
        ? { vigente_hasta: dto.vigente_hasta }
        : {}),
    });

    if (!actualizada) {
      throw new NotFoundException(`No existe la regla de puntos "${id}".`);
    }

    return actualizada;
  }

  /**
   * Recalcula y persiste los puntos de cada persona registrando la regla y el
   * identificador de origen (`origen_tipo` y `origen_id`).
   */
  async recalcularPuntos(
    dto: RecalcularPuntosDto = {},
    empresaId?: string,
  ): Promise<{ totalRegistros: number; mes: string }> {
    const resolvedEmpresaId =
      empresaId ?? this.repository.getDefaultEmpresaId();
    const now = this.repository.now();
    const { currentYearMonth } = resolveYearMonths(now, dto.mes);

    const [reglas, configuracion, marcaciones, notas, servicios] =
      await Promise.all([
        this.repository.listarReglas(resolvedEmpresaId),
        this.repository.listarConfiguracion(resolvedEmpresaId),
        this.repository.listarMarcaciones(resolvedEmpresaId),
        this.repository.listarNotas(resolvedEmpresaId),
        this.repository.listarServicios(resolvedEmpresaId),
      ]);

    const calculados = calculatePointsFromFacts({
      empresaId: resolvedEmpresaId,
      reglas,
      configuracion,
      marcaciones,
      notas,
      servicios,
      timestampIso: now.toISOString(),
    });

    await this.repository.reemplazarPuntosDeEmpresa(
      resolvedEmpresaId,
      calculados,
      dto.mes,
    );

    const afectados = dto.mes
      ? calculados.filter((p) => p.fecha.startsWith(dto.mes!))
      : calculados;

    return {
      totalRegistros: afectados.length,
      mes: currentYearMonth,
    };
  }

  async obtenerResumenMensual(
    mes?: string,
    empresaId?: string,
  ): Promise<{
    monthName: string;
    currentMonth: string;
    previousMonth: string;
    summaries: PersonMonthlyPointsSummary[];
  }> {
    const resolvedEmpresaId =
      empresaId ?? this.repository.getDefaultEmpresaId();
    const now = this.repository.now();
    const { currentYearMonth, previousYearMonth, monthName } =
      resolveYearMonths(now, mes);

    const [personas, reglas, configuracion, marcaciones, notas, servicios] =
      await Promise.all([
        this.repository.listarPersonas(resolvedEmpresaId),
        this.repository.listarReglas(resolvedEmpresaId),
        this.repository.listarConfiguracion(resolvedEmpresaId),
        this.repository.listarMarcaciones(resolvedEmpresaId),
        this.repository.listarNotas(resolvedEmpresaId),
        this.repository.listarServicios(resolvedEmpresaId),
      ]);

    // Derivamos en vivo desde las reglas configurables y persistimos la traza para que cualquier cambio en `reglas_puntos` o `configuracion` impacte sin codigo quemado.
    const puntosCalculados = calculatePointsFromFacts({
      empresaId: resolvedEmpresaId,
      reglas,
      configuracion,
      marcaciones,
      notas,
      servicios,
      timestampIso: now.toISOString(),
    });

    await this.repository.reemplazarPuntosDeEmpresa(
      resolvedEmpresaId,
      puntosCalculados,
    );

    const summaries = summarizeMonthlyPoints(
      personas,
      puntosCalculados,
      reglas,
      currentYearMonth,
      previousYearMonth,
    );

    return {
      monthName,
      currentMonth: currentYearMonth,
      previousMonth: previousYearMonth,
      summaries,
    };
  }

  async obtenerPuntosPorPersona(
    personaId: string,
    mes?: string,
    empresaId?: string,
  ): Promise<PuntoRow[]> {
    const resolvedEmpresaId =
      empresaId ?? this.repository.getDefaultEmpresaId();
    await this.recalcularPuntos(mes ? { mes } : {}, resolvedEmpresaId);
    const puntos = await this.repository.listarPuntos(resolvedEmpresaId);
    return puntos
      .filter(
        (p) => p.persona_id === personaId && (!mes || p.fecha.startsWith(mes)),
      )
      .sort((a, b) => b.fecha.localeCompare(a.fecha));
  }
}
