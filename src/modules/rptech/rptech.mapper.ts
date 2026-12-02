import type {
  EstadoServicioDb,
  ServicioCopiaRow,
} from '../../database/database.types';
import type { ServicioRpTech } from './rptech.types';

/**
 * Mapeo de estados definido en docs/contratos/rp-tech.md, seccion 4.
 * Los cerrados y anulados se guardan en la copia y se ocultan en las vistas.
 */
const ESTADOS: Record<string, EstadoServicioDb> = {
  por_programar: 'Sin técnico',
  programado: 'Programado',
  en_atencion: 'Atendiendo',
  en_espera: 'Espera',
  atendido: 'Terminado',
  cerrado: 'Cerrado',
  anulado: 'Anulado',
};

const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const HORA = /^\d{2}:\d{2}(:\d{2})?$/;

/** Las tres modalidades del manual: visita, remoto o taller. */
export function normalizarModalidad(
  nombre: string | null,
  remota: boolean,
): string {
  if (remota) return 'remoto';
  const n = (nombre ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  if (n.includes('remot')) return 'remoto';
  if (n.includes('nuestro local') || n.includes('taller')) return 'taller';
  return 'visita';
}

export type ServicioMapeado = Omit<
  ServicioCopiaRow,
  | 'id'
  | 'empresa_id'
  | 'creado_en'
  | 'actualizado_en'
  | 'persona_id'
  | 'sincronizado_en'
> & { rptech_tecnico_id: string | null; rptech_tecnico: string | null };

export type ResultadoMapeo =
  { ok: true; servicio: ServicioMapeado } | { ok: false; error: string };

/**
 * Convierte una fila de RP-TECH en una fila de servicios_copia.
 * Una fila invalida se descarta con su motivo: no se escribe a medias.
 * La prioridad no existe en RP-TECH: siempre `Programado` (seccion 5).
 */
export function mapearServicio(fila: ServicioRpTech): ResultadoMapeo {
  const numero = fila.numero_orden?.trim();
  if (!numero) return { ok: false, error: 'servicio sin numero_orden' };
  const estado = ESTADOS[fila.estado];
  if (!estado) {
    return {
      ok: false,
      error: `${numero}: estado desconocido "${fila.estado}"`,
    };
  }
  if (!fila.fecha || !FECHA.test(fila.fecha)) {
    return { ok: false, error: `${numero}: fecha invalida` };
  }
  if (estado === 'Espera' && !fila.motivo_espera?.trim()) {
    return { ok: false, error: `${numero}: en espera sin motivo` };
  }
  const hora = fila.hora && HORA.test(fila.hora) ? fila.hora.slice(0, 5) : null;

  return {
    ok: true,
    servicio: {
      numero_orden: numero,
      fecha: fila.fecha,
      hora,
      prioridad: 'Programado',
      cliente: fila.cliente?.trim() || null,
      modalidad: normalizarModalidad(fila.modalidad, fila.modalidad_remota),
      tipo_servicio: fila.tipo_servicio?.trim() || null,
      linea_maquina: fila.linea_maquina?.trim() || null,
      estado,
      motivo_espera: estado === 'Espera' ? fila.motivo_espera!.trim() : null,
      posventa_pendiente: !!fila.posventa_pendiente,
      rptech_tecnico_id: fila.tecnico_id,
      rptech_tecnico: fila.tecnico?.trim() || null,
    },
  };
}
