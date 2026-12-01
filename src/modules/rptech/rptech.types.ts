/**
 * Fila que entrega RP-TECH en la funcion "simon-servicios".
 * Contrato del lado de RP-TECH: docs/contrato-simon.md (rp-tech-backend).
 */
export interface ServicioRpTech {
  numero_orden: string;
  fecha: string;
  hora: string | null;
  tecnico_id: string | null;
  tecnico: string | null;
  cliente: string | null;
  modalidad: string | null;
  modalidad_remota: boolean;
  tipo_servicio: string | null;
  linea_maquina: string | null;
  estado: string;
  motivo_espera: string | null;
  posventa_pendiente: boolean;
  actualizado_en: string;
}

/** Posicion desde la que se pide: instante y, al seguir una pagina, el ultimo numero entregado. */
export interface CursorRpTech {
  cambios_desde: string;
  despues_de?: string | null;
}

export interface RespuestaRpTech {
  generado_en: string;
  servicios: ServicioRpTech[];
  /** Quedan mas servicios: pedir de nuevo con `siguiente`. */
  hay_mas: boolean;
  siguiente: CursorRpTech | null;
}
