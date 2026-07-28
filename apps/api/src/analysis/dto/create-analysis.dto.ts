import { IsIn, IsOptional, IsString, IsUrl, MaxLength } from 'class-validator';

export class CreateAnalysisDto {
  @IsOptional()
  @IsString()
  @MaxLength(64)
  projectId?: string;

  @IsIn(['page', 'domain', 'ai_visibility'])
  type!: 'page' | 'domain' | 'ai_visibility';

  @IsUrl({ require_protocol: true, protocols: ['http', 'https'] }, { message: 'URL inválida (use http/https)' })
  @MaxLength(2048)
  url!: string;

  @IsIn(['extension', 'dashboard', 'schedule', 'api'])
  source!: 'extension' | 'dashboard' | 'schedule' | 'api';

  @IsOptional()
  @IsString({ each: true })
  modules?: string[];
}
