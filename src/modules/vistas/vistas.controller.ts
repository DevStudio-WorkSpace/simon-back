import { Body, Controller, Get, Param, Patch } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import { VistasService } from './vistas.service';
import { OrdenesService } from '../ordenes/ordenes.service';
import { UpdateScreenDataDto } from './vistas.dto';

@ApiTags('Pantalla y Vistas')
@Controller('pantallas')
export class VistasController {
  constructor(
    private readonly vistasService: VistasService,
    private readonly ordenesService: OrdenesService,
  ) {}

  @Get(':codigo/datos')
  @ApiOperation({
    summary:
      'Entrega el paquete completo de las 6 vistas calculadas, marquesina y estado',
  })
  @ApiParam({ name: 'codigo', example: 'TV-SALA-01' })
  obtenerDatosCompletos(@Param('codigo') codigo: string) {
    return this.vistasService.obtenerDatosCompletosPantalla(codigo);
  }

  @Patch(':codigo/datos')
  @ApiOperation({
    summary:
      'Actualiza meta mensual, anuncio o mensajes manuales desde el administrador',
  })
  @ApiParam({ name: 'codigo', example: 'TV-SALA-01' })
  actualizarDatos(
    @Param('codigo') codigo: string,
    @Body() dto: UpdateScreenDataDto,
  ) {
    return this.vistasService.actualizarDatosAdministrador(codigo, dto);
  }

  @Get(':codigo/estado')
  @ApiOperation({
    summary: 'Devuelve el estado actual de reproduccion y pausa de la pantalla',
  })
  @ApiParam({ name: 'codigo', example: 'TV-SALA-01' })
  obtenerEstado(@Param('codigo') codigo: string) {
    return this.ordenesService.obtenerEstadoPantalla(codigo);
  }

  @Get(':codigo/sincronizacion')
  @ApiOperation({
    summary: 'Devuelve el estado de ultima sincronizacion con fuentes externas',
  })
  @ApiParam({ name: 'codigo', example: 'TV-SALA-01' })
  obtenerSincronizacion(@Param('codigo') codigo: string) {
    return this.vistasService.obtenerEstadoSincronizacion(codigo);
  }

  @Get(':codigo/vistas/servicios')
  @ApiOperation({
    summary: 'Vista 1/6: Servicios de hoy calculados y ordenados',
  })
  obtenerServicios(@Param('codigo') codigo: string) {
    return this.vistasService.obtenerServicios(codigo);
  }

  @Get(':codigo/vistas/puntualidad')
  @ApiOperation({
    summary:
      'Vista 2/6: Puntualidad de hoy sin exponer nombres de llegadas tarde',
  })
  obtenerPuntualidad(@Param('codigo') codigo: string) {
    return this.vistasService.obtenerPuntualidad(codigo);
  }

  @Get(':codigo/vistas/ranking')
  @ApiOperation({ summary: 'Vista 3/6: Top 3 del ranking mensual' })
  obtenerRanking(@Param('codigo') codigo: string) {
    return this.vistasService.obtenerRanking(codigo);
  }

  @Get(':codigo/vistas/meta')
  @ApiOperation({ summary: 'Vista 4/6: Meta comercial en porcentaje e hitos' })
  obtenerMeta(@Param('codigo') codigo: string) {
    return this.vistasService.obtenerMeta(codigo);
  }

  @Get(':codigo/vistas/anuncio')
  @ApiOperation({ summary: 'Vista 5/6: Anuncio protagonista vigente' })
  obtenerAnuncio(@Param('codigo') codigo: string) {
    return this.vistasService.obtenerAnuncioProtagonista(codigo);
  }

  @Get(':codigo/anuncios')
  @ApiOperation({ summary: 'Lista los anuncios vigentes para rotacion en TV' })
  obtenerAnuncios(@Param('codigo') codigo: string) {
    return this.vistasService.obtenerAnuncios(codigo);
  }

  @Get(':codigo/vistas/actividades')
  @ApiOperation({
    summary: 'Vista 6/6: Actividades internas activas y disponible para tomar',
  })
  obtenerActividades(@Param('codigo') codigo: string) {
    return this.vistasService.obtenerActividadesVista(codigo);
  }

  @Get(':codigo/actividades/bitacora')
  @ApiOperation({ summary: 'Lista la bitacora resumida de la pantalla' })
  obtenerBitacoraGeneral(@Param('codigo') codigo: string) {
    return this.vistasService.obtenerBitacoraPantalla(codigo);
  }

  @Get(':codigo/actividades/:id/bitacora')
  @ApiOperation({
    summary: 'Lista la bitacora de una actividad especifica desde la pantalla',
  })
  obtenerBitacoraPorActividad(
    @Param('codigo') codigo: string,
    @Param('id') id: string,
  ) {
    return this.vistasService.obtenerBitacoraPantalla(codigo, id);
  }

  @Get(':codigo/marquesina')
  @ApiOperation({
    summary:
      'Mensajes de marquesina: manuales vigentes + automaticos de urgente y sin tecnico',
  })
  obtenerMarquesina(@Param('codigo') codigo: string) {
    return this.vistasService.obtenerMarquesina(codigo);
  }
}
