import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SupabaseService } from './supabase.service';
import { BaseEntityRow, SimonDataset } from './database.types';
import { buildSeedDataset } from '../seed/seed-builder';

function deepClone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

interface QueryResult {
  data: unknown;
  error: { message: string } | null;
}

interface UntypedFilterBuilder extends PromiseLike<QueryResult> {
  eq(column: string, value: string): UntypedFilterBuilder;
  single(): PromiseLike<QueryResult>;
  maybeSingle(): PromiseLike<QueryResult>;
  select(columns?: string): UntypedFilterBuilder;
}

interface UntypedTableClient {
  select(columns?: string): UntypedFilterBuilder;
  insert(values: unknown): UntypedFilterBuilder;
  update(values: unknown): UntypedFilterBuilder;
  upsert(
    values: unknown,
    options?: { onConflict?: string },
  ): PromiseLike<QueryResult>;
  delete(): UntypedFilterBuilder;
}

/**
 * Capa de persistencia unificada para los repositorios de dominio.
 * Cuando Supabase esta configurado opera contra PostgreSQL; en entorno local
 * o CI sin credenciales mantiene un dataset aislado en memoria inicializado
 * con los datos de prueba de T03 para que la API y las pruebas e2e funcionen
 * sin dependencias externas.
 */
@Injectable()
export class SimonStoreService {
  private memoryDataset: SimonDataset | undefined;
  private clockFn: () => Date = () => new Date();

  constructor(
    private readonly supabaseService: SupabaseService,
    private readonly configService: ConfigService,
  ) {}

  now(): Date {
    return this.clockFn();
  }

  setClock(fn: () => Date): void {
    this.clockFn = fn;
  }

  resetMemoryDataset(referenceDate = this.now()): void {
    this.memoryDataset = buildSeedDataset(referenceDate);
  }

  getDefaultEmpresaId(): string {
    return (
      this.configService.get<string>('simon.defaultEmpresaId') ??
      '11111111-1111-4111-8111-111111111111'
    );
  }

  private getMemory(): SimonDataset {
    if (!this.memoryDataset) {
      this.memoryDataset = buildSeedDataset(this.now());
    }
    return this.memoryDataset;
  }

  private fromTable(table: keyof SimonDataset): UntypedTableClient {
    const client = this.supabaseService.getClient() as unknown as {
      from(name: string): UntypedTableClient;
    };
    return client.from(table);
  }

  async list<K extends keyof SimonDataset>(
    table: K,
    empresaId?: string,
  ): Promise<SimonDataset[K]> {
    if (this.supabaseService.isConfigured()) {
      let query = this.fromTable(table).select('*');
      if (empresaId) {
        query = query.eq('empresa_id', empresaId);
      }
      const { data, error } = await query;
      if (error) {
        throw new Error(`Error al consultar "${table}": ${error.message}`);
      }
      return (data ?? []) as SimonDataset[K];
    }

    const rows = this.getMemory()[table] as BaseEntityRow[];
    const filtered = empresaId
      ? rows.filter((r) => r.empresa_id === empresaId)
      : rows;
    return deepClone(filtered) as SimonDataset[K];
  }

  async findById<K extends keyof SimonDataset>(
    table: K,
    id: string,
  ): Promise<SimonDataset[K][number] | null> {
    if (this.supabaseService.isConfigured()) {
      const { data, error } = await this.fromTable(table)
        .select('*')
        .eq('id', id)
        .maybeSingle();
      if (error) {
        throw new Error(`Error al buscar en "${table}": ${error.message}`);
      }
      return (data as SimonDataset[K][number] | null) ?? null;
    }

    const rows = this.getMemory()[table] as BaseEntityRow[];
    const found = rows.find((r) => r.id === id);
    return found ? (deepClone(found) as SimonDataset[K][number]) : null;
  }

  async insert<K extends keyof SimonDataset>(
    table: K,
    row: SimonDataset[K][number],
  ): Promise<SimonDataset[K][number]> {
    if (this.supabaseService.isConfigured()) {
      const { data, error } = await this.fromTable(table)
        .insert(row)
        .select('*')
        .single();
      if (error) {
        throw new Error(`Error al insertar en "${table}": ${error.message}`);
      }
      return data as SimonDataset[K][number];
    }

    const collection = this.getMemory()[table] as BaseEntityRow[];
    const cloned = deepClone(row) as BaseEntityRow;
    collection.push(cloned);
    return deepClone(cloned) as SimonDataset[K][number];
  }

  async updateById<K extends keyof SimonDataset>(
    table: K,
    id: string,
    patch: Partial<SimonDataset[K][number]>,
  ): Promise<SimonDataset[K][number] | null> {
    const updatedTimestamp = this.now().toISOString();

    if (this.supabaseService.isConfigured()) {
      const { data, error } = await this.fromTable(table)
        .update({ ...patch, actualizado_en: updatedTimestamp })
        .eq('id', id)
        .select('*')
        .maybeSingle();
      if (error) {
        throw new Error(`Error al actualizar "${table}": ${error.message}`);
      }
      return (data as SimonDataset[K][number] | null) ?? null;
    }

    const collection = this.getMemory()[table] as BaseEntityRow[];
    const index = collection.findIndex((r) => r.id === id);
    if (index === -1) {
      return null;
    }

    const merged: BaseEntityRow = {
      ...collection[index],
      ...(deepClone(patch) as Partial<BaseEntityRow>),
      actualizado_en: updatedTimestamp,
    };
    collection[index] = merged;
    return deepClone(merged) as SimonDataset[K][number];
  }

  async upsertMany<K extends keyof SimonDataset>(
    table: K,
    rows: SimonDataset[K],
  ): Promise<void> {
    if (rows.length === 0) return;

    if (this.supabaseService.isConfigured()) {
      const { error } = await this.fromTable(table).upsert(rows, {
        onConflict: 'id',
      });
      if (error) {
        throw new Error(
          `Error al hacer upsert en "${table}": ${error.message}`,
        );
      }
      return;
    }

    const collection = this.getMemory()[table] as BaseEntityRow[];
    for (const incoming of rows as BaseEntityRow[]) {
      const existingIndex = collection.findIndex((r) => r.id === incoming.id);
      if (existingIndex >= 0) {
        collection[existingIndex] = deepClone(incoming);
      } else {
        collection.push(deepClone(incoming));
      }
    }
  }

  async deleteWhere<K extends keyof SimonDataset>(
    table: K,
    predicate: (row: SimonDataset[K][number]) => boolean,
    supabaseFilters?: Record<string, string>,
  ): Promise<void> {
    if (this.supabaseService.isConfigured() && supabaseFilters) {
      let query = this.fromTable(table).delete();
      for (const [col, val] of Object.entries(supabaseFilters)) {
        query = query.eq(col, val);
      }
      const { error } = await query;
      if (error) {
        throw new Error(`Error al eliminar en "${table}": ${error.message}`);
      }
      return;
    }

    const collection = this.getMemory()[table] as SimonDataset[K][number][];
    const remaining = collection.filter((row) => !predicate(row));
    (this.getMemory()[table] as SimonDataset[K][number][]) = remaining;
  }
}
