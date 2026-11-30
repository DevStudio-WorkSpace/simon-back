import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
  ValidateIf,
} from 'class-validator';
import {
  AccionOrden,
  OrigenOrden,
  TipoVista,
} from '../../database/database.types';

export const ACCIONES_ORDEN_VALIDAS: AccionOrden[] = [
  'anterior',
  'siguiente',
  'pausa',
  'play',
  'ir_a',
];

export const ORIGENES_ORDEN_VALIDOS: OrigenOrden[] = [
  'control remoto',
  'botonera',
  'administrador',
];

export const TIPOS_VISTA_VALIDOS: TipoVista[] = [
  'servicios',
  'puntualidad',
  'ranking',
  'meta',
  'anuncio',
  'actividades',
];

export class CrearOrdenDto {
  @ApiProperty({
    enum: ACCIONES_ORDEN_VALIDAS,
    example: 'siguiente',
  })
  @IsIn(ACCIONES_ORDEN_VALIDAS)
  accion: AccionOrden;

  @ApiPropertyOptional({
    description:
      'Indice 1..N de la diapositiva activa o nombre de la vista cuando accion es ir_a',
    oneOf: [
      { type: 'integer', minimum: 1, maximum: 6 },
      { type: 'string', enum: TIPOS_VISTA_VALIDOS },
    ],
    example: 2,
  })
  @IsOptional()
  @ValidateIf((_, value) => value !== undefined && value !== null)
  vista?: number | TipoVista;

  @ApiPropertyOptional({
    enum: ORIGENES_ORDEN_VALIDOS,
    example: 'control remoto',
  })
  @IsOptional()
  @IsIn(ORIGENES_ORDEN_VALIDOS)
  origen?: OrigenOrden;

  @ApiPropertyOptional({
    description:
      'Codigo del dispositivo si no se envia por la cabecera x-device-code',
  })
  @IsOptional()
  @IsString()
  codigo_dispositivo?: string;

  @ApiPropertyOptional({
    description:
      'UUID de la persona cuando la orden proviene del administrador',
  })
  @IsOptional()
  @IsUUID()
  usuario_id?: string;
}

export class ConfigurarPausaDto {
  @ApiProperty({ example: 10, minimum: 1, maximum: 120 })
  @IsInt()
  @Min(1)
  @Max(120)
  minutos_pausa: number;
}

export interface ScreenStatePayload {
  currentSlide: number;
  isPaused: boolean;
  totalSlides: number;
  secondsPerSlide: number;
  lastUpdated: string;
  lastDataAt: string;
  connectionStatus: 'connected' | 'reconnecting' | 'disconnected';
  vistaActual: TipoVista;
  pausaHasta: string | null;
  ordenId?: string;
}
