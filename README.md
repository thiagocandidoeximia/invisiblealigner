# Invisible Aligner — Prévia Ortodôntica (Next.js + Docker)

Aplicação Next.js 15 (App Router) + TypeScript que substitui o POC Streamlit.
Gera prévias ortodônticas via OpenAI, com auth, painel admin, histórico
LGPD-aware, sugestão de máscara por detecção facial e PDF co-branded.

Deploy 100% **self-hosted via Docker Compose**: Postgres + MinIO (S3) + app
num único `docker compose up`. Sem dependência Vercel/Neon/AWS — qualquer
VPS com Docker roda.

## Stack

- **Next.js 15** standalone output (App Router, Server Actions)
- **NextAuth v5** Credentials provider (admin-managed users, sem e-mail)
- **Drizzle ORM** + **Postgres** (`pg` driver) — funciona com qualquer Postgres
- **MinIO** S3-compatível (ou troque por AWS S3 / R2 só com env vars)
- **OpenAI** `gpt-image-2` com fallback `gpt-image-1`, quality=medium
- **Sharp** para processamento de imagem
- **react-konva** + **TensorFlow.js** (detecção facial client-side)
- **@react-pdf/renderer** pra PDF co-branded
- **node-cron** in-process pra purge LGPD diário
- **Sentry** + **Upstash Ratelimit** (opcionais, graceful degradation)

## Deploy: subir em produção em 3 comandos

Pré-requisitos: Docker + Docker Compose v2.

```bash
# 1. Configurar variáveis
cp .env.example .env
# Edite .env:
#   - AUTH_SECRET       openssl rand -base64 32
#   - OPENAI_API_KEY    chave da Invisible Aligner
#   - POSTGRES_PASSWORD trocar do default
#   - MINIO_ROOT_PASSWORD trocar do default
#   - SEED_ADMIN_EMAIL  email do Dr. Rafael
#   - SEED_ADMIN_PASSWORD senha inicial (trocada no 1º acesso)

# 2. Build da imagem
docker compose build

# 3. Subir o stack
docker compose up -d
```

Pronto — `http://localhost:3000` no ar com Postgres + MinIO + app. Migrations
e seed do admin rodam automaticamente no primeiro start (idempotente).

### O que cada container faz

| Service | Imagem | Propósito |
|---|---|---|
| `postgres` | postgres:16-alpine | Banco de dados |
| `minio` | minio/minio:latest | Storage S3-compatível pras imagens |
| `minio-init` | minio/mc:latest | Cria o bucket no primeiro boot (one-shot) |
| `web` | invisalign-web (build local) | App Next.js + migrate + seed + cron |

### Trocar peças por managed

**Postgres gerenciado** (RDS, Supabase, Neon, etc):
```yaml
# comente o serviço `postgres` e o `depends_on` na web; defina:
DATABASE_URL: postgres://user:pass@host:5432/db?sslmode=require
```

**S3 gerenciado** (AWS S3, Cloudflare R2):
```yaml
# comente os serviços `minio` e `minio-init`; defina na web:
S3_ENDPOINT: https://s3.us-east-1.amazonaws.com
S3_REGION: us-east-1
S3_BUCKET: seu-bucket
S3_ACCESS_KEY_ID: ...
S3_SECRET_ACCESS_KEY: ...
```

Pra R2 use o endpoint da Cloudflare e `S3_REGION=auto`.

## Operação dia a dia

- **Cadastrar parceiro**: `/admin/parceiros/novo`. Sistema gera senha aleatória **uma única vez** — copie e repasse pelo canal seguro.
- **Resetar senha**: `/admin/parceiros` → botão "Resetar senha" na linha.
- **Desativar parceiro**: bloqueia acesso sem perder histórico.
- **Editar cota mensal**: cada linha da tabela mostra cota e uso atual.
- **Co-branding por parceiro**: `/admin/parceiros/[id]` → upload de logo, cor primária, rodapé do PDF.
- **Termo de consentimento**: `/admin/consent` → cada publicação cria versão imutável. Versão é gravada em cada `usage_event` e `case` (auditoria LGPD).

## LGPD

- Geração não roda sem termo de consentimento publicado e checkbox marcado.
- A versão confirmada vai pra `usage_events.consent_version` e `cases.consent_text_version`.
- Imagens persistidas têm `delete_at = now + 90d`. Cron in-process (`RUN_CRON=true`) apaga arquivos do MinIO + linhas do DB diariamente às 03:00 UTC.
- Parceiro pode apagar caso manualmente em `/historico/[id]`.

## Boot lifecycle

O hook `src/instrumentation.ts` roda em cada container start:

1. **Sentry** — inicializa se `SENTRY_DSN` setado.
2. **Migrate** — aplica migrações pendentes (`RUN_MIGRATIONS=false` pula, útil em multi-replica).
3. **Seed** — cria admin inicial se `RUN_SEED=true` e `SEED_ADMIN_*` setados (idempotente).
4. **Cron** — agenda purge se `RUN_CRON=true` (só uma replica deve ter isso ligado).

Em multi-replica:
- `RUN_MIGRATIONS=true` apenas na primeira ou via job separado
- `RUN_CRON=true` apenas em uma replica (eleição manual)

## Layout do código

```
src/
├── app/
│   ├── (app)/                  # rotas autenticadas
│   │   ├── page.tsx            # gerador
│   │   ├── historico/...
│   │   └── admin/...
│   ├── login/...
│   ├── conta/senha/...         # troca obrigatória no 1º login
│   └── api/...
├── components/
│   ├── brand/                  # logo + header
│   ├── editor/                 # upload + canvas konva
│   └── ui/                     # button, input, label, card
├── lib/
│   ├── auth.ts                 # NextAuth config
│   ├── db.ts / schema.ts       # Drizzle + pg pool
│   ├── storage.ts              # S3 (AWS SDK v3)
│   ├── cases.ts                # CRUD + retenção 90d
│   ├── quota.ts                # cota mensal enforce
│   ├── usage.ts                # log de eventos
│   ├── mask.ts                 # Sharp: letterbox + alpha mask + HSV fallback
│   ├── face.ts                 # TF.js client-side mouth detection
│   ├── composite.ts            # antes/depois lado-a-lado
│   ├── pdf.tsx                 # @react-pdf/renderer
│   ├── branding.ts             # branding profile per parceiro
│   └── rate-limit.ts           # Upstash sliding window
├── middleware.ts
└── instrumentation.ts          # boot: Sentry + migrate + seed + cron

drizzle/                        # migrações SQL geradas (commit)
docker/entrypoint.sh
Dockerfile                      # multi-stage standalone
docker-compose.yml              # stack completo
```

## Dev local (sem Docker)

```bash
npm install --legacy-peer-deps
# Postgres local + MinIO via docker compose só pra deps:
docker compose up -d postgres minio minio-init
# Exporte env vars equivalentes (veja docker-compose.yml)
export DATABASE_URL="postgres://invisalign:invisalign@localhost:5432/invisalign"
export S3_ENDPOINT="http://localhost:9000"
# ... etc
npm run db:push     # aplica schema
npm run dev         # http://localhost:3000
```

## Próximos passos não cobertos

- Tests (unit + e2e)
- i18n (só pt-BR)
- App mobile nativo (PWA básico já funciona)
- Métricas de produto (PostHog, etc)
- Audit log granular de alterações em users/branding
# invisiblealigner
