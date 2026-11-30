import { Module } from '@nestjs/common';
import { PuntosController } from './puntos.controller';
import { PuntosService } from './puntos.service';
import { PuntosRepository } from './puntos.repository';

@Module({
  controllers: [PuntosController],
  providers: [PuntosRepository, PuntosService],
  exports: [PuntosService],
})
export class PuntosModule {}
