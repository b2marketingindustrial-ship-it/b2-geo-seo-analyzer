import { Module } from '@nestjs/common';
import { AnalysisController } from './analysis.controller';
import { AnalysisQueueProcessor } from './analysis-queue.processor';
import { AnalysisQueueService } from './analysis-queue.service';
import { AnalysisService } from './analysis.service';
import { AISemanticService } from './ai-semantic.service';

@Module({
  controllers: [AnalysisController],
  providers: [AnalysisService, AISemanticService, AnalysisQueueService, AnalysisQueueProcessor],
  exports: [AnalysisService],
})
export class AnalysisModule {}
