import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { readFileSync } from 'node:fs';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool, type PoolConfig } from 'pg';
import { PrismaClient } from '../../prisma/generated/client.js';

type DatabaseSslMode = 'disable' | 'require' | 'verify-full';

// TLS de la conexión. Va aquí y no como ?sslmode= en la URL porque `pg`
// deja que el sslmode de la cadena pise esta configuración, y desde
// pg 8 `sslmode=require` se comporta como verify-full: con el certificado
// de Supabase falla si no se le pasa su CA.
function buildSslConfig(mode: DatabaseSslMode, caPath: string | undefined): PoolConfig['ssl'] {
  if (mode === 'disable') return false;
  if (mode === 'require') return { rejectUnauthorized: false };
  if (caPath === undefined) {
    throw new Error('DATABASE_SSL=verify-full necesita DATABASE_SSL_CA_PATH');
  }
  return { rejectUnauthorized: true, ca: readFileSync(caPath, 'utf8') };
}

// Puerta de la API a Postgres. Extiende el cliente generado con el ciclo
// de vida de Nest: conecta al arrancar y cierra pool + cliente al apagar.
// La URL ya viene validada por env.validation.ts, por eso getOrThrow.
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly pool: Pool;

  public constructor(private readonly config: ConfigService) {
    const pool = new Pool({
      connectionString: config.getOrThrow<string>('DATABASE_URL'),
      max: config.getOrThrow<number>('DATABASE_POOL_MAX'),
      ssl: buildSslConfig(
        config.getOrThrow<DatabaseSslMode>('DATABASE_SSL'),
        config.get<string>('DATABASE_SSL_CA_PATH'),
      ),
    });
    super({ adapter: new PrismaPg(pool) });
    this.pool = pool;
  }

  public async onModuleInit(): Promise<void> {
    await this.$connect();
  }

  public async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
    await this.pool.end();
  }
}
