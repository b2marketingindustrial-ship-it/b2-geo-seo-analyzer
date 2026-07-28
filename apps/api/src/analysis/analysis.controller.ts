import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { AnalysisService } from './analysis.service';
import { CurrentUser, Roles, type AuthUser } from '../auth/decorators';
import { CreateAnalysisDto } from './dto/create-analysis.dto';

@Controller('v1/analysis-runs')
export class AnalysisController {
  constructor(private readonly analysisService: AnalysisService) {}

  @Get()
  async listAnalyses(@CurrentUser() user: AuthUser, @Query('limit') limit?: string) {
    return this.analysisService.listRecent(user.organizationId, limit ? Number(limit) : undefined);
  }

  @Post()
  @Roles('editor') // editor+ pode disparar análises
  async createAnalysis(@Body() body: CreateAnalysisDto, @CurrentUser() user: AuthUser) {
    return this.analysisService.create(body, { organizationId: user.organizationId, userId: user.userId });
  }

  @Get(':id')
  async getAnalysis(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.analysisService.findById(id, user.organizationId);
  }

  @Get(':id/findings')
  async getFindings(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
    @Query('severity') severity?: string,
    @Query('category') category?: string,
  ) {
    return this.analysisService.getFindings(id, user.organizationId, { severity, category });
  }

  @Get(':id/action-items')
  async getActionItems(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.analysisService.getActionItems(id, user.organizationId);
  }

  @Get(':id/scores')
  async getScores(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.analysisService.getScores(id, user.organizationId);
  }

  @Get(':id/comparison')
  async getComparison(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
    @Query('baseline') baseline: string,
  ) {
    return this.analysisService.compare(id, baseline, user.organizationId);
  }

  @Post(':id/reanalyze')
  @Roles('editor')
  async reanalyze(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.analysisService.reanalyze(id, { organizationId: user.organizationId, userId: user.userId });
  }

  @Post(':id/export-pdf')
  async exportPdf(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.analysisService.exportPdf(id, user.organizationId);
  }
}
