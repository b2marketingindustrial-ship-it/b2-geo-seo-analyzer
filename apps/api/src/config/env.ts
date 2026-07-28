import { z } from 'zod';

/**
 * Validação das variáveis de ambiente no boot (fail-fast).
 *
 * Evita subir a API com configuração inválida/ausente — em produção, um
 * JWT_SECRET fraco ou DATABASE_URL ausente deve impedir o start, não virar
 * um erro silencioso em runtime.
 */
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3001),
  DATABASE_URL: z.string().url({ message: 'DATABASE_URL deve ser uma URL válida' }),
  JWT_SECRET: z
    .string()
    .min(32, 'JWT_SECRET deve ter ao menos 32 caracteres')
    // Em produção, recusa o valor de exemplo/placeholder.
    .refine((v) => v !== 'changeme' && !/^change[-_]?me/i.test(v), 'JWT_SECRET não pode ser um placeholder'),
  JWT_EXPIRES_IN: z.string().default('12h'),
  CORS_ALLOWED_ORIGINS: z.string().default('http://localhost:3000'),
});

export type AppEnv = z.infer<typeof envSchema>;

let cached: AppEnv | null = null;

export function loadEnv(): AppEnv {
  if (cached) return cached;
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`).join('\n');
    throw new Error(`Configuração de ambiente inválida:\n${issues}`);
  }
  cached = parsed.data;
  return cached;
}
