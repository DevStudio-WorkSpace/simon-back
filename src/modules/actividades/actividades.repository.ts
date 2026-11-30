import { Injectable } from '@nestjs/common';
import { SimonStoreService } from '../../database/simon-store.service';
import {
  ActividadRegistroRow,
  ActividadRow,
  PersonaRow,
} from '../../database/database.types';

@Injectable()
export class ActividadesRepository {
  constructor(private readonly store: SimonStoreService) {}

  getDefaultEmpresaId(): string {
    return this.store.getDefaultEmpresaId();
  }

  now(): Date {
    return this.store.now();
  }

  async listarActividades(empresaId: string): Promise<ActividadRow[]> {
    return this.store.list('actividades', empresaId);
  }

  async buscarActividadPorId(id: string): Promise<ActividadRow | null> {
    return this.store.findById('actividades', id);
  }

  async insertarActividad(actividad: ActividadRow): Promise<ActividadRow> {
    return this.store.insert('actividades', actividad);
  }

  async actualizarActividad(
    id: string,
    patch: Partial<ActividadRow>,
  ): Promise<ActividadRow | null> {
    return this.store.updateById('actividades', id, patch);
  }

  async listarRegistrosPorEmpresa(
    empresaId: string,
  ): Promise<ActividadRegistroRow[]> {
    return this.store.list('actividad_registros', empresaId);
  }

  async listarRegistrosPorActividad(
    actividadId: string,
    empresaId: string,
  ): Promise<ActividadRegistroRow[]> {
    const todos = await this.store.list('actividad_registros', empresaId);
    return todos
      .filter((r) => r.actividad_id === actividadId)
      .sort((a, b) => a.creado_en.localeCompare(b.creado_en));
  }

  async insertarRegistro(
    registro: ActividadRegistroRow,
  ): Promise<ActividadRegistroRow> {
    return this.store.insert('actividad_registros', registro);
  }

  async buscarPersonaPorId(id: string): Promise<PersonaRow | null> {
    return this.store.findById('personas', id);
  }

  async listarPersonas(empresaId: string): Promise<PersonaRow[]> {
    return this.store.list('personas', empresaId);
  }
}
