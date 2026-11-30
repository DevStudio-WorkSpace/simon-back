import { Module } from '@nestjs/common';
import { ActividadesController } from './actividades.controller';
import { ActividadesService } from './actividades.service';
import { ActividadesRepository } from './actividades.repository';

@Module({
  controllers: [ActividadesController],
  providers: [ActividadesRepository, ActividadesService],
  exports: [ActividadesService],
})
export class ActividadesModule {}
