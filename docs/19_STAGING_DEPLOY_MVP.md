# 19 - Staging e Deploy do MVP

Este runbook prepara um staging simples para validar o MVP funcional antes de
escolher um provedor definitivo.

## Escopo

- API NestJS em container.
- Worker de analise em container dedicado.
- Dashboard Next.js em container.
- PostgreSQL, Redis e MinIO via Docker Compose.
- Migracoes Prisma no boot da API.
- Healthcheck publico em `GET /v1/health`.
- Fila BullMQ/Redis para analises `queued -> running -> completed`.
- Smoke test de cadastro, login implicito, criacao de analise e leitura do run.

No staging, a API apenas cria/enfileira analises. O servico `worker-analysis`
consome a fila BullMQ e atualiza o banco.

## Preparacao

1. Copie `.env.staging.example` para `.env.staging`.
2. Troque todos os secrets por valores reais.
3. Ajuste `PUBLIC_API_URL` para a URL publica da API.
4. Ajuste `CORS_ALLOWED_ORIGINS` para a URL publica do dashboard.
5. Configure `OPENAI_API_KEY` apenas quando quiser GEO sem fallback neutro.
6. Rode a validacao local do arquivo antes de subir:

```bash
pnpm staging:check
```

Geracao sugerida de segredo JWT:

```bash
openssl rand -base64 48
```

## Ensaio local

Para validar a stack localmente usando `.env.staging`:

```bash
pnpm docker:staging:build
pnpm docker:staging:up
pnpm staging:wait
pnpm smoke:staging
```

Tambem e possivel executar a subida + espera + smoke em um unico comando:

```bash
pnpm staging:verify
```

Para acompanhar logs:

```bash
pnpm docker:staging:logs
```

Para parar o ambiente:

```bash
pnpm docker:staging:down
```

## Deploy em servidor staging

1. Provisionar uma VM Linux pequena com Docker Engine e Docker Compose plugin.
2. Apontar DNS para a VM, por exemplo:
   - `api-staging.seudominio.com` para a API;
   - `app-staging.seudominio.com` para o dashboard.
3. Configurar proxy reverso com TLS, por exemplo Caddy, Traefik ou Nginx.
4. Criar `.env.staging` no servidor com secrets reais:
   - `PUBLIC_API_URL=https://api-staging.seudominio.com`;
   - `CORS_ALLOWED_ORIGINS=https://app-staging.seudominio.com`;
   - `API_PORT` e `DASHBOARD_PORT` internos ou expostos apenas ao proxy.
5. Rodar:

```bash
pnpm install --frozen-lockfile
pnpm staging:check
pnpm docker:staging:build
pnpm docker:staging:up
PUBLIC_API_URL=https://api-staging.seudominio.com DASHBOARD_URL=https://app-staging.seudominio.com pnpm staging:wait
PUBLIC_API_URL=https://api-staging.seudominio.com DASHBOARD_URL=https://app-staging.seudominio.com SMOKE_REQUIRE_QUEUED=true pnpm smoke:staging
```

O smoke deve criar uma conta temporaria, criar uma analise, confirmar que ela
entra em `queued`, aguardar `completed` e validar scores, findings e action
items.

## Criterios de aceite

- `GET /v1/health` retorna `status: ok`.
- Dashboard responde HTTP 200.
- Cadastro cria usuario, organizacao e projeto principal.
- Analise de `https://example.com` conclui com status `completed`.
- API apenas enfileira a analise no processo web; `worker-analysis` consome a fila.
- `pnpm smoke:staging` passa com `SMOKE_REQUIRE_QUEUED=true`.
- CI da branch continua verde.

## Antes de producao

- Usar banco e Redis gerenciados ou com backup testado.
- Colocar secrets em secret manager do provedor.
- Servir API e dashboard atras de TLS.
- Ativar backup diario do PostgreSQL.
- Definir retencao de artefatos no object storage.
- Adicionar alertas para API indisponivel, erro 5xx e banco indisponivel.
- Separar worker-crawler em processo de fila antes de aumentar volume.
