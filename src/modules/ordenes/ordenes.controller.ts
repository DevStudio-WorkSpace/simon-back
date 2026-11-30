import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiHeader,
  ApiOperation,
  ApiParam,
  ApiSecurity,
  ApiTags,
} from '@nestjs/swagger';
import { OrdenesService } from './ordenes.service';
import { ConfigurarPausaDto, CrearOrdenDto } from './ordenes.dto';

@ApiTags('Órdenes de pantalla')
@Controller('pantallas')
export class OrdenesController {
  constructor(private readonly ordenesService: OrdenesService) {}

  @Post(':codigo/ordenes')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Envia una orden a la pantalla (anterior, siguiente, pausa, play, ir_a)',
  })
  @ApiParam({ name: 'codigo', example: 'TV-SALA-01' })
  @ApiSecurity('device-code')
  @ApiBearerAuth('admin-session')
  @ApiHeader({
    name: 'x-device-code',
    required: false,
    description: 'Codigo del control remoto o botonera autorizada',
  })
  enviarOrden(
    @Param('codigo') codigo: string,
    @Body() dto: CrearOrdenDto,
    @Headers('x-device-code') deviceCodeHeader?: string,
    @Headers('authorization') authorizationHeader?: string,
  ) {
    return this.ordenesService.procesarOrden(codigo, dto, {
      deviceCodeHeader,
      authorizationHeader,
    });
  }

  @Get(':codigo/ordenes')
  @ApiOperation({
    summary: 'Consulta el historial de ordenes registradas en una pantalla',
  })
  @ApiParam({ name: 'codigo', example: 'TV-SALA-01' })
  listarOrdenes(@Param('codigo') codigo: string) {
    return this.ordenesService.listarHistorialOrdenes(codigo);
  }

  @Patch(':codigo/configuracion/pausa')
  @ApiOperation({
    summary: 'Actualiza los minutos de levantamiento automatico de pausa',
  })
  @ApiBearerAuth('admin-session')
  configurarPausa(
    @Param('codigo') codigo: string,
    @Body() dto: ConfigurarPausaDto,
    @Headers('authorization') authorizationHeader?: string,
  ) {
    return this.ordenesService.configurarTiempoPausa(codigo, dto, {
      authorizationHeader,
    });
  }
}
