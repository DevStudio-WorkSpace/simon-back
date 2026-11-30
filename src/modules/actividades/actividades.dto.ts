import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsDefined,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  ValidateNested,
} from 'class-validator';
import {
  AccionBitacoraDb,
  EstadoActividadDb,
} from '../../database/database.types';

const ESTADO_NORMALIZATION_MAP: Record<string, EstadoActividadDb> = {
  asignada: 'asignada',
  'en curso': 'en_curso',
  en_curso: 'en_curso',
  'pausada por servicio': 'pausada_por_servicio',
  pausada_por_servicio: 'pausada_por_servicio',
  bloqueada: 'bloqueada',
  'lista para revision': 'lista_para_revision',
  'lista para revisión': 'lista_para_revision',
  lista_para_revision: 'lista_para_revision',
  validada: 'validada',
};

function normalizeEstadoValue(raw: unknown): unknown {
  if (typeof raw !== 'string') return raw;
  const key = raw.trim().toLowerCase();
  return ESTADO_NORMALIZATION_MAP[key] ?? raw;
}

export const ESTADOS_ACTIVIDAD_VALIDOS: EstadoActividadDb[] = [
  'asignada',
  'en_curso',
  'pausada_por_servicio',
  'bloqueada',
  'lista_para_revision',
  'validada',
];

export const ACCIONES_BITACORA_VALIDAS: AccionBitacoraDb[] = [
  'inicio',
  'avance',
  'pausa',
  'retoma',
  'bloqueo',
  'entrega',
  'validacion',
];

export class CreateActividadDto {
  @ApiProperty({ example: 'Completar maletín de herramientas 3' })
  @IsString()
  @IsNotEmpty()
  titulo: string;

  @ApiPropertyOptional({
    example: '30000000-0000-4000-8000-000000000001',
    description:
      'UUID del responsable. Si se omite queda disponible para tomar.',
  })
  @IsOptional()
  @IsUUID()
  responsable_id?: string | null;

  @ApiPropertyOptional({
    enum: ['asignada'],
    default: 'asignada',
  })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => normalizeEstadoValue(value))
  @IsIn(['asignada'])
  estado?: 'asignada';

  @ApiPropertyOptional({ example: 'Verificar lista de llaves y puntas.' })
  @IsOptional()
  @IsString()
  siguiente_paso?: string;

  @ApiPropertyOptional({
    example: 'Técnico Nivel 1 con autorización de coordinación',
  })
  @IsOptional()
  @IsString()
  condicion_para_tomar?: string;

  @ApiPropertyOptional({ example: '30000000-0000-4000-8000-000000000009' })
  @IsOptional()
  @IsUUID()
  creada_por?: string;
}

export class AsignarActividadDto {
  @ApiProperty({ example: '30000000-0000-4000-8000-000000000001' })
  @IsUUID()
  responsable_id: string;

  @ApiPropertyOptional({ example: 'Iniciar inventario del equipo.' })
  @IsOptional()
  @IsString()
  siguiente_paso?: string;
}

export class BitacoraRegistroDto {
  @ApiProperty({
    example: '30000000-0000-4000-8000-000000000001',
    description: 'Persona que ejecuta y registra la accion en la bitacora',
  })
  @IsUUID()
  autor_id: string;

  @ApiProperty({
    example: 'Terminó el conteo físico del maletín.',
    description: 'Qué hizo en este paso',
  })
  @IsString()
  @IsNotEmpty()
  que_hizo: string;

  @ApiProperty({
    example: 'Faltan reponer dos puntas hexagonales.',
    description: 'Qué quedó pendiente',
  })
  @IsString()
  @IsNotEmpty()
  pendiente: string;

  @ApiPropertyOptional({
    example: 'Salida a servicio urgente OS-0201.',
    description: 'Obligatorio cuando la actividad se pausa o se bloquea',
  })
  @IsOptional()
  @IsString()
  motivo?: string;

  @ApiProperty({
    example: 'Reponer dos puntas hexagonales al regresar.',
    description: 'Siguiente paso concreto para retomar o cerrar',
  })
  @IsString()
  @IsNotEmpty()
  siguiente_paso: string;

  @ApiPropertyOptional({
    enum: ACCIONES_BITACORA_VALIDAS,
  })
  @IsOptional()
  @IsIn(ACCIONES_BITACORA_VALIDAS)
  accion?: AccionBitacoraDb;
}

export class CambiarEstadoActividadDto {
  @ApiProperty({
    enum: ESTADOS_ACTIVIDAD_VALIDOS,
    example: 'pausada_por_servicio',
  })
  @Transform(({ value }: { value: unknown }) => normalizeEstadoValue(value))
  @IsIn(ESTADOS_ACTIVIDAD_VALIDOS)
  estado: EstadoActividadDb;

  @ApiProperty({ type: BitacoraRegistroDto })
  @IsDefined({
    message:
      'Una actividad no puede cambiar de estado sin su registro en la bitacora.',
  })
  @ValidateNested()
  @Type(() => BitacoraRegistroDto)
  registro: BitacoraRegistroDto;
}
