import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import { IS_PUBLIC_KEY, ROLES_KEY, type AuthUser, type Role } from './decorators';

/**
 * Guard JWT global. Rotas marcadas com @Public() são liberadas; as demais
 * exigem um Bearer token válido (valida via JwtStrategy → request.user).
 */
@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(private readonly reflector: Reflector) {
    super();
  }

  override canActivate(context: ExecutionContext) {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;
    return super.canActivate(context);
  }
}

/**
 * Guard de papéis (RBAC). Aplicado após o JwtAuthGuard; compara o papel do
 * usuário autenticado com os papéis exigidos por @Roles(). Hierarquia:
 * owner > admin > editor > viewer.
 */
const ROLE_RANK: Record<Role, number> = { owner: 4, admin: 3, editor: 2, viewer: 1 };

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<Role[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!required || required.length === 0) return true;

    const user = context.switchToHttp().getRequest().user as AuthUser | undefined;
    if (!user) throw new ForbiddenException('Autenticação necessária');

    const minRequired = Math.min(...required.map((r) => ROLE_RANK[r] ?? 99));
    if ((ROLE_RANK[user.role] ?? 0) < minRequired) {
      throw new ForbiddenException('Permissão insuficiente para esta ação');
    }
    return true;
  }
}
