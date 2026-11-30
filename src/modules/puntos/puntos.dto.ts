import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
} from 'class-validator';
import { ComponentePuntosDb } from '../../database/database.types';

export class CreateReglaPuntosDto {
  @ApiProperty({
    enum: ['puntualidad', 'asistencia', 'capacitacion', 'servicios'],
    example: 'puntualidad',
  })
  @IsIn(['puntualidad', 'asistencia', 'capacitacion', 'servicios'])
  componente: ComponentePuntosDb;

  @ApiProperty({ example: 'dia_puntual' })
  @IsString()
  @IsNotEmpty()
  evento: string;

  @ApiProperty({ example: 10 })
  @IsInt()
  puntos: number;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  provisional?: boolean;

  @ApiPropertyOptional({ example: '2026-11-01' })
  @IsOptional()
  @IsDateString()
  vigente_desde?: string;

  @ApiPropertyOptional({ example: '2026-12-31' })
  @IsOptional()
  @IsDateString()
  vigente_hasta?: string;
}

export class UpdateReglaPuntosDto {
  @ApiPropertyOptional({ example: 15 })
  @IsOptional()
  @IsInt()
  puntos?: number;

  @ApiPropertyOptional({ example: false })
  @IsOptional()
  @IsBoolean()
  provisional?: boolean;

  @ApiPropertyOptional({ example: '2026-12-31' })
  @IsOptional()
  @IsDateString()
  vigente_hasta?: string | null;
}

export class RecalcularPuntosDto {
  @ApiPropertyOptional({
    description: 'Mes a recalcular en formato YYYY-MM (por defecto el actual)',
    example: '2026-11',
  })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}$/, {
    message: 'El parametro mes debe tener el formato YYYY-MM.',
  })
  mes?: string;
}
