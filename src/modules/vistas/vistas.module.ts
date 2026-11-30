import { Module } from '@nestjs/common';
import { VistasController } from './vistas.controller';
import { VistasService } from './vistas.service';
import { VistasRepository } from './vistas.repository';
import { OrdenesModule } from '../ordenes/ordenes.module';
import { PuntosModule } from '../puntos/puntos.module';

@Module({
  imports: [OrdenesModule, PuntosModule],
  controllers: [VistasController],
  providers: [VistasRepository, VistasService],
  exports: [VistasService],
})
export class VistasModule {}
