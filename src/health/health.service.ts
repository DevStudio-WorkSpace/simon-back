import { Injectable } from '@nestjs/common';

export interface HealthStatus {
  status: 'ok';
  uptime: number;
  timestamp: string;
}

/**
 * Endpoint de salud del backend.
 * No expone informacion sensible: se usa para verificar que el proceso
 * responde correctamente (por ejemplo desde un balanceador o un job).
 */
@Injectable()
export class HealthService {
  check(): HealthStatus {
    return {
      status: 'ok',
      uptime: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
    };
  }
}
