import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { ActividadesRepository } from './actividades.repository';
import {
  AsignarActividadDto,
  BitacoraRegistroDto,
  CambiarEstadoActividadDto,
  CreateActividadDto,
} from './actividades.dto';
import {
  AccionBitacoraDb,
  ActividadRegistroRow,
  ActividadRow,
  EstadoActividadDb,
} from '../../database/database.types';

/**
 * Maquina de estados de actividades internas: impide saltos invalidos
 * (como validar una actividad sin haberla iniciado ni entregado).
 */
const TRANSICIONES_PERMITIDAS: Record<
  EstadoActividadDb,
  readonly EstadoActividadDb[]
> = {
  asignada: ['en_curso', 'bloqueada'],
  en_curso: [
    'en_curso',
    'pausada_por_servicio',
    'bloqueada',
    'lista_para_revision',
  ],
  pausada_por_servicio: ['en_curso', 'bloqueada'],
  bloqueada: ['en_curso', 'asignada'],
  lista_para_revision: ['validada', 'en_curso'],
  validada: [],
};

function inferirAccionBitacora(
  desde: EstadoActividadDb,
  hacia: EstadoActividadDb,
): AccionBitacoraDb {
  if (desde === 'asignada' && hacia === 'en_curso') return 'inicio';
  if (hacia === 'pausada_por_servicio') return 'pausa';
  if (hacia === 'bloqueada') return 'bloqueo';
  if (hacia === 'lista_para_revision') return 'entrega';
  if (hacia === 'validada') return 'validacion';
  if (
    (desde === 'pausada_por_servicio' ||
      desde === 'bloqueada' ||
      desde === 'lista_para_revision') &&
    hacia === 'en_curso'
  ) {
    return 'retoma';
  }
  return 'avance';
}

export interface ActividadConDetalle extends ActividadRow {
  responsable_nombre: string | null;
  bitacora?: ActividadRegistroConAutor[];
}

export interface ActividadRegistroConAutor extends ActividadRegistroRow {
  autor_nombre: string;
}

@Injectable()
export class ActividadesService {
  constructor(private readonly repository: ActividadesRepository) {}

  async listarActividades(
    incluirValidadas = false,
    empresaId?: string,
  ): Promise<ActividadConDetalle[]> {
    const resolvedEmpresaId =
      empresaId ?? this.repository.getDefaultEmpresaId();
    const [actividades, personas] = await Promise.all([
      this.repository.listarActividades(resolvedEmpresaId),
      this.repository.listarPersonas(resolvedEmpresaId),
    ]);

    const personaMap = new Map(personas.map((p) => [p.id, p.nombre_mostrar]));

    return actividades
      .filter((a) => incluirValidadas || a.estado !== 'validada')
      .map((a) => ({
        ...a,
        responsable_nombre: a.responsable_id
          ? (personaMap.get(a.responsable_id) ?? null)
          : null,
      }));
  }

  async obtenerActividadConBitacora(id: string): Promise<ActividadConDetalle> {
    const actividad = await this.repository.buscarActividadPorId(id);
    if (!actividad) {
      throw new NotFoundException(`No existe la actividad "${id}".`);
    }

    const [registros, personas] = await Promise.all([
      this.repository.listarRegistrosPorActividad(id, actividad.empresa_id),
      this.repository.listarPersonas(actividad.empresa_id),
    ]);
    const personaMap = new Map(personas.map((p) => [p.id, p.nombre_mostrar]));

    return {
      ...actividad,
      responsable_nombre: actividad.responsable_id
        ? (personaMap.get(actividad.responsable_id) ?? null)
        : null,
      bitacora: registros.map((r) => ({
        ...r,
        autor_nombre: r.autor_id
          ? (personaMap.get(r.autor_id) ?? 'Sin autor')
          : 'Sin autor',
      })),
    };
  }

  async listarBitacora(
    actividadId: string,
  ): Promise<ActividadRegistroConAutor[]> {
    const detalle = await this.obtenerActividadConBitacora(actividadId);
    return detalle.bitacora ?? [];
  }

  async crearActividad(
    dto: CreateActividadDto,
    empresaId?: string,
  ): Promise<ActividadRow> {
    const titulo = dto.titulo.trim();
    if (!titulo) {
      throw new BadRequestException(
        'El titulo de la actividad es obligatorio.',
      );
    }

    if (dto.responsable_id) {
      const responsable = await this.repository.buscarPersonaPorId(
        dto.responsable_id,
      );
      if (!responsable) {
        throw new BadRequestException(
          `No existe la persona responsable "${dto.responsable_id}".`,
        );
      }
    }

    if (dto.creada_por) {
      const creadora = await this.repository.buscarPersonaPorId(dto.creada_por);
      if (!creadora) {
        throw new BadRequestException(
          `No existe la persona creadora "${dto.creada_por}".`,
        );
      }
    }

    const nowIso = this.repository.now().toISOString();
    const nueva: ActividadRow = {
      id: randomUUID(),
      empresa_id: empresaId ?? this.repository.getDefaultEmpresaId(),
      titulo,
      responsable_id: dto.responsable_id ?? null,
      estado: dto.estado ?? 'asignada',
      siguiente_paso: dto.siguiente_paso?.trim() ?? null,
      condicion_para_tomar: dto.condicion_para_tomar?.trim() ?? null,
      creada_por: dto.creada_por ?? null,
      validada_por: null,
      validada_en: null,
      creado_en: nowIso,
      actualizado_en: nowIso,
    };

    return this.repository.insertarActividad(nueva);
  }

  async asignarActividad(
    id: string,
    dto: AsignarActividadDto,
  ): Promise<ActividadRow> {
    const actividad = await this.repository.buscarActividadPorId(id);
    if (!actividad) {
      throw new NotFoundException(`No existe la actividad "${id}".`);
    }

    if (actividad.estado === 'validada') {
      throw new BadRequestException(
        'No se puede reasignar una actividad que ya fue validada.',
      );
    }

    const responsable = await this.repository.buscarPersonaPorId(
      dto.responsable_id,
    );
    if (!responsable) {
      throw new BadRequestException(
        `No existe la persona responsable "${dto.responsable_id}".`,
      );
    }

    const actualizada = await this.repository.actualizarActividad(id, {
      responsable_id: dto.responsable_id,
      ...(dto.siguiente_paso !== undefined
        ? { siguiente_paso: dto.siguiente_paso.trim() }
        : {}),
    });

    if (!actualizada) {
      throw new NotFoundException(`No existe la actividad "${id}".`);
    }

    return actualizada;
  }

  private validarCamposBitacora(
    registro: BitacoraRegistroDto | undefined,
    requiereMotivo: boolean,
  ): {
    queHizo: string;
    pendiente: string;
    motivo: string | null;
    siguientePaso: string;
  } {
    if (!registro) {
      throw new BadRequestException(
        'Una actividad no puede cambiar de estado sin su registro en la bitacora.',
      );
    }

    const queHizo = registro.que_hizo?.trim() ?? '';
    const pendiente = registro.pendiente?.trim() ?? '';
    const siguientePaso = registro.siguiente_paso?.trim() ?? '';
    const motivoRaw = registro.motivo?.trim() ?? '';

    if (!registro.autor_id || !queHizo || !pendiente || !siguientePaso) {
      throw new BadRequestException(
        'El registro de bitacora exige autor_id, que_hizo, pendiente y siguiente_paso.',
      );
    }

    if (requiereMotivo && !motivoRaw) {
      throw new BadRequestException(
        'El motivo es obligatorio al pausar o bloquear una actividad.',
      );
    }

    return {
      queHizo,
      pendiente,
      motivo: motivoRaw || null,
      siguientePaso,
    };
  }

  async cambiarEstado(
    id: string,
    dto: CambiarEstadoActividadDto,
  ): Promise<{
    actividad: ActividadRow;
    registro: ActividadRegistroRow;
  }> {
    const actividad = await this.repository.buscarActividadPorId(id);
    if (!actividad) {
      throw new NotFoundException(`No existe la actividad "${id}".`);
    }

    const requiereMotivo =
      dto.estado === 'pausada_por_servicio' || dto.estado === 'bloqueada';
    const campos = this.validarCamposBitacora(dto.registro, requiereMotivo);

    const autor = await this.repository.buscarPersonaPorId(
      dto.registro.autor_id,
    );
    if (!autor) {
      throw new BadRequestException(
        `No existe la persona autora "${dto.registro.autor_id}".`,
      );
    }

    const permitidas = TRANSICIONES_PERMITIDAS[actividad.estado];
    if (!permitidas.includes(dto.estado)) {
      throw new BadRequestException(
        `Cambio de estado no permitido: "${actividad.estado}" -> "${dto.estado}".`,
      );
    }

    if (
      (dto.estado === 'en_curso' || dto.estado === 'pausada_por_servicio') &&
      !actividad.responsable_id
    ) {
      throw new BadRequestException(
        'La actividad debe tener un responsable asignado antes de iniciarse o pausarse.',
      );
    }

    const accion =
      dto.registro.accion ??
      inferirAccionBitacora(actividad.estado, dto.estado);
    const nowIso = this.repository.now().toISOString();

    const nuevoRegistro: ActividadRegistroRow = {
      id: randomUUID(),
      empresa_id: actividad.empresa_id,
      actividad_id: actividad.id,
      autor_id: dto.registro.autor_id,
      accion,
      que_hizo: campos.queHizo,
      pendiente: campos.pendiente,
      motivo: campos.motivo,
      siguiente_paso: campos.siguientePaso,
      creado_en: nowIso,
      actualizado_en: nowIso,
    };

    const registroGuardado =
      await this.repository.insertarRegistro(nuevoRegistro);

    // Al pausar por servicio se conserva intacto `responsable_id` y se preserva el siguiente paso de retoma.
    const patchActividad: Partial<ActividadRow> = {
      estado: dto.estado,
      responsable_id: actividad.responsable_id,
      siguiente_paso: campos.siguientePaso,
      ...(dto.estado === 'validada'
        ? {
            validada_por: dto.registro.autor_id,
            validada_en: nowIso,
          }
        : {}),
    };

    const actividadActualizada = await this.repository.actualizarActividad(
      actividad.id,
      patchActividad,
    );

    if (!actividadActualizada) {
      throw new NotFoundException(`No existe la actividad "${id}".`);
    }

    return {
      actividad: actividadActualizada,
      registro: registroGuardado,
    };
  }

  async registrarAvanceBitacora(
    id: string,
    dto: BitacoraRegistroDto,
  ): Promise<ActividadRegistroRow> {
    const actividad = await this.repository.buscarActividadPorId(id);
    if (!actividad) {
      throw new NotFoundException(`No existe la actividad "${id}".`);
    }

    if (actividad.estado === 'validada') {
      throw new BadRequestException(
        'No se pueden agregar avances a una actividad ya validada.',
      );
    }

    const campos = this.validarCamposBitacora(dto, false);
    const autor = await this.repository.buscarPersonaPorId(dto.autor_id);
    if (!autor) {
      throw new BadRequestException(
        `No existe la persona autora "${dto.autor_id}".`,
      );
    }

    const nowIso = this.repository.now().toISOString();
    const registro = await this.repository.insertarRegistro({
      id: randomUUID(),
      empresa_id: actividad.empresa_id,
      actividad_id: actividad.id,
      autor_id: dto.autor_id,
      accion: dto.accion ?? 'avance',
      que_hizo: campos.queHizo,
      pendiente: campos.pendiente,
      motivo: campos.motivo,
      siguiente_paso: campos.siguientePaso,
      creado_en: nowIso,
      actualizado_en: nowIso,
    });

    await this.repository.actualizarActividad(actividad.id, {
      siguiente_paso: campos.siguientePaso,
    });

    return registro;
  }
}
