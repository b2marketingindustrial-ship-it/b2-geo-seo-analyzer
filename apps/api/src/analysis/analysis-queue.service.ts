import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { Queue } from 'bullmq';
import IORedis from 'ioredis';
import { ANALYSIS_QUEUE_NAME, type AnalysisJobData } from './analysis-queue.types';

function queueEnabled() {
  return process.env['ANALYSIS_QUEUE_ENABLED'] !== 'false' && Boolean(process.env['REDIS_URL']);
}

export function createRedisConnection() {
  const url = process.env['REDIS_URL'];
  if (!url) return null;
  return new IORedis(url, { maxRetriesPerRequest: null });
}

@Injectable()
export class AnalysisQueueService implements OnModuleDestroy {
  private readonly logger = new Logger(AnalysisQueueService.name);
  private readonly connection = queueEnabled() ? createRedisConnection() : null;
  private readonly queue = this.connection
    ? new Queue<AnalysisJobData>(ANALYSIS_QUEUE_NAME, {
        connection: this.connection,
        defaultJobOptions: {
          attempts: 2,
          backoff: { type: 'exponential', delay: 5_000 },
          removeOnComplete: 100,
          removeOnFail: 250,
        },
      })
    : null;

  get enabled() {
    return Boolean(this.queue);
  }

  async enqueue(runId: string): Promise<boolean> {
    if (!this.queue) return false;
    await this.queue.add('process-analysis', { runId }, { jobId: runId });
    this.logger.log(`Analise ${runId} enfileirada em ${ANALYSIS_QUEUE_NAME}`);
    return true;
  }

  async onModuleDestroy() {
    await this.queue?.close();
    await this.connection?.quit();
  }
}
