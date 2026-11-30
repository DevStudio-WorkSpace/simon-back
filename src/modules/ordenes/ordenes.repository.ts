import { Injectable } from '@nestjs/common';
import { SimonStoreService } from '../../database/simon-store.service';
import {
  ConfiguracionRow,
  DispositivoRow,
  OrdenRow,
  PantallaEstadoRow,
  PantallaRow,
  PantallaVistaRow,
} from '../../database/database.types';

@Injectable()
export class OrdenesRepository {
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

  async listarVistasDePantalla(
    pantallaId: string,
    empresaId: string,
  ): Promise<PantallaVistaRow[]> {
    const vistas = await this.store.list('pantallas_vistas', empresaId);
    return vistas
      .filter((v) => v.pantalla_id === pantallaId)
      .sort((a, b) => a.orden - b.orden);
  }

  async buscarEstadoPantalla(
    pantallaId: string,
    empresaId: string,
  ): Promise<PantallaEstadoRow | null> {
    const estados = await this.store.list('pantallas_estado', empresaId);
    return estados.find((e) => e.pantalla_id === pantallaId) ?? null;
  }

  async insertarEstadoPantalla(
    estado: PantallaEstadoRow,
  ): Promise<PantallaEstadoRow> {
    return this.store.insert('pantallas_estado', estado);
  }

  async actualizarEstadoPantalla(
    id: string,
    patch: Partial<PantallaEstadoRow>,
  ): Promise<PantallaEstadoRow | null> {
    return this.store.updateById('pantallas_estado', id, patch);
  }

  async listarDispositivosDePantalla(
    pantallaId: string,
    empresaId: string,
  ): Promise<DispositivoRow[]> {
    const dispositivos = await this.store.list('dispositivos', empresaId);
    return dispositivos.filter((d) => d.pantalla_id === pantallaId);
  }

  async actualizarDispositivo(
    id: string,
    patch: Partial<DispositivoRow>,
  ): Promise<DispositivoRow | null> {
    return this.store.updateById('dispositivos', id, patch);
  }

  async insertarOrden(orden: OrdenRow): Promise<OrdenRow> {
    return this.store.insert('ordenes', orden);
  }

  async listarOrdenesDePantalla(
    pantallaId: string,
    empresaId: string,
  ): Promise<OrdenRow[]> {
    const ordenes = await this.store.list('ordenes', empresaId);
    return ordenes
      .filter((o) => o.pantalla_id === pantallaId)
      .sort((a, b) => b.creado_en.localeCompare(a.creado_en));
  }

  async listarConfiguracion(empresaId: string): Promise<ConfiguracionRow[]> {
    return this.store.list('configuracion', empresaId);
  }

  async guardarParametroConfiguracion(
    empresaId: string,
    clave: string,
    valor: string,
  ): Promise<ConfiguracionRow> {
    const actuales = await this.store.list('configuracion', empresaId);
    const existente = actuales.find((c) => c.clave === clave);
    const nowIso = this.now().toISOString();

    if (existente) {
      const actualizado = await this.store.updateById(
        'configuracion',
        existente.id,
        { valor },
      );
      return actualizado ?? { ...existente, valor, actualizado_en: nowIso };
    }

    const { randomUUID } = await import('node:crypto');
    return this.store.insert('configuracion', {
      id: randomUUID(),
      empresa_id: empresaId,
      clave,
      valor,
      creado_en: nowIso,
      actualizado_en: nowIso,
    });
  }
}
