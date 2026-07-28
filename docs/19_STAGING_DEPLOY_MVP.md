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

Geracao sugerida de segredo JWT:

```bash
openssl rand -base64 48
```

## Subida

```bash
pnpm docker:staging:build
pnpm docker:staging:up
pnpm smoke:staging
```

Para acompanhar logs:

```bash
pnpm docker:staging:logs
```

Para parar o ambiente:

```bash
pnpm docker:staging:down
```

## Criterios de aceite

- `GET /v1/health` retorna `status: ok`.
- Dashboard responde HTTP 200.
- Cadastro cria usuario, organizacao e projeto principal.
- Analise de `https://example.com` conclui com status `completed`.
- CI da branch continua verde.

## Antes de producao

- Usar banco e Redis gerenciados ou com backup testado.
- Colocar secrets em secret manager do provedor.
- Servir API e dashboard atras de TLS.
- Ativar backup diario do PostgreSQL.
- Definir retencao de artefatos no object storage.
- Adicionar alertas para API indisponivel, erro 5xx e banco indisponivel.
- Separar worker-crawler em processo de fila antes de aumentar volume.
