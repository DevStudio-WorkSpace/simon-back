import { mapearServicio, normalizarModalidad } from './rptech.mapper';
import type { ServicioRpTech } from './rptech.types';

const base: ServicioRpTech = {
  numero_orden: 'OS-2026-00152',
  fecha: '2026-11-25',
  hora: '10:00:00',
  tecnico_id: 'tec-1',
  tecnico: 'York Pérez',
  cliente: 'Jazmín S.A.C.',
  modalidad: 'En el local del cliente',
  modalidad_remota: false,
  tipo_servicio: 'Mantenimiento general',
  linea_maquina: 'DTF',
  estado: 'en_atencion',
  motivo_espera: null,
  posventa_pendiente: false,
  actualizado_en: '2026-11-25T15:00:00Z',
};

describe('mapearServicio (contrato RP-TECH, seccion 4)', () => {
  it.each([
    ['por_programar', 'Sin técnico'],
    ['programado', 'Programado'],
    ['en_atencion', 'Atendiendo'],
    ['atendido', 'Terminado'],
    ['cerrado', 'Cerrado'],
    ['anulado', 'Anulado'],
  ])('mapea el estado %s a %s', (origen, destino) => {
    const r = mapearServicio({ ...base, estado: origen });
    expect(r.ok && r.servicio.estado).toBe(destino);
  });

  it('una espera lleva su motivo', () => {
    const r = mapearServicio({
      ...base,
      estado: 'en_espera',
      motivo_espera: 'Pieza o repuesto',
    });
    expect(r.ok && r.servicio.estado).toBe('Espera');
    expect(r.ok && r.servicio.motivo_espera).toBe('Pieza o repuesto');
  });

  it('descarta una espera sin motivo, un estado desconocido o una fecha invalida', () => {
    expect(
      mapearServicio({ ...base, estado: 'en_espera', motivo_espera: ' ' }).ok,
    ).toBe(false);
    expect(mapearServicio({ ...base, estado: 'pausado' }).ok).toBe(false);
    expect(mapearServicio({ ...base, fecha: '25/11/2026' }).ok).toBe(false);
    expect(mapearServicio({ ...base, numero_orden: ' ' }).ok).toBe(false);
  });

  it('la prioridad siempre es Programado (RP-TECH no la tiene)', () => {
    const r = mapearServicio(base);
    expect(r.ok && r.servicio.prioridad).toBe('Programado');
  });

  it('recorta la hora a HH:MM y acepta servicios sin hora', () => {
    const conHora = mapearServicio(base);
    expect(conHora.ok && conHora.servicio.hora).toBe('10:00');
    const sinHora = mapearServicio({ ...base, hora: null });
    expect(sinHora.ok && sinHora.servicio.hora).toBeNull();
  });
});

describe('normalizarModalidad', () => {
  it('lleva las modalidades de RP-TECH a visita, remoto o taller', () => {
    expect(normalizarModalidad('En el local del cliente', false)).toBe(
      'visita',
    );
    expect(normalizarModalidad('En nuestro local', false)).toBe('taller');
    expect(normalizarModalidad('Remoto', false)).toBe('remoto');
    expect(normalizarModalidad('Cualquier nombre', true)).toBe('remoto');
    expect(normalizarModalidad(null, false)).toBe('visita');
  });
});
