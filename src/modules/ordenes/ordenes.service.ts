import {
  BadRequestException,
  Injectable,
  NotFoundException,
  OnModuleDestroy,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, randomUUID, timingSafeEqual } from 'node:crypto';
import { SupabaseService } from '../../database/supabase.service';
import { OrdenesRepository } from './ordenes.repository';
import {
  ConfigurarPausaDto,
  CrearOrdenDto,
  ScreenStatePayload,
  TIPOS_VISTA_VALIDOS,
} from './ordenes.dto';
import {
  ConfiguracionRow,
  OrdenRow,
  OrigenOrden,
  PantallaEstadoRow,
  PantallaRow,
  PantallaVistaRow,
  TipoVista,
} from '../../database/database.types';

const MESES_CORTOS = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'sep',
  'oct',
  'nov',
  'dic',
];

function formatLastUpdated(date: Date): string {
  const day = date.getUTCDate();
  const month = MESES_CORTOS[date.getUTCMonth()] ?? 'nov';
  const year = date.getUTCFullYear();
  const hours = String(date.getUTCHours()).padStart(2, '0');
  const minutes = String(date.getUTCMinutes()).padStart(2, '0');
  return `${day} ${month} ${year} · ${hours}:${minutes}`;
}

function hashDeviceCode(rawCode: string): string {
  return createHash('sha256').update(rawCode.trim()).digest('hex');
}

function hashesMatch(hexA: string, hexB: string): boolean {
  if (hexA.length !== hexB.length) return false;
  return timingSafeEqual(Buffer.from(hexA, 'utf8'), Buffer.from(hexB, 'utf8'));
}

export interface OrdenAuthContext {
  deviceCodeHeader?: string;
  authorizationHeader?: string;
}

@Injectable()
export class OrdenesService implements OnModuleDestroy {
  private readonly pauseTimers = new Map<string, NodeJS.Timeout>();

  constructor(
    private readonly repository: OrdenesRepository,
    private readonly supabaseService: SupabaseService,
    private readonly configService: ConfigService,
  ) {}

  onModuleDestroy(): void {
    for (const timer of this.pauseTimers.values()) {
      clearTimeout(timer);
    }
    this.pauseTimers.clear();
  }

  private resolverMinutosPausa(configRows: ConfiguracionRow[]): number {
    const found = configRows.find(
      (c) => c.clave === 'minutos_pausa' && c.valor !== null,
    );
    const parsed = found?.valor ? Number.parseInt(found.valor, 10) : 10;
    return Number.isNaN(parsed) || parsed <= 0 ? 10 : parsed;
  }

  private resolverSegundosPorDefecto(configRows: ConfiguracionRow[]): number {
    const found = configRows.find(
      (c) => c.clave === 'segundos_por_defecto' && c.valor !== null,
    );
    const parsed = found?.valor ? Number.parseInt(found.valor, 10) : 10;
    return Number.isNaN(parsed) || parsed <= 0 ? 10 : parsed;
  }

  private async obtenerPantallaActiva(codigo: string): Promise<PantallaRow> {
    const pantalla = await this.repository.buscarPantallaPorCodigo(codigo);
    if (!pantalla || !pantalla.activa) {
      throw new NotFoundException(
        `La pantalla con codigo "${codigo}" no existe o esta inactiva.`,
      );
    }
    return pantalla;
  }

  private async validarAutorizacion(
    pantalla: PantallaRow,
    dto: CrearOrdenDto,
    auth: OrdenAuthContext,
  ): Promise<{
    origen: OrigenOrden;
    dispositivoId: string | null;
    usuarioId: string | null;
  }> {
    const rawDeviceCode =
      auth.deviceCodeHeader?.trim() ?? dto.codigo_dispositivo?.trim();

    if (rawDeviceCode !== undefined) {
      if (rawDeviceCode === '') {
        throw new UnauthorizedException('Codigo de dispositivo vacio.');
      }
      const candidateHash = hashDeviceCode(rawDeviceCode);
      const dispositivos = await this.repository.listarDispositivosDePantalla(
        pantalla.id,
        pantalla.empresa_id,
      );
      const dispositivo = dispositivos.find(
        (d) => d.activo && hashesMatch(d.codigo_hash, candidateHash),
      );

      if (!dispositivo) {
        throw new UnauthorizedException(
          'Codigo de dispositivo invalido o no autorizado para esta pantalla.',
        );
      }

      await this.repository.actualizarDispositivo(dispositivo.id, {
        ultimo_uso: this.repository.now().toISOString(),
      });

      const origenDispositivo: OrigenOrden =
        dto.origen === 'botonera' ? 'botonera' : 'control remoto';

      return {
        origen: origenDispositivo,
        dispositivoId: dispositivo.id,
        usuarioId: null,
      };
    }

    const bearerRaw = auth.authorizationHeader?.trim() ?? '';
    if (bearerRaw.toLowerCase().startsWith('bearer ')) {
      const token = bearerRaw.slice(7).trim();
      if (!token) {
        throw new UnauthorizedException('Token de administrador vacio.');
      }

      const configuredSecret =
        this.configService.get<string>('simon.adminSessionSecret') ?? '';

      let sesionValida = configuredSecret !== '' && token === configuredSecret;

      if (!sesionValida && this.supabaseService.isConfigured()) {
        const { data, error } = await this.supabaseService
          .getClient()
          .auth.getUser(token);
        sesionValida = !error && Boolean(data.user);
      }

      if (!sesionValida) {
        throw new UnauthorizedException('Sesion de administrador invalida.');
      }

      return {
        origen: 'administrador',
        dispositivoId: null,
        usuarioId: dto.usuario_id ?? null,
      };
    }

    throw new UnauthorizedException(
      'Se requiere el codigo del dispositivo (x-device-code) o la sesion del administrador (Bearer).',
    );
  }

  private programarLevantamientoPausa(
    estadoId: string,
    duracionMs: number,
  ): void {
    const previo = this.pauseTimers.get(estadoId);
    if (previo) {
      clearTimeout(previo);
    }

    const timer = setTimeout(() => {
      this.pauseTimers.delete(estadoId);
      void this.repository.actualizarEstadoPantalla(estadoId, {
        en_pausa: false,
        pausa_hasta: null,
      });
    }, duracionMs);

    // unref evita que el temporizador bloquee el cierre limpio del proceso o de Jest.
    timer.unref();
    this.pauseTimers.set(estadoId, timer);
  }

  private cancelarTemporizadorPausa(estadoId: string): void {
    const previo = this.pauseTimers.get(estadoId);
    if (previo) {
      clearTimeout(previo);
      this.pauseTimers.delete(estadoId);
    }
  }

  private async reconciliarEstadoActual(
    pantalla: PantallaRow,
    vistasActivas: PantallaVistaRow[],
  ): Promise<PantallaEstadoRow> {
    const now = this.repository.now();
    const nowIso = now.toISOString();
    let estado = await this.repository.buscarEstadoPantalla(
      pantalla.id,
      pantalla.empresa_id,
    );

    if (!estado) {
      estado = await this.repository.insertarEstadoPantalla({
        id: randomUUID(),
        empresa_id: pantalla.empresa_id,
        pantalla_id: pantalla.id,
        vista_actual: vistasActivas[0]?.tipo ?? 'servicios',
        en_pausa: false,
        pausa_hasta: null,
        creado_en: nowIso,
        actualizado_en: nowIso,
      });
      return estado;
    }

    if (
      estado.en_pausa &&
      estado.pausa_hasta !== null &&
      new Date(estado.pausa_hasta).getTime() <= now.getTime()
    ) {
      this.cancelarTemporizadorPausa(estado.id);
      const levantado = await this.repository.actualizarEstadoPantalla(
        estado.id,
        {
          en_pausa: false,
          pausa_hasta: null,
        },
      );
      if (levantado) {
        estado = levantado;
      }
    }

    return estado;
  }

  private construirPayloadEstado(
    estado: PantallaEstadoRow,
    vistasActivas: PantallaVistaRow[],
    segundosPorDefecto: number,
    ordenId?: string,
  ): ScreenStatePayload {
    const now = this.repository.now();
    const index = vistasActivas.findIndex(
      (v) => v.tipo === estado.vista_actual,
    );
    const safeIndex = index >= 0 ? index : 0;
    const vistaConfig = vistasActivas[safeIndex];

    return {
      currentSlide: safeIndex + 1,
      isPaused: estado.en_pausa,
      totalSlides: vistasActivas.length || 6,
      secondsPerSlide: vistaConfig?.segundos ?? segundosPorDefecto,
      lastUpdated: formatLastUpdated(now),
      lastDataAt: now.toISOString(),
      connectionStatus: 'connected',
      vistaActual: estado.vista_actual,
      pausaHasta: estado.pausa_hasta,
      ...(ordenId ? { ordenId } : {}),
    };
  }

  async obtenerEstadoPantalla(codigo: string): Promise<ScreenStatePayload> {
    const pantalla = await this.obtenerPantallaActiva(codigo);
    const [todasVistas, configRows] = await Promise.all([
      this.repository.listarVistasDePantalla(pantalla.id, pantalla.empresa_id),
      this.repository.listarConfiguracion(pantalla.empresa_id),
    ]);

    const vistasActivas = todasVistas.filter((v) => v.activa);
    const estado = await this.reconciliarEstadoActual(pantalla, vistasActivas);
    const segundosPorDefecto = this.resolverSegundosPorDefecto(configRows);

    return this.construirPayloadEstado(
      estado,
      vistasActivas,
      segundosPorDefecto,
    );
  }

  async procesarOrden(
    codigo: string,
    dto: CrearOrdenDto,
    auth: OrdenAuthContext,
  ): Promise<ScreenStatePayload> {
    const pantalla = await this.obtenerPantallaActiva(codigo);
    const autorizacion = await this.validarAutorizacion(pantalla, dto, auth);

    const [todasVistas, configRows] = await Promise.all([
      this.repository.listarVistasDePantalla(pantalla.id, pantalla.empresa_id),
      this.repository.listarConfiguracion(pantalla.empresa_id),
    ]);

    const vistasActivas = todasVistas.filter((v) => v.activa);
    if (vistasActivas.length === 0) {
      throw new BadRequestException(
        'La pantalla no tiene vistas activas configuradas.',
      );
    }

    const estadoActual = await this.reconciliarEstadoActual(
      pantalla,
      vistasActivas,
    );
    const currentIndex = Math.max(
      0,
      vistasActivas.findIndex((v) => v.tipo === estadoActual.vista_actual),
    );

    const now = this.repository.now();
    const nowIso = now.toISOString();
    let nuevaVista: TipoVista = estadoActual.vista_actual;
    let nuevaPausa = estadoActual.en_pausa;
    let nuevaPausaHasta = estadoActual.pausa_hasta;

    switch (dto.accion) {
      case 'siguiente': {
        const nextIdx = (currentIndex + 1) % vistasActivas.length;
        nuevaVista = vistasActivas[nextIdx].tipo;
        break;
      }
      case 'anterior': {
        const prevIdx =
          (currentIndex - 1 + vistasActivas.length) % vistasActivas.length;
        nuevaVista = vistasActivas[prevIdx].tipo;
        break;
      }
      case 'pausa': {
        const minutosPausa = this.resolverMinutosPausa(configRows);
        const duracionMs = minutosPausa * 60_000;
        nuevaPausa = true;
        nuevaPausaHasta = new Date(now.getTime() + duracionMs).toISOString();
        this.programarLevantamientoPausa(estadoActual.id, duracionMs);
        break;
      }
      case 'play': {
        nuevaPausa = false;
        nuevaPausaHasta = null;
        this.cancelarTemporizadorPausa(estadoActual.id);
        break;
      }
      case 'ir_a': {
        if (dto.vista === undefined || dto.vista === null) {
          throw new BadRequestException(
            'La accion "ir_a" requiere indicar la vista destino.',
          );
        }

        if (typeof dto.vista === 'number') {
          const target = vistasActivas[dto.vista - 1];
          if (!target) {
            throw new BadRequestException(
              `Indice de vista fuera de rango: ${dto.vista}.`,
            );
          }
          nuevaVista = target.tipo;
        } else if (
          typeof dto.vista === 'string' &&
          TIPOS_VISTA_VALIDOS.includes(dto.vista)
        ) {
          const target = vistasActivas.find((v) => v.tipo === dto.vista);
          if (!target) {
            throw new BadRequestException(
              `La vista "${dto.vista}" no esta activa en esta pantalla.`,
            );
          }
          nuevaVista = target.tipo;
        } else {
          throw new BadRequestException('Vista destino invalida.');
        }
        break;
      }
    }

    const estadoActualizado = await this.repository.actualizarEstadoPantalla(
      estadoActual.id,
      {
        vista_actual: nuevaVista,
        en_pausa: nuevaPausa,
        pausa_hasta: nuevaPausaHasta,
      },
    );

    const ordenGuardada = await this.repository.insertarOrden({
      id: randomUUID(),
      empresa_id: pantalla.empresa_id,
      pantalla_id: pantalla.id,
      vista: nuevaVista,
      accion: dto.accion,
      origen: autorizacion.origen,
      dispositivo_id: autorizacion.dispositivoId,
      usuario_id: autorizacion.usuarioId,
      creado_en: nowIso,
      actualizado_en: nowIso,
    });

    const segundosPorDefecto = this.resolverSegundosPorDefecto(configRows);
    return this.construirPayloadEstado(
      estadoActualizado ?? {
        ...estadoActual,
        vista_actual: nuevaVista,
        en_pausa: nuevaPausa,
        pausa_hasta: nuevaPausaHasta,
      },
      vistasActivas,
      segundosPorDefecto,
      ordenGuardada.id,
    );
  }

  async listarHistorialOrdenes(codigo: string): Promise<OrdenRow[]> {
    const pantalla = await this.obtenerPantallaActiva(codigo);
    return this.repository.listarOrdenesDePantalla(
      pantalla.id,
      pantalla.empresa_id,
    );
  }

  async configurarTiempoPausa(
    codigo: string,
    dto: ConfigurarPausaDto,
    auth: OrdenAuthContext,
  ): Promise<{ minutos_pausa: number }> {
    const pantalla = await this.obtenerPantallaActiva(codigo);
    await this.validarAutorizacion(
      pantalla,
      { accion: 'pausa' },
      { authorizationHeader: auth.authorizationHeader },
    );

    await this.repository.guardarParametroConfiguracion(
      pantalla.empresa_id,
      'minutos_pausa',
      String(dto.minutos_pausa),
    );

    return { minutos_pausa: dto.minutos_pausa };
  }
}
