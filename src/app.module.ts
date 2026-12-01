import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { configurations } from './config/configuration';
import { validateEnv } from './config/env.validation';
import { DatabaseModule } from './database/database.module';
import { HealthModule } from './health/health.module';
import { PuntosModule } from './modules/puntos/puntos.module';
import { ActividadesModule } from './modules/actividades/actividades.module';
import { OrdenesModule } from './modules/ordenes/ordenes.module';
import { VistasModule } from './modules/vistas/vistas.module';
import { RpTechModule } from './modules/rptech/rptech.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      load: configurations,
      validate: validateEnv,
      envFilePath: ['.env.local', '.env'],
    }),
    DatabaseModule,
    HealthModule,
    PuntosModule,
    ActividadesModule,
    OrdenesModule,
    VistasModule,
    RpTechModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
