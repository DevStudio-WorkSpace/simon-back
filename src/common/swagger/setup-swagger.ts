import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

/**
 * Monta la documentacion OpenAPI unicamente fuera de produccion,
 * segun el requerimiento de seguridad de T06.
 */
export function setupSwagger(
  app: INestApplication,
  configService: ConfigService,
): boolean {
  const nodeEnv = configService.get<string>('app.nodeEnv') ?? 'development';
  if (nodeEnv === 'production') {
    return false;
  }

  const apiPrefix = configService.get<string>('app.apiPrefix') ?? 'api';
  const swaggerConfig = new DocumentBuilder()
    .setTitle('SIMON Backend API')
    .setDescription(
      'API de pantallas informativas, vistas calculadas, ordenes de control, actividades internas y puntos de SIMON.',
    )
    .setVersion('1.0.0')
    .addBearerAuth(
      { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
      'admin-session',
    )
    .addApiKey(
      { type: 'apiKey', in: 'header', name: 'x-device-code' },
      'device-code',
    )
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup(`${apiPrefix}/docs`, app, document);
  return true;
}
