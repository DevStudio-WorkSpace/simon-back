import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { SimonStoreService } from '../../database/simon-store.service';
import {
  ActividadRegistroRow,
  ActividadRow,
  AnuncioRow,
  ConfiguracionRow,
  MarquesinaRow,
  MarcacionCopiaRow,
  MetaRow,
  PantallaRow,
  PersonaRow,
  ServicioCopiaRow,
  SincronizacionRow,
} from '../../database/database.types';

@Injectable()
export class VistasRepository {
  constructor(private readonly store: SimonStoreService) {}

  now(): Date {
    return this.store.now();
  }

  async buscarPantallaPorCodigo(codigo: string): Promise<PantallaRow | null> {
    const pantallas = await this.store.list('pantallas');
    return (
      pantallas.find(
        (p) => p.codigo.toUpperCase() === codigo.trim().toUpperCase(),
      ) ?? null
    );
  }

  async listarPersonas(empresaId: string): Promise<PersonaRow[]> {
    return this.store.list('personas', empresaId);
  }

  async listarConfiguracion(empresaId: string): Promise<ConfiguracionRow[]> {
    return this.store.list('configuracion', empresaId);
  }

  async listarServicios(empresaId: string): Promise<ServicioCopiaRow[]> {
    return this.store.list('servicios_copia', empresaId);
  }

  async listarMarcaciones(empresaId: string): Promise<MarcacionCopiaRow[]> {
    return this.store.list('marcaciones_copia', empresaId);
  }

  async listarMetas(empresaId: string): Promise<MetaRow[]> {
    return this.store.list('metas', empresaId);
  }

  async guardarMetaMensual(
    empresaId: string,
    mesFecha: string,
    porcentaje: number,
  ): Promise<MetaRow> {
    const yearMonth = mesFecha.slice(0, 7);
    const metas = await this.store.list('metas', empresaId);
    const existente = metas.find((m) => m.mes.startsWith(yearMonth));
    const nowIso = this.now().toISOString();

    if (existente) {
      const actualizada = await this.store.updateById('metas', existente.id, {
        porcentaje,
      });
      return (
        actualizada ?? { ...existente, porcentaje, actualizado_en: nowIso }
      );
    }

    return this.store.insert('metas', {
      id: randomUUID(),
      empresa_id: empresaId,
      mes: `${yearMonth}-01`,
      porcentaje,
      creado_en: nowIso,
      actualizado_en: nowIso,
    });
  }

  async listarAnuncios(empresaId: string): Promise<AnuncioRow[]> {
    return this.store.list('anuncios', empresaId);
  }

  async guardarAnuncioPrincipal(
    empresaId: string,
    patch: {
      titulo?: string;
      descripcion?: string;
      responsables?: string;
      inicio?: string;
      fin?: string;
    },
  ): Promise<AnuncioRow> {
    const anuncios = await this.store.list('anuncios', empresaId);
    const nowIso = this.now().toISOString();
    const existente = anuncios[0];

    if (existente) {
      const actualizado = await this.store.updateById(
        'anuncios',
        existente.id,
        patch,
      );
      return actualizado ?? { ...existente, ...patch, actualizado_en: nowIso };
    }

    return this.store.insert('anuncios', {
      id: randomUUID(),
      empresa_id: empresaId,
      titulo: patch.titulo ?? 'Anuncio del día',
      descripcion: patch.descripcion ?? null,
      fecha_hora: nowIso,
      responsables: patch.responsables ?? null,
      inicio: patch.inicio ?? nowIso,
      fin: patch.fin ?? null,
      creado_en: nowIso,
      actualizado_en: nowIso,
    });
  }

  async listarMarquesina(empresaId: string): Promise<MarquesinaRow[]> {
    return this.store.list('marquesina', empresaId);
  }

  async reemplazarMarquesinaManual(
    empresaId: string,
    nuevosManuales: MarquesinaRow[],
  ): Promise<void> {
    await this.store.deleteWhere(
      'marquesina',
      (r) => r.empresa_id === empresaId && r.origen === 'manual',
    );
    await this.store.upsertMany('marquesina', nuevosManuales);
  }

  async listarActividades(empresaId: string): Promise<ActividadRow[]> {
    return this.store.list('actividades', empresaId);
  }

  async listarRegistrosActividades(
    empresaId: string,
  ): Promise<ActividadRegistroRow[]> {
    return this.store.list('actividad_registros', empresaId);
  }

  async listarSincronizaciones(
    empresaId: string,
  ): Promise<SincronizacionRow[]> {
    return this.store.list('sincronizaciones', empresaId);
  }
}
