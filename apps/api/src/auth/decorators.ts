import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';

/** Papéis suportados (alinhados ao OrganizationMember.role). */
export type Role = 'owner' | 'admin' | 'editor' | 'viewer';

export const IS_PUBLIC_KEY = 'isPublic';
/** Marca uma rota como pública (sem exigir JWT). */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

export const ROLES_KEY = 'roles';
/** Exige que o usuário tenha um dos papéis informados. */
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);

/** Identidade autenticada extraída do JWT. */
export interface AuthUser {
  userId: string;
  email: string;
  organizationId: string;
  role: Role;
}

/** Injeta o usuário autenticado (`@CurrentUser()`) no handler. */
export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthUser | undefined => {
    const request = ctx.switchToHttp().getRequest();
    return request.user;
  },
);
