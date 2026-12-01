import { Module } from '@nestjs/common';
import { RpTechClient } from './rptech.client';
import { RpTechSyncService } from './rptech.sync.service';

/** Conector de solo lectura con RP-TECH (servicios del dia). DatabaseModule es global. */
@Module({
  providers: [RpTechClient, RpTechSyncService],
  exports: [RpTechSyncService],
})
export class RpTechModule {}
