import { BadRequestException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigModule } from '@nestjs/config';
import { configurations } from '../../config/configuration';
import { DatabaseModule } from '../../database/database.module';
import { SimonStoreService } from '../../database/simon-store.service';
import { ActividadesModule } from './actividades.module';
import { ActividadesService } from './actividades.service';
import { CambiarEstadoActividadDto } from './actividades.dto';

describe('ActividadesService (T07)', () => {
  let service: ActividadesService;
  let store: SimonStoreService;

  const tecnicoId = '30000000-0000-4000-8000-000000000001';
  const coordinadoraId = '30000000-0000-4000-8000-000000000009';

  beforeEach(async () => {
    const moduleRef: TestingModule = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true, load: configurations }),
        DatabaseModule,
        ActividadesModule,
      ],
    }).compile();

    service = moduleRef.get(ActividadesService);
    store = moduleRef.get(SimonStoreService);
    const fixedDate = new Date('2026-11-25T10:00:00.000Z');
    store.setClock(() => fixedDate);
    store.resetMemoryDataset(fixedDate);
  });

  it('ejecuta el flujo completo permitido y conserva responsable y siguiente paso al pausar por servicio', async () => {
    const creada = await service.crearActividad({
      titulo: 'Completar maletín auxiliar',
      responsable_id: tecnicoId,
      siguiente_paso: 'Contar herramientas',
      creada_por: coordinadoraId,
    });
    expect(creada.estado).toBe('asignada');

    const iniciada = await service.cambiarEstado(creada.id, {
      estado: 'en_curso',
      registro: {
        autor_id: tecnicoId,
        que_hizo: 'Inició revisión del maletín auxiliar',
        pendiente: 'Verificar puntas de precisión',
        siguiente_paso: 'Contar puntas',
      },
    });
    expect(iniciada.actividad.estado).toBe('en_curso');
    expect(iniciada.registro.accion).toBe('inicio');

    const pausada = await service.cambiarEstado(creada.id, {
      estado: 'pausada_por_servicio',
      registro: {
        autor_id: tecnicoId,
        que_hizo: 'Terminó inventario general; faltan dos puntas',
        pendiente: 'Reponer dos puntas',
        motivo: 'Salida urgente a cliente',
        siguiente_paso: 'Reponer dos puntas al volver',
      },
    });
    expect(pausada.actividad.estado).toBe('pausada_por_servicio');
    expect(pausada.actividad.responsable_id).toBe(tecnicoId);
    expect(pausada.actividad.siguiente_paso).toBe(
      'Reponer dos puntas al volver',
    );
    expect(pausada.registro.accion).toBe('pausa');

    const retomada = await service.cambiarEstado(creada.id, {
      estado: 'en_curso',
      registro: {
        autor_id: tecnicoId,
        que_hizo: 'Regresó del servicio y retomó maletín',
        pendiente: 'Colocar puntas nuevas',
        siguiente_paso: 'Entregar a coordinación',
      },
    });
    expect(retomada.actividad.estado).toBe('en_curso');
    expect(retomada.registro.accion).toBe('retoma');

    const entregada = await service.cambiarEstado(creada.id, {
      estado: 'lista_para_revision',
      registro: {
        autor_id: tecnicoId,
        que_hizo: 'Repuso las dos puntas y cerró lista',
        pendiente: 'Validación de coordinación',
        siguiente_paso: 'Validar inventario completo',
      },
    });
    expect(entregada.actividad.estado).toBe('lista_para_revision');

    const validada = await service.cambiarEstado(creada.id, {
      estado: 'validada',
      registro: {
        autor_id: coordinadoraId,
        que_hizo: 'Verificó el maletín completo',
        pendiente: 'Ninguno',
        siguiente_paso: 'Actividad finalizada',
      },
    });
    expect(validada.actividad.estado).toBe('validada');
    expect(validada.actividad.validada_por).toBe(coordinadoraId);

    const bitacora = await service.listarBitacora(creada.id);
    expect(bitacora).toHaveLength(5);

    const visiblesTv = await service.listarActividades(false);
    expect(visiblesTv.some((a) => a.id === creada.id)).toBe(false);
  });

  it('rechaza un cambio de estado sin registro en bitacora o sin motivo al pausar/bloquear', async () => {
    const creada = await service.crearActividad({
      titulo: 'Ordenar cables de prueba',
      responsable_id: tecnicoId,
      siguiente_paso: 'Separar por longitud',
    });

    await expect(
      service.cambiarEstado(creada.id, {
        estado: 'en_curso',
      } as unknown as CambiarEstadoActividadDto),
    ).rejects.toThrow(BadRequestException);

    await service.cambiarEstado(creada.id, {
      estado: 'en_curso',
      registro: {
        autor_id: tecnicoId,
        que_hizo: 'Inició clasificación',
        pendiente: 'Etiquetar conectores',
        siguiente_paso: 'Etiquetar conectores',
      },
    });

    await expect(
      service.cambiarEstado(creada.id, {
        estado: 'pausada_por_servicio',
        registro: {
          autor_id: tecnicoId,
          que_hizo: 'Avance parcial',
          pendiente: 'Etiquetar',
          siguiente_paso: 'Continuar etiquetado',
        },
      }),
    ).rejects.toThrow(/motivo es obligatorio/);
  });

  it('rechaza transiciones de estado prohibidas', async () => {
    const disponible = await service.crearActividad({
      titulo: 'Actividad disponible sin responsable',
      condicion_para_tomar: 'Nivel 1',
    });

    // No se puede iniciar sin responsable asignado
    await expect(
      service.cambiarEstado(disponible.id, {
        estado: 'en_curso',
        registro: {
          autor_id: tecnicoId,
          que_hizo: 'Intento de inicio sin asignar',
          pendiente: 'Todo',
          siguiente_paso: 'Asignar primero',
        },
      }),
    ).rejects.toThrow(/responsable asignado/);

    await service.asignarActividad(disponible.id, {
      responsable_id: tecnicoId,
    });

    // Prohibido pasar de asignada directo a validada
    await expect(
      service.cambiarEstado(disponible.id, {
        estado: 'validada',
        registro: {
          autor_id: coordinadoraId,
          que_hizo: 'Intento de salto directo',
          pendiente: 'Nada',
          siguiente_paso: 'Cerrar',
        },
      }),
    ).rejects.toThrow(/Cambio de estado no permitido/);

    // Prohibido pasar de asignada directo a lista_para_revision
    await expect(
      service.cambiarEstado(disponible.id, {
        estado: 'lista_para_revision',
        registro: {
          autor_id: tecnicoId,
          que_hizo: 'Intento de entrega sin iniciar',
          pendiente: 'Revisión',
          siguiente_paso: 'Validar',
        },
      }),
    ).rejects.toThrow(/Cambio de estado no permitido/);
  });
});
