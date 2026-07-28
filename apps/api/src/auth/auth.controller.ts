import { Body, Controller, Get, Post } from '@nestjs/common';
import { AuthService } from './auth.service';
import { CurrentUser, Public, type AuthUser } from './decorators';
import { LoginDto, RegisterDto } from './dto/auth.dto';

@Controller('v1')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('auth/register')
  async register(@Body() body: RegisterDto) {
    return this.authService.register(body);
  }

  @Public()
  @Post('auth/login')
  async login(@Body() body: LoginDto) {
    return this.authService.login(body);
  }

  @Post('auth/logout')
  async logout() {
    // JWT stateless: logout é responsabilidade do cliente (descartar o token).
    return { status: 'logged_out' };
  }

  @Get('me')
  async me(@CurrentUser() user: AuthUser) {
    return this.authService.me(user.userId);
  }
}
