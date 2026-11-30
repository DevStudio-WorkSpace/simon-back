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
import { ActividadesService } from './actividades.service';
import {
  AsignarActividadDto,
  BitacoraRegistroDto,
  CambiarEstadoActividadDto,
  CreateActividadDto,
} from './actividades.dto';

@ApiTags('Actividades internas')
@Controller('actividades')
export class ActividadesController {
  constructor(private readonly actividadesService: ActividadesService) {}

  @Get()
  @ApiOperation({ summary: 'Lista las actividades internas' })
  @ApiQuery({ name: 'incluirValidadas', required: false, type: Boolean })
  listar(@Query('incluirValidadas') incluirValidadas?: string) {
    return this.actividadesService.listarActividades(
      incluirValidadas === 'true',
    );
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Obtiene el detalle de una actividad interna con su bitacora',
  })
  obtener(@Param('id', ParseUUIDPipe) id: string) {
    return this.actividadesService.obtenerActividadConBitacora(id);
  }

  @Get(':id/bitacora')
  @ApiOperation({ summary: 'Lista la bitacora completa de una actividad' })
  listarBitacora(@Param('id', ParseUUIDPipe) id: string) {
    return this.actividadesService.listarBitacora(id);
  }

  @Post()
  @ApiOperation({ summary: 'Crea una actividad interna' })
  crear(@Body() dto: CreateActividadDto) {
    return this.actividadesService.crearActividad(dto);
  }

  @Patch(':id/asignar')
  @ApiOperation({
    summary: 'Asigna o reasigna el responsable de una actividad',
  })
  asignar(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AsignarActividadDto,
  ) {
    return this.actividadesService.asignarActividad(id, dto);
  }

  @Patch(':id/estado')
  @ApiOperation({
    summary:
      'Cambia el estado de una actividad exigiendo su registro obligatorio en bitacora',
  })
  cambiarEstado(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CambiarEstadoActividadDto,
  ) {
    return this.actividadesService.cambiarEstado(id, dto);
  }

  @Post(':id/bitacora')
  @ApiOperation({
    summary: 'Registra un avance en la bitacora de la actividad',
  })
  registrarAvance(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: BitacoraRegistroDto,
  ) {
    return this.actividadesService.registrarAvanceBitacora(id, dto);
  }
}
