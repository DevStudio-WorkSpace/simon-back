import { Module } from '@nestjs/common';
import { OrdenesController } from './ordenes.controller';
import { OrdenesService } from './ordenes.service';
import { OrdenesRepository } from './ordenes.repository';

@Module({
  controllers: [OrdenesController],
  providers: [OrdenesRepository, OrdenesService],
  exports: [OrdenesService],
})
export class OrdenesModule {}
