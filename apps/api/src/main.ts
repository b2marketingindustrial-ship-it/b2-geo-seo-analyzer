import 'dotenv/config';
import 'reflect-metadata';
import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { loadEnv } from './config/env';

async function bootstrap() {
  // Fail-fast: valida a configuração antes de subir a aplicação.
  const env = loadEnv();

  const app = await NestFactory.create(AppModule, { bufferLogs: false });

  // Desconexão limpa do Prisma no shutdown (SIGTERM/SIGINT).
  app.enableShutdownHooks();

  // Cabeçalhos de segurança.
  app.use(helmet());

  // Validação/sanitização global de DTOs.
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: false },
    }),
  );

  app.enableCors({
    origin: env.CORS_ALLOWED_ORIGINS.split(',').map((o) => o.trim()),
    credentials: true,
  });

  await app.listen(env.PORT);
  Logger.log(`🚀 B2 GEO/SEO Analyzer API running on http://localhost:${env.PORT}`, 'Bootstrap');
}

bootstrap();
