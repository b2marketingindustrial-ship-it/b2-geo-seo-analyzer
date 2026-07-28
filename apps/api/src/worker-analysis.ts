import 'dotenv/config';
import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { loadEnv } from './config/env';

async function bootstrap() {
  loadEnv();
  process.env['ANALYSIS_PROCESSOR_ENABLED'] = 'true';

  const app = await NestFactory.createApplicationContext(AppModule, { bufferLogs: false });
  app.enableShutdownHooks();

  Logger.log('B2 GEO/SEO Analyzer analysis worker running', 'WorkerAnalysis');
}

bootstrap();
