import { Injectable } from '@nestjs/common';
import { SimonStoreService } from '../../database/simon-store.service';
import {
  ConfiguracionRow,
  MarcacionCopiaRow,
  NotaCopiaRow,
  PersonaRow,
  PuntoRow,
  ReglaPuntosRow,
  ServicioCopiaRow,
} from '../../database/database.types';

@Injectable()
export class PuntosRepository {
  constructor(private readonly store: SimonStoreService) {}

  getDefaultEmpresaId(): string {
    return this.store.getDefaultEmpresaId();
  }

  now(): Date {
    return this.store.now();
  }

  async listarReglas(empresaId: string): Promise<ReglaPuntosRow[]> {
    return this.store.list('reglas_puntos', empresaId);
  }

  async buscarReglaPorId(id: string): Promise<ReglaPuntosRow | null> {
    return this.store.findById('reglas_puntos', id);
  }

  async insertarRegla(regla: ReglaPuntosRow): Promise<ReglaPuntosRow> {
    return this.store.insert('reglas_puntos', regla);
  }

  async actualizarRegla(
    id: string,
    patch: Partial<ReglaPuntosRow>,
  ): Promise<ReglaPuntosRow | null> {
    return this.store.updateById('reglas_puntos', id, patch);
  }

  async listarPersonas(empresaId: string): Promise<PersonaRow[]> {
    return this.store.list('personas', empresaId);
  }

  async listarConfiguracion(empresaId: string): Promise<ConfiguracionRow[]> {
    return this.store.list('configuracion', empresaId);
  }

  async listarMarcaciones(empresaId: string): Promise<MarcacionCopiaRow[]> {
    return this.store.list('marcaciones_copia', empresaId);
  }

  async listarNotas(empresaId: string): Promise<NotaCopiaRow[]> {
    return this.store.list('notas_copia', empresaId);
  }

  async listarServicios(empresaId: string): Promise<ServicioCopiaRow[]> {
    return this.store.list('servicios_copia', empresaId);
  }

  async listarPuntos(empresaId: string): Promise<PuntoRow[]> {
    return this.store.list('puntos', empresaId);
  }

  async reemplazarPuntosDeEmpresa(
    empresaId: string,
    nuevosPuntos: PuntoRow[],
    yearMonth?: string,
  ): Promise<void> {
    if (yearMonth) {
      await this.store.deleteWhere(
        'puntos',
        (row) =>
          row.empresa_id === empresaId && row.fecha.startsWith(yearMonth),
      );
      const filtrados = nuevosPuntos.filter((p) =>
        p.fecha.startsWith(yearMonth),
      );
      await this.store.upsertMany('puntos', filtrados);
      return;
    }

    await this.store.deleteWhere(
      'puntos',
      (row) => row.empresa_id === empresaId,
      {
        empresa_id: empresaId,
      },
    );
    await this.store.upsertMany('puntos', nuevosPuntos);
  }
}
