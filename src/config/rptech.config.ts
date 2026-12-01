import { registerAs } from '@nestjs/config';

/**
 * Conexion de solo lectura con RP-TECH (funcion "simon-servicios").
 * Sin RP_TECH_URL y RP_TECH_CLAVE el conector queda apagado.
 */
export interface RpTechConfig {
  url: string;
  clave: string;
  intervaloSegundos: number;
  margenSegundos: number;
  timeoutSegundos: number;
  crearPersonas: boolean;
}

const entero = (valor: string | undefined, porDefecto: number): number => {
  const n = Number.parseInt(valor ?? '', 10);
  return Number.isInteger(n) && n > 0 ? n : porDefecto;
};

export const rptechConfig = registerAs('rptech', (): RpTechConfig => ({
  url: process.env.RP_TECH_URL ?? '',
  clave: process.env.RP_TECH_CLAVE ?? '',
  // El manual pide que un servicio aparezca en menos de un minuto.
  intervaloSegundos: entero(process.env.RP_TECH_INTERVALO_SEGUNDOS, 30),
  margenSegundos: entero(process.env.RP_TECH_MARGEN_SEGUNDOS, 5),
  timeoutSegundos: entero(process.env.RP_TECH_TIMEOUT_SEGUNDOS, 15),
  crearPersonas: process.env.RP_TECH_CREAR_PERSONAS !== 'false',
}));
