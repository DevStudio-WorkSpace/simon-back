import { NestFactory } from '@nestjs/core';
import { Logger } from '@nestjs/common';
import { AppModule } from '../app.module';
import { SupabaseService } from '../database/supabase.service';
import { buildSeedDataset } from './seed-builder';
import { SimonDataset } from '../database/database.types';

async function seedSupabase(
  supabaseService: SupabaseService,
  dataset: SimonDataset,
): Promise<void> {
  const client = supabaseService.getClient();

  const orderedTables: {
    table: keyof SimonDataset;
    rows: unknown[];
  }[] = [
    { table: 'personas', rows: dataset.personas },
    { table: 'pantallas', rows: dataset.pantallas },
    { table: 'pantallas_vistas', rows: dataset.pantallas_vistas },
    { table: 'pantallas_estado', rows: dataset.pantallas_estado },
    { table: 'dispositivos', rows: dataset.dispositivos },
    { table: 'configuracion', rows: dataset.configuracion },
    { table: 'reglas_puntos', rows: dataset.reglas_puntos },
    { table: 'servicios_copia', rows: dataset.servicios_copia },
    { table: 'marcaciones_copia', rows: dataset.marcaciones_copia },
    { table: 'notas_copia', rows: dataset.notas_copia },
    { table: 'puntos', rows: dataset.puntos },
    { table: 'metas', rows: dataset.metas },
    { table: 'anuncios', rows: dataset.anuncios },
    { table: 'marquesina', rows: dataset.marquesina },
    { table: 'actividades', rows: dataset.actividades },
    { table: 'actividad_registros', rows: dataset.actividad_registros },
    { table: 'sincronizaciones', rows: dataset.sincronizaciones },
  ];

  for (const { table, rows } of orderedTables) {
    if (rows.length === 0) continue;
    const { error } = await client
      .from(table)
      .upsert(rows as never[], { onConflict: 'id' });
    if (error) {
      throw new Error(`Error al insertar en "${table}": ${error.message}`);
    }
  }
}

export async function executeSeed(): Promise<SimonDataset> {
  const logger = new Logger('Seed');
  const appContext = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error', 'warn', 'log'],
  });

  try {
    const supabaseService = appContext.get(SupabaseService);
    const dataset = buildSeedDataset(new Date());

    if (supabaseService.isConfigured()) {
      await seedSupabase(supabaseService, dataset);
      logger.log('Datos de prueba cargados exitosamente en Supabase.');
    } else {
      logger.log(
        'Supabase sin credenciales configuradas: conjunto de datos de prueba validado y disponible en memoria.',
      );
    }

    const today = dataset.pantallas_estado[0]?.creado_en.slice(0, 10) ?? '';
    const visiblesHoy = dataset.servicios_copia.filter(
      (s) =>
        s.fecha === today && s.estado !== 'Cerrado' && s.estado !== 'Anulado',
    );
    const urgentesHoy = visiblesHoy.filter((s) => s.prioridad === 'Urgente');
    const faltas = dataset.marcaciones_copia.filter(
      (m) => m.estado === 'falta',
    );
    const actividadesAsignadas = dataset.actividades.filter(
      (a) => a.responsable_id !== null,
    );
    const actividadesDisponibles = dataset.actividades.filter(
      (a) => a.responsable_id === null,
    );

    logger.log(
      `Resumen T03 -> personas: ${dataset.personas.length}, servicios visibles hoy: ${visiblesHoy.length} (${urgentesHoy.length} urgentes), marcaciones: ${dataset.marcaciones_copia.length} (${faltas.length} falta), notas: ${dataset.notas_copia.length}, puntos: ${dataset.puntos.length}, marquesina: ${dataset.marquesina.length}, actividades: ${actividadesAsignadas.length} asignadas + ${actividadesDisponibles.length} disponible.`,
    );

    return dataset;
  } finally {
    await appContext.close();
  }
}

if (require.main === module) {
  executeSeed().catch((error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`Fallo la carga de datos de prueba: ${message}`);
    process.exit(1);
  });
}
