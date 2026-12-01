import { Test, TestingModule } from '@nestjs/testing';
import { ConfigModule } from '@nestjs/config';
import { configurations } from '../../config/configuration';
import { DatabaseModule } from '../../database/database.module';
import { SimonStoreService } from '../../database/simon-store.service';
import { RpTechClient } from './rptech.client';
import { RpTechSyncService } from './rptech.sync.service';
import type {
  CursorRpTech,
  RespuestaRpTech,
  ServicioRpTech,
} from './rptech.types';

const resp = (
  generado_en: string,
  servicios: ServicioRpTech[],
  siguiente: CursorRpTech | null = null,
): RespuestaRpTech => ({
  generado_en,
  servicios,
  hay_mas: !!siguiente,
  siguiente,
});

const servicio = (
  numero: string,
  extra: Partial<ServicioRpTech> = {},
): ServicioRpTech => ({
  numero_orden: numero,
  fecha: '2026-11-25',
  hora: '10:00',
  tecnico_id: 'rpt-tecnico-nuevo',
  tecnico: 'York Pérez',
  cliente: 'Jazmín',
  modalidad: 'Remoto',
  modalidad_remota: true,
  tipo_servicio: 'Mantenimiento general',
  linea_maquina: 'DTF',
  estado: 'en_atencion',
  motivo_espera: null,
  posventa_pendiente: false,
  actualizado_en: '2026-11-25T14:00:00Z',
  ...extra,
});

describe('RpTechSyncService (conector RP-TECH -> servicios_copia)', () => {
  let sync: RpTechSyncService;
  let store: SimonStoreService;
  let respuestas: Array<RespuestaRpTech | Error>;
  let cursores: Array<CursorRpTech | null>;

  beforeEach(async () => {
    respuestas = [];
    cursores = [];
    const cliente = {
      configurado: () => false, // sin temporizador: los ciclos se llaman a mano
      servicios: (cursor: CursorRpTech | null) => {
        cursores.push(cursor);
        const r = respuestas.shift();
        return r instanceof Error ? Promise.reject(r) : Promise.resolve(r!);
      },
    };
    const moduleRef: TestingModule = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true, load: configurations }),
        DatabaseModule,
      ],
      providers: [
        RpTechSyncService,
        { provide: RpTechClient, useValue: cliente },
      ],
    }).compile();
    sync = moduleRef.get(RpTechSyncService);
    store = moduleRef.get(SimonStoreService);
    const fecha = new Date('2026-11-25T14:00:00.000Z');
    store.setClock(() => fecha);
    store.resetMemoryDataset(fecha);
  });

  const copia = async (numero: string) =>
    (await store.list('servicios_copia', store.getDefaultEmpresaId())).find(
      (s) => s.numero_orden === numero,
    );

  it('copia los servicios, registra la sincronizacion y crea la persona del tecnico', async () => {
    respuestas.push(resp('2026-11-25T14:00:00Z', [servicio('OS-1')]));
    const registro = await sync.sincronizar();
    expect(registro?.resultado).toBe('exitosa');
    expect(registro?.filas).toBe(1);
    const fila = await copia('OS-1');
    expect(fila?.estado).toBe('Atendiendo');
    expect(fila?.modalidad).toBe('remoto');
    const personas = await store.list('personas', store.getDefaultEmpresaId());
    const york = personas.find((p) => p.rptech_id === 'rpt-tecnico-nuevo');
    expect(york?.nombre_mostrar).toBe('York Pérez');
    expect(fila?.persona_id).toBe(york?.id);
  });

  it('usa el cursor con margen y actualiza por numero de orden sin duplicar', async () => {
    respuestas.push(resp('2026-11-25T14:00:00Z', [servicio('OS-1')]));
    respuestas.push(
      resp('2026-11-25T14:00:30Z', [
        servicio('OS-1', { estado: 'atendido', posventa_pendiente: true }),
      ]),
    );
    await sync.sincronizar();
    await sync.sincronizar();
    expect(cursores).toEqual([
      null,
      { cambios_desde: '2026-11-25T13:59:55.000Z' },
    ]);
    const filas = (
      await store.list('servicios_copia', store.getDefaultEmpresaId())
    ).filter((s) => s.numero_orden === 'OS-1');
    expect(filas).toHaveLength(1);
    expect(filas[0].estado).toBe('Terminado');
    expect(filas[0].posventa_pendiente).toBe(true);
  });

  it('si RP-TECH falla, conserva la copia y el cursor', async () => {
    respuestas.push(resp('2026-11-25T14:00:00Z', [servicio('OS-1')]));
    respuestas.push(new Error('RP-TECH respondio 500'));
    respuestas.push(resp('2026-11-25T14:01:00Z', []));
    await sync.sincronizar();
    const fallida = await sync.sincronizar();
    expect(fallida?.resultado).toBe('fallida');
    expect(fallida?.error).toContain('500');
    expect(await copia('OS-1')).toBeDefined();
    await sync.sincronizar();
    expect(cursores[2]).toEqual({ cambios_desde: '2026-11-25T13:59:55.000Z' });
  });

  it('descarta las filas invalidas y guarda las validas', async () => {
    respuestas.push(
      resp('2026-11-25T14:00:00Z', [
        servicio('OS-1'),
        servicio('OS-2', { estado: 'desconocido' }),
      ]),
    );
    const registro = await sync.sincronizar();
    expect(registro?.resultado).toBe('exitosa');
    expect(registro?.filas).toBe(1);
    expect(registro?.error).toContain('OS-2');
    expect(await copia('OS-2')).toBeUndefined();
  });

  it('un servicio sin tecnico queda sin persona', async () => {
    respuestas.push(
      resp('2026-11-25T14:00:00Z', [
        servicio('OS-3', {
          estado: 'por_programar',
          tecnico_id: null,
          tecnico: null,
        }),
      ]),
    );
    await sync.sincronizar();
    const fila = await copia('OS-3');
    expect(fila?.estado).toBe('Sin técnico');
    expect(fila?.persona_id).toBeNull();
  });

  it('sigue las paginas de RP-TECH en el mismo ciclo y retoma desde la ultima', async () => {
    const siguiente = {
      cambios_desde: '2026-11-25T13:30:00.123456+00:00',
      despues_de: 'OS-2',
    };
    respuestas.push(
      resp(
        '2026-11-25T14:00:00Z',
        [servicio('OS-1'), servicio('OS-2')],
        siguiente,
      ),
    );
    respuestas.push(resp('2026-11-25T14:00:01Z', [servicio('OS-3')]));
    const registro = await sync.sincronizar();
    expect(registro?.filas).toBe(3);
    // La segunda pagina se pide con el cursor tal cual (microsegundos incluidos).
    expect(cursores).toEqual([null, siguiente]);
    expect(await copia('OS-3')).toBeDefined();
    respuestas.push(resp('2026-11-25T14:00:30Z', []));
    await sync.sincronizar();
    expect(cursores[2]).toEqual({ cambios_desde: '2026-11-25T13:59:56.000Z' });
  });
});
