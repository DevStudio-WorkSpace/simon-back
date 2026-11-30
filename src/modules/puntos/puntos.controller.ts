import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { PuntosService } from './puntos.service';
import {
  CreateReglaPuntosDto,
  RecalcularPuntosDto,
  UpdateReglaPuntosDto,
} from './puntos.dto';

@ApiTags('Puntos')
@Controller('puntos')
export class PuntosController {
  constructor(private readonly puntosService: PuntosService) {}

  @Get('reglas')
  @ApiOperation({ summary: 'Lista las reglas configurables de puntos' })
  listarReglas() {
    return this.puntosService.listarReglas();
  }

  @Post('reglas')
  @ApiOperation({ summary: 'Crea una nueva regla configurable de puntos' })
  crearRegla(@Body() dto: CreateReglaPuntosDto) {
    return this.puntosService.crearRegla(dto);
  }

  @Patch('reglas/:id')
  @ApiOperation({ summary: 'Actualiza el puntaje o vigencia de una regla' })
  actualizarRegla(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateReglaPuntosDto,
  ) {
    return this.puntosService.actualizarRegla(id, dto);
  }

  @Post('recalcular')
  @ApiOperation({
    summary: 'Recalcula y registra los puntos con su origen de trazabilidad',
  })
  recalcular(@Body() dto: RecalcularPuntosDto) {
    return this.puntosService.recalcularPuntos(dto);
  }

  @Get('resumen')
  @ApiOperation({
    summary:
      'Devuelve el calculo mensual por persona con Actitud, Aptitud, Mas pesa y Crecio',
  })
  @ApiQuery({ name: 'mes', required: false, example: '2026-11' })
  obtenerResumen(@Query('mes') mes?: string) {
    return this.puntosService.obtenerResumenMensual(mes);
  }

  @Get('persona/:personaId')
  @ApiOperation({
    summary: 'Lista el detalle de puntos asignados a una persona con su origen',
  })
  @ApiQuery({ name: 'mes', required: false, example: '2026-11' })
  obtenerPorPersona(
    @Param('personaId', ParseUUIDPipe) personaId: string,
    @Query('mes') mes?: string,
  ) {
    return this.puntosService.obtenerPuntosPorPersona(personaId, mes);
  }
}
