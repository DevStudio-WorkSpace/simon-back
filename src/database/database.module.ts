import { Global, Module } from '@nestjs/common';
import { SupabaseService } from './supabase.service';
import { SimonStoreService } from './simon-store.service';

@Global()
@Module({
  providers: [SupabaseService, SimonStoreService],
  exports: [SupabaseService, SimonStoreService],
})
export class DatabaseModule {}
