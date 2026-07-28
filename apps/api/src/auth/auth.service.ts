import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../database/prisma.service';
import type { Role } from './decorators';
import type { LoginDto, RegisterDto } from './dto/auth.dto';

const BCRYPT_ROUNDS = 12;

function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')
      .substring(0, 90) || 'org'
  );
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  /** Cria usuário + organização própria (owner) e devolve um token. */
  async register(dto: RegisterDto) {
    const email = dto.email.toLowerCase().trim();
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) throw new ConflictException('E-mail já cadastrado');

    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);
    const orgName = dto.organizationName?.trim() || `${dto.name ?? 'Minha'} Organização`;

    const { user, membership } = await this.prisma.$transaction(async (tx) => {
      const createdUser = await tx.user.create({
        data: { email, name: dto.name ?? null, passwordHash },
      });
      const org = await tx.organization.create({
        data: { name: orgName, slug: await this.uniqueSlug(tx, slugify(orgName)) },
      });
      const createdMembership = await tx.organizationMember.create({
        data: { organizationId: org.id, userId: createdUser.id, role: 'owner' },
      });
      await tx.project.create({ data: { organizationId: org.id, name: 'Projeto principal' } });
      return { user: createdUser, membership: createdMembership };
    });

    return this.issueToken(user.id, email, membership.organizationId, membership.role as Role, user.name);
  }

  /** Autentica por e-mail/senha e devolve um token. */
  async login(dto: LoginDto) {
    const email = dto.email.toLowerCase().trim();
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user || !user.passwordHash) {
      // Mesma resposta para usuário inexistente e sem senha (evita enumeração).
      throw new UnauthorizedException('Credenciais inválidas');
    }
    const ok = await bcrypt.compare(dto.password, user.passwordHash);
    if (!ok) throw new UnauthorizedException('Credenciais inválidas');

    const membership = await this.prisma.organizationMember.findFirst({
      where: { userId: user.id, status: 'active' },
      orderBy: { joinedAt: 'asc' },
    });
    if (!membership) throw new UnauthorizedException('Usuário sem organização ativa');

    await this.prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    return this.issueToken(user.id, email, membership.organizationId, membership.role as Role, user.name);
  }

  /** Dados do usuário autenticado. */
  async me(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new UnauthorizedException();
    const membership = await this.prisma.organizationMember.findFirst({
      where: { userId, status: 'active' },
      orderBy: { joinedAt: 'asc' },
    });
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      organizationId: membership?.organizationId ?? null,
      role: membership?.role ?? null,
    };
  }

  private async issueToken(
    userId: string,
    email: string,
    organizationId: string,
    role: Role,
    name: string | null,
  ) {
    const accessToken = await this.jwt.signAsync({ sub: userId, email, org: organizationId, role });
    return { accessToken, user: { id: userId, email, name, organizationId, role } };
  }

  private async uniqueSlug(
    tx: { organization: { findUnique: (a: { where: { slug: string } }) => Promise<unknown> } },
    base: string,
  ): Promise<string> {
    let slug = base;
    let n = 1;
    while (await tx.organization.findUnique({ where: { slug } })) {
      slug = `${base}-${n++}`.substring(0, 100);
    }
    return slug;
  }
}
