import { randomUUID } from 'node:crypto';
import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SimonStoreService } from '../../database/simon-store.service';
import { SupabaseService } from '../../database/supabase.service';
import type {
  ConfiguracionRow,
  PersonaRow,
  ServicioCopiaRow,
  SincronizacionRow,
} from '../../database/database.types';
import { RpTechClient } from './rptech.client';
import { mapearServicio } from './rptech.mapper';
import type { CursorRpTech } from './rptech.types';

const CLAVE_CURSOR = 'rptech.cursor';
// Paginas por ciclo: si quedan mas, el ciclo siguiente continua desde el cursor.
const MAX_PAGINAS_POR_CICLO = 20;

/**
 * Sincronizacion periodica RP-TECH -> servicios_copia (docs/contratos/rp-tech.md).
 *
 * - Pide solo lo que cambio desde la ultima copia exitosa (cursor en
 *   `configuracion`), para gastar poca transferencia aunque consulte cada
 *   pocos segundos. La primera vez hace la carga inicial.
 * - Sigue las paginas de RP-TECH (hay_mas / siguiente). El cursor se guarda
 *   despues de cada pagina guardada: si algo falla, se retoma desde ahi.
 * - Cada ciclo queda en `sincronizaciones` (en_proceso -> exitosa | fallida).
 * - Si RP-TECH falla, la copia y el cursor no se tocan.
 * - Una fila invalida se descarta con su motivo; las validas se guardan.
 * - La copia es incremental: nunca borra filas.
 * - El tecnico se vincula por `personas.rptech_id`. Si llega un tecnico de
 *   RP-TECH sin persona en SIMON, se crea (rol tecnico) para que la pantalla
 *   no lo muestre como "Sin tecnico". Se puede apagar con
 *   RP_TECH_CREAR_PERSONAS=false.
 */
@Injectable()
export class RpTechSyncService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger('RpTechSync');
  private timer: NodeJS.Timeout | undefined;
  private corriendo = false;

  constructor(
    private readonly store: SimonStoreService,
    private readonly supabase: SupabaseService,
    private readonly config: ConfigService,
    private readonly cliente: RpTechClient,
  ) {}

  onModuleInit(): void {
    if (!this.cliente.configurado()) {
      this.logger.log(
        'RP-TECH sin configurar (RP_TECH_URL / RP_TECH_CLAVE): no se sincroniza.',
      );
      return;
    }
    if (!this.supabase.isConfigured()) {
      // Sin base de datos se trabaja en memoria: los servicios de prueba se
      // reemplazan por los reales para no mezclarlos en la pantalla.
      void this.store.deleteWhere('servicios_copia', () => true);
    }
    const segundos = this.config.get<number>('rptech.intervaloSegundos') ?? 30;
    void this.sincronizar();
    this.timer = setInterval(() => void this.sincronizar(), segundos * 1000);
    this.logger.log(`Sincronizando RP-TECH cada ${segundos} s.`);
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  /** Un ciclo de sincronizacion. No se solapan: si uno sigue en curso, se omite. */
  async sincronizar(): Promise<SincronizacionRow | null> {
    if (this.corriendo) return null;
    this.corriendo = true;
    const empresaId = this.store.getDefaultEmpresaId();
    const inicio = this.store.now().toISOString();
    let registro = await this.store.insert('sincronizaciones', {
      id: randomUUID(),
      empresa_id: empresaId,
      creado_en: inicio,
      actualizado_en: inicio,
      fuente: 'rp-tech',
      inicio,
      fin: null,
      resultado: 'en_proceso',
      filas: 0,
      error: null,
    });
    try {
      let filaCursor = await this.leerCursor(empresaId);
      let guardadas = 0;
      const errores: string[] = [];
      for (let pagina = 0; pagina < MAX_PAGINAS_POR_CICLO; pagina++) {
        const respuesta = await this.cliente.servicios(
          this.cursorDe(filaCursor),
        );
        const r = await this.guardar(empresaId, respuesta.servicios);
        guardadas += r.guardadas;
        errores.push(...r.errores);
        filaCursor = await this.guardarCursor(
          empresaId,
          filaCursor,
          respuesta.hay_mas && respuesta.siguiente
            ? respuesta.siguiente
            : { cambios_desde: this.conMargen(respuesta.generado_en) },
        );
        if (!respuesta.hay_mas) break;
      }
      registro =
        (await this.store.updateById('sincronizaciones', registro.id, {
          fin: this.store.now().toISOString(),
          resultado: 'exitosa',
          filas: guardadas,
          error: errores.length
            ? `Filas descartadas: ${errores.join('; ')}`.slice(0, 2000)
            : null,
        })) ?? registro;
      if (guardadas || errores.length) {
        this.logger.log(
          `RP-TECH: ${guardadas} servicios copiados, ${errores.length} descartados.`,
        );
      }
    } catch (e) {
      const mensaje = e instanceof Error ? e.message : String(e);
      this.logger.warn(
        `RP-TECH fallo; se conserva la copia anterior: ${mensaje}`,
      );
      registro =
        (await this.store.updateById('sincronizaciones', registro.id, {
          fin: this.store.now().toISOString(),
          resultado: 'fallida',
          error: mensaje.slice(0, 2000),
        })) ?? registro;
    } finally {
      this.corriendo = false;
    }
    return registro;
  }

  private async guardar(
    empresaId: string,
    filas: Parameters<typeof mapearServicio>[0][],
  ): Promise<{ guardadas: number; errores: string[] }> {
    const errores: string[] = [];
    const validas = filas.flatMap((fila) => {
      const r = mapearServicio(fila);
      if (!r.ok) errores.push(r.error);
      return r.ok ? [r.servicio] : [];
    });
    if (validas.length === 0) return { guardadas: 0, errores };

    const ahora = this.store.now().toISOString();
    const [existentes, personas] = await Promise.all([
      this.store.list('servicios_copia', empresaId),
      this.store.list('personas', empresaId),
    ]);
    const porNumero = new Map(existentes.map((s) => [s.numero_orden, s]));
    const porRptech = new Map(
      personas.filter((p) => p.rptech_id).map((p) => [p.rptech_id!, p.id]),
    );

    const crearPersonas =
      this.config.get<boolean>('rptech.crearPersonas') ?? true;
    for (const s of validas) {
      const id = s.rptech_tecnico_id;
      if (!id || porRptech.has(id) || !crearPersonas || !s.rptech_tecnico)
        continue;
      const nueva: PersonaRow = {
        id: randomUUID(),
        empresa_id: empresaId,
        creado_en: ahora,
        actualizado_en: ahora,
        nombre_mostrar: s.rptech_tecnico,
        rol: 'tecnico',
        activo: true,
        rptech_id: id,
        sinot_id: null,
        nombre_en_notas: null,
      };
      await this.store.insert('personas', nueva);
      porRptech.set(id, nueva.id);
    }

    // Si llega el mismo servicio dos veces en la respuesta, gana el ultimo.
    const unicos = new Map(validas.map((s) => [s.numero_orden, s]));
    const filasCopia: ServicioCopiaRow[] = [...unicos.values()].map((s) => {
      const previa = porNumero.get(s.numero_orden);
      const { rptech_tecnico_id, rptech_tecnico: _nombre, ...datos } = s;
      void _nombre;
      return {
        ...datos,
        id: previa?.id ?? randomUUID(),
        empresa_id: empresaId,
        creado_en: previa?.creado_en ?? ahora,
        actualizado_en: ahora,
        sincronizado_en: ahora,
        persona_id: rptech_tecnico_id
          ? (porRptech.get(rptech_tecnico_id) ?? null)
          : null,
      };
    });
    await this.store.upsertMany('servicios_copia', filasCopia);
    return { guardadas: filasCopia.length, errores };
  }

  private async leerCursor(
    empresaId: string,
  ): Promise<ConfiguracionRow | null> {
    const filas = await this.store.list('configuracion', empresaId);
    return filas.find((f) => f.clave === CLAVE_CURSOR) ?? null;
  }

  /** Cursor guardado; acepta tambien el formato anterior (solo la fecha). */
  private cursorDe(fila: ConfiguracionRow | null): CursorRpTech | null {
    if (!fila?.valor) return null;
    try {
      const c = JSON.parse(fila.valor) as CursorRpTech;
      if (typeof c?.cambios_desde === 'string') return c;
    } catch {
      /* formato anterior: solo la fecha */
    }
    return { cambios_desde: fila.valor };
  }

  /** Al terminar las paginas el cursor se atrasa unos segundos por la diferencia de relojes. */
  private conMargen(generadoEn: string): string {
    const margen =
      (this.config.get<number>('rptech.margenSegundos') ?? 5) * 1000;
    return new Date(Date.parse(generadoEn) - margen).toISOString();
  }

  private async guardarCursor(
    empresaId: string,
    actual: ConfiguracionRow | null,
    cursor: CursorRpTech,
  ): Promise<ConfiguracionRow> {
    const valor = JSON.stringify(cursor);
    if (actual) {
      return (
        (await this.store.updateById('configuracion', actual.id, { valor })) ??
        actual
      );
    }
    const ahora = this.store.now().toISOString();
    return this.store.insert('configuracion', {
      id: randomUUID(),
      empresa_id: empresaId,
      creado_en: ahora,
      actualizado_en: ahora,
      clave: CLAVE_CURSOR,
      valor,
    });
  }
}
