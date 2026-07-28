import { readFileSync } from "node:fs";

const envPath = process.argv[2] ?? ".env.staging";
const required = [
  "POSTGRES_USER",
  "POSTGRES_PASSWORD",
  "POSTGRES_DB",
  "MINIO_ROOT_USER",
  "MINIO_ROOT_PASSWORD",
  "OBJECT_STORAGE_BUCKET",
  "PUBLIC_API_URL",
  "CORS_ALLOWED_ORIGINS",
  "JWT_SECRET",
  "JWT_EXPIRES_IN",
  "ANALYSIS_QUEUE_ENABLED",
  "ANALYSIS_WORKER_CONCURRENCY",
];

const placeholderPatterns = [
  /^replace-with/i,
  /^changeme$/i,
  /^password$/i,
  /^secret$/i,
  /^example$/i,
];

function parseEnv(text) {
  const values = new Map();
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;

    const separator = line.indexOf("=");
    if (separator === -1) continue;

    const key = line.slice(0, separator).trim();
    const value = line.slice(separator + 1).trim().replace(/^["']|["']$/g, "");
    values.set(key, value);
  }
  return values;
}

function isPlaceholder(value) {
  return placeholderPatterns.some((pattern) => pattern.test(value));
}

function assertUrl(name, value, errors) {
  try {
    const url = new URL(value);
    if (!["http:", "https:"].includes(url.protocol)) {
      errors.push(`${name} deve usar http ou https.`);
    }
  } catch {
    errors.push(`${name} deve ser uma URL valida.`);
  }
}

let text;
try {
  text = readFileSync(envPath, "utf8");
} catch {
  console.error(`Arquivo ${envPath} nao encontrado. Copie .env.staging.example para ${envPath}.`);
  process.exit(1);
}

const env = parseEnv(text);
const errors = [];
const warnings = [];

for (const key of required) {
  const value = env.get(key);
  if (!value) {
    errors.push(`${key} e obrigatorio.`);
  } else if (isPlaceholder(value)) {
    errors.push(`${key} ainda usa valor placeholder.`);
  }
}

const jwtSecret = env.get("JWT_SECRET") ?? "";
if (jwtSecret && jwtSecret.length < 32) {
  errors.push("JWT_SECRET deve ter pelo menos 32 caracteres.");
}

const postgresPassword = env.get("POSTGRES_PASSWORD") ?? "";
if (postgresPassword && postgresPassword.length < 16) {
  errors.push("POSTGRES_PASSWORD deve ter pelo menos 16 caracteres.");
}

const minioPassword = env.get("MINIO_ROOT_PASSWORD") ?? "";
if (minioPassword && minioPassword.length < 16) {
  errors.push("MINIO_ROOT_PASSWORD deve ter pelo menos 16 caracteres.");
}

const publicApiUrl = env.get("PUBLIC_API_URL") ?? "";
const corsOrigins = env.get("CORS_ALLOWED_ORIGINS") ?? "";
if (publicApiUrl) assertUrl("PUBLIC_API_URL", publicApiUrl, errors);
if (corsOrigins) {
  for (const origin of corsOrigins.split(",").map((value) => value.trim()).filter(Boolean)) {
    assertUrl("CORS_ALLOWED_ORIGINS", origin, errors);
  }
}

if (publicApiUrl.startsWith("http://localhost") || publicApiUrl.startsWith("http://127.0.0.1")) {
  warnings.push("PUBLIC_API_URL aponta para localhost. Isso e ok para ensaio local, mas nao para staging publico.");
}

if (corsOrigins.includes("localhost") || corsOrigins.includes("127.0.0.1")) {
  warnings.push("CORS_ALLOWED_ORIGINS contem localhost. Ajuste para a URL publica do dashboard no staging real.");
}

if (!(env.get("OPENAI_API_KEY") ?? "").trim()) {
  warnings.push("OPENAI_API_KEY vazia: GEO semantico usara fallback neutro.");
}

if (env.get("ANALYSIS_QUEUE_ENABLED") !== "true") {
  errors.push("ANALYSIS_QUEUE_ENABLED deve ser true no staging MVP.");
}

if (errors.length > 0) {
  console.error("Staging env invalido:");
  for (const error of errors) console.error(`- ${error}`);
  if (warnings.length > 0) {
    console.error("\nAvisos:");
    for (const warning of warnings) console.error(`- ${warning}`);
  }
  process.exit(1);
}

console.log(`Staging env valido: ${envPath}`);
if (warnings.length > 0) {
  console.log("Avisos:");
  for (const warning of warnings) console.log(`- ${warning}`);
}
