export type RolPersona =
  'tecnico' | 'coordinacion' | 'administrativo' | 'gerencia';

export type TipoVista =
  'servicios' | 'puntualidad' | 'ranking' | 'meta' | 'anuncio' | 'actividades';

export type AccionOrden = 'anterior' | 'siguiente' | 'pausa' | 'play' | 'ir_a';

export type OrigenOrden = 'control remoto' | 'botonera' | 'administrador';

export type PrioridadServicioDb = 'Urgente' | 'Programado';

export type EstadoServicioDb =
  | 'Sin técnico'
  | 'Programado'
  | 'Atendiendo'
  | 'Espera'
  | 'Terminado'
  | 'Cerrado'
  | 'Anulado';

export type EstadoMarcacionDb = 'a_tiempo' | 'tardanza' | 'falta';

export type ComponentePuntosDb =
  'puntualidad' | 'asistencia' | 'capacitacion' | 'servicios';

export type TipoMarquesinaDb =
  'urgente' | 'alerta' | 'anuncio' | 'por_mejorar' | 'logro';

export type OrigenMarquesinaDb = 'manual' | 'automatico';

export type EstadoActividadDb =
  | 'asignada'
  | 'en_curso'
  | 'pausada_por_servicio'
  | 'bloqueada'
  | 'lista_para_revision'
  | 'validada';

export type AccionBitacoraDb =
  | 'inicio'
  | 'avance'
  | 'pausa'
  | 'retoma'
  | 'bloqueo'
  | 'entrega'
  | 'validacion';

export type FuenteSincronizacionDb = 'rp-tech' | 'sinot' | 'notas-sheet';

export type ResultadoSincronizacionDb = 'en_proceso' | 'exitosa' | 'fallida';

export interface BaseEntityRow {
  id: string;
  empresa_id: string;
  creado_en: string;
  actualizado_en: string;
}

export interface PersonaRow extends BaseEntityRow {
  nombre_mostrar: string;
  rol: RolPersona;
  activo: boolean;
  rptech_id: string | null;
  sinot_id: string | null;
  nombre_en_notas: string | null;
}

export interface PantallaRow extends BaseEntityRow {
  codigo: string;
  nombre: string;
  ubicacion: string | null;
  activa: boolean;
}

export interface PantallaVistaRow extends BaseEntityRow {
  pantalla_id: string;
  tipo: TipoVista;
  orden: number;
  segundos: number;
  activa: boolean;
}

export interface PantallaEstadoRow extends BaseEntityRow {
  pantalla_id: string;
  vista_actual: TipoVista;
  en_pausa: boolean;
  pausa_hasta: string | null;
}

export interface DispositivoRow extends BaseEntityRow {
  pantalla_id: string;
  codigo_hash: string;
  activo: boolean;
  ultimo_uso: string | null;
}

export interface OrdenRow extends BaseEntityRow {
  pantalla_id: string;
  vista: TipoVista | null;
  accion: AccionOrden;
  origen: OrigenOrden;
  dispositivo_id: string | null;
  usuario_id: string | null;
}

export interface ServicioCopiaRow extends BaseEntityRow {
  numero_orden: string;
  fecha: string;
  hora: string | null;
  prioridad: PrioridadServicioDb;
  persona_id: string | null;
  cliente: string | null;
  modalidad: string | null;
  tipo_servicio: string | null;
  linea_maquina: string | null;
  estado: EstadoServicioDb;
  motivo_espera: string | null;
  posventa_pendiente: boolean;
  sincronizado_en: string;
}

export interface MarcacionCopiaRow extends BaseEntityRow {
  persona_id: string | null;
  fecha: string;
  hora_entrada: string | null;
  estado: EstadoMarcacionDb;
  minutos_tardanza: number | null;
  sincronizado_en: string;
}

export interface NotaCopiaRow extends BaseEntityRow {
  persona_id: string | null;
  actividad: string;
  fecha: string;
  nota: string | null;
  sincronizado_en: string;
}

export interface ReglaPuntosRow extends BaseEntityRow {
  componente: ComponentePuntosDb;
  evento: string;
  puntos: number;
  provisional: boolean;
  vigente_desde: string;
  vigente_hasta: string | null;
}

export interface PuntoRow extends BaseEntityRow {
  persona_id: string;
  regla_id: string | null;
  puntos: number;
  origen_tipo: string;
  origen_id: string | null;
  fecha: string;
}

export interface MetaRow extends BaseEntityRow {
  mes: string;
  porcentaje: number;
}

export interface AnuncioRow extends BaseEntityRow {
  titulo: string;
  descripcion: string | null;
  fecha_hora: string | null;
  responsables: string | null;
  inicio: string | null;
  fin: string | null;
}

export interface MarquesinaRow extends BaseEntityRow {
  tipo: TipoMarquesinaDb;
  texto: string;
  origen: OrigenMarquesinaDb;
  inicio: string | null;
  fin: string | null;
  activa: boolean;
}

export interface ActividadRow extends BaseEntityRow {
  titulo: string;
  responsable_id: string | null;
  estado: EstadoActividadDb;
  siguiente_paso: string | null;
  condicion_para_tomar: string | null;
  creada_por: string | null;
  validada_por: string | null;
  validada_en: string | null;
}

export interface ActividadRegistroRow extends BaseEntityRow {
  actividad_id: string;
  autor_id: string | null;
  accion: AccionBitacoraDb;
  que_hizo: string | null;
  pendiente: string | null;
  motivo: string | null;
  siguiente_paso: string | null;
}

export interface SincronizacionRow extends BaseEntityRow {
  fuente: FuenteSincronizacionDb;
  inicio: string;
  fin: string | null;
  resultado: ResultadoSincronizacionDb;
  filas: number;
  error: string | null;
}

export interface ConfiguracionRow extends BaseEntityRow {
  clave: string;
  valor: string | null;
}

export interface SimonDataset {
  personas: PersonaRow[];
  pantallas: PantallaRow[];
  pantallas_vistas: PantallaVistaRow[];
  pantallas_estado: PantallaEstadoRow[];
  dispositivos: DispositivoRow[];
  ordenes: OrdenRow[];
  servicios_copia: ServicioCopiaRow[];
  marcaciones_copia: MarcacionCopiaRow[];
  notas_copia: NotaCopiaRow[];
  reglas_puntos: ReglaPuntosRow[];
  puntos: PuntoRow[];
  metas: MetaRow[];
  anuncios: AnuncioRow[];
  marquesina: MarquesinaRow[];
  actividades: ActividadRow[];
  actividad_registros: ActividadRegistroRow[];
  sincronizaciones: SincronizacionRow[];
  configuracion: ConfiguracionRow[];
}

export interface SimonSupabaseDatabase {
  public: {
    Tables: {
      [K in keyof SimonDataset]: {
        Row: SimonDataset[K][number];
        Insert: Partial<SimonDataset[K][number]>;
        Update: Partial<SimonDataset[K][number]>;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
