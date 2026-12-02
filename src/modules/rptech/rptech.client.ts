import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { CursorRpTech, RespuestaRpTech } from './rptech.types';

/**
 * Cliente de solo lectura de la funcion "simon-servicios" de RP-TECH.
 * La URL y la clave vienen de variables de entorno y nunca se versionan.
 */
@Injectable()
export class RpTechClient {
  constructor(private readonly config: ConfigService) {}

  configurado(): boolean {
    return !!this.url() && !!this.clave();
  }

  private url(): string {
    return this.config.get<string>('rptech.url') ?? '';
  }

  private clave(): string {
    return this.config.get<string>('rptech.clave') ?? '';
  }

  async servicios(cursor: CursorRpTech | null): Promise<RespuestaRpTech> {
    const destino = new URL(this.url());
    // El cursor va tal cual (con microsegundos): convertirlo con Date los perderia.
    if (cursor) {
      destino.searchParams.set('cambios_desde', cursor.cambios_desde);
      if (cursor.despues_de)
        destino.searchParams.set('despues_de', cursor.despues_de);
    }
    const segundos = this.config.get<number>('rptech.timeoutSegundos') ?? 15;
    const respuesta = await fetch(destino, {
      headers: { 'x-simon-clave': this.clave() },
      signal: AbortSignal.timeout(segundos * 1000),
    });
    if (!respuesta.ok) {
      throw new Error(`RP-TECH respondio ${respuesta.status}`);
    }
    const cuerpo = (await respuesta.json()) as Partial<RespuestaRpTech>;
    if (
      typeof cuerpo.generado_en !== 'string' ||
      !Array.isArray(cuerpo.servicios)
    ) {
      throw new Error('RP-TECH devolvio una respuesta con formato inesperado');
    }
    return {
      generado_en: cuerpo.generado_en,
      servicios: cuerpo.servicios,
      hay_mas: cuerpo.hay_mas === true,
      siguiente: cuerpo.siguiente ?? null,
    };
  }
}
