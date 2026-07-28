/**
 * Seed — dados iniciais do B2 GEO/SEO Analyzer
 *
 * - Organização/usuário/projeto demo (enquanto a auth é stub — Fase 3 substitui)
 * - Rulesets SEO e GEO (v1) na tabela `rulesets` para versionamento/auditoria
 *
 * Idempotente: pode ser executado múltiplas vezes com segurança.
 *
 * Execução: `pnpm --filter @b2/api db:seed`
 */
import 'dotenv/config';
import { existsSync, readFileSync } from 'fs';
import { resolve } from 'path';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client';

const connectionString = process.env['DATABASE_URL'];
if (!connectionString) throw new Error('DATABASE_URL não definida');
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

const RULESETS = [
  { file: 'seo-ruleset-v1.json', key: 'seo-ruleset', version: '1.0.0', scoreType: 'seo' },
  { file: 'geo-ruleset-v1.json', key: 'geo-ruleset', version: '1.0.0', scoreType: 'geo' },
];

async function seedDemoContext(): Promise<void> {
  const org = await prisma.organization.upsert({
    where: { slug: 'demo' }, update: {},
    create: { name: 'Organização Demo', slug: 'demo' },
  });
  const user = await prisma.user.upsert({
    where: { email: 'demo@b2geoseo.local' }, update: {},
    create: { email: 'demo@b2geoseo.local', name: 'Usuário Demo' },
  });
  await prisma.organizationMember.upsert({
    where: { organizationId_userId: { organizationId: org.id, userId: user.id } }, update: {},
    create: { organizationId: org.id, userId: user.id, role: 'owner' },
  });
  const project = await prisma.project.findFirst({ where: { organizationId: org.id } });
  if (!project) {
    await prisma.project.create({ data: { organizationId: org.id, name: 'Projeto Demo' } });
  }
  console.log('✔ Contexto demo (organização/usuário/projeto) garantido');
}

async function seedRulesets(): Promise<void> {
  const base = resolve(__dirname, 'rulesets');
  for (const r of RULESETS) {
    const path = resolve(base, r.file);
    if (!existsSync(path)) {
      console.warn(`⚠ Ruleset ausente, ignorado: ${path}`);
      continue;
    }
    const definition = JSON.parse(readFileSync(path, 'utf-8'));
    await prisma.ruleset.upsert({
      where: { key_version: { key: r.key, version: r.version } },
      update: { definition, status: 'active', effectiveAt: new Date(), scoreType: r.scoreType },
      create: {
        key: r.key, version: r.version, scoreType: r.scoreType,
        status: 'active', effectiveAt: new Date(), definition, changelog: 'Seed inicial',
      },
    });
    console.log(`✔ Ruleset ${r.key}@${r.version} (${r.scoreType})`);
  }
}

async function main(): Promise<void> {
  await seedDemoContext();
  await seedRulesets();
}

main()
  .then(async () => {
    await prisma.$disconnect();
    console.log('🌱 Seed concluído');
  })
  .catch(async (err) => {
    console.error('❌ Seed falhou:', err);
    await prisma.$disconnect();
    process.exit(1);
  });
