import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client';

/**
 * PrismaService — cliente Prisma gerenciado pelo ciclo de vida do Nest.
 *
 * Prisma 7 exige um driver adapter; usamos o adapter oficial de PostgreSQL
 * (`@prisma/adapter-pg`) apontando para DATABASE_URL. Conecta no boot e
 * desconecta no shutdown, evitando conexões órfãs.
 */
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);

  constructor() {
    const connectionString = process.env['DATABASE_URL'];
    if (!connectionString) {
      throw new Error('DATABASE_URL não definida — obrigatória para conectar ao PostgreSQL');
    }
    super({ adapter: new PrismaPg({ connectionString }) });
  }

  async onModuleInit(): Promise<void> {
    await this.$connect();
    this.logger.log('🗄️  Conectado ao PostgreSQL via Prisma');
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
