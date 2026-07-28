import { Controller, Get } from '@nestjs/common';
import { Public } from './auth/decorators';

@Controller('v1/health')
export class HealthController {
  @Public()
  @Get()
  health() {
    return {
      status: 'ok',
      service: 'api',
      timestamp: new Date().toISOString(),
    };
  }
}
