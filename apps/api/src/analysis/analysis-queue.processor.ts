import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Worker } from 'bullmq';
import { AnalysisService } from './analysis.service';
import { ANALYSIS_QUEUE_NAME, type AnalysisJobData } from './analysis-queue.types';
import { createRedisConnection } from './analysis-queue.service';

@Injectable()
export class AnalysisQueueProcessor implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(AnalysisQueueProcessor.name);
  private readonly connection = createRedisConnection();
  private worker: Worker<AnalysisJobData> | null = null;

  constructor(private readonly analysisService: AnalysisService) {}

  onModuleInit() {
    if (process.env['ANALYSIS_PROCESSOR_ENABLED'] === 'false') {
      this.logger.log('Processor de analise desabilitado neste processo.');
      return;
    }

    if (process.env['ANALYSIS_QUEUE_ENABLED'] === 'false' || !this.connection) {
      this.logger.log('Fila de analise desabilitada; processamento inline sera usado pela API.');
      return;
    }

    const concurrency = Math.max(1, Math.min(5, Number(process.env['ANALYSIS_WORKER_CONCURRENCY'] ?? 1)));
    this.worker = new Worker<AnalysisJobData>(
      ANALYSIS_QUEUE_NAME,
      async (job) => {
        this.logger.log(`Processando analise ${job.data.runId} (tentativa ${job.attemptsMade + 1})`);
        await this.analysisService.processQueuedAnalysis(job.data.runId);
      },
      { connection: this.connection, concurrency },
    );

    this.worker.on('failed', (job, error) => {
      this.logger.error(`Job de analise ${job?.data.runId ?? 'desconhecido'} falhou: ${error.message}`);
    });
  }

  async onModuleDestroy() {
    await this.worker?.close();
    await this.connection?.quit();
  }
}
