# SOST Dashboard de Acidentes

Sistema local para organizar registros de **CAT (Comunicação de Acidente de Trabalho)** do **SOST (Saúde Ocupacional e Segurança do Trabalho)**, com login simples, formulários e dashboard mensal.

A planilha legada em `spreadsheet/` alimenta o **seed inicial** (`pnpm seed`). Depois disso, a entrada de dados é pelo formulário **ou** pela importação incremental na UI (**Registros → Importar planilha**), que analisa um `.xlsx` no mesmo formato, destaca duplicatas de Nº da CAT e só adiciona registros novos após revisão.

## Stack

- pnpm workspaces (monorepo)
- `frontend/` — React + TypeScript + Vite
- `backend/` — NestJS + MongoDB (Mongoose) + JWT
- `shared/` — enums e labels de siglas
- Docker Compose — **somente MongoDB local**
- Vercel — frontend (static) + backend (serverless); MongoDB Atlas em produção

## Pré-requisitos

- Node.js 24+
- pnpm 11+
- Docker (só para o banco local)

## Setup local

```bash
# 1) Variáveis de ambiente
cp .env.example .env

# 2) Subir só o MongoDB
pnpm docker:up

# 3) Instalar dependências
pnpm install
# Se o pnpm pedir aprovação de scripts de build (esbuild), rode:
# pnpm approve-builds --all

# 4) Build do pacote compartilhado
pnpm --filter @sost/shared build

# 5) Garantir usuário admin (também é criado ao subir a API)
pnpm seed:admin

# 6) Importar a planilha atual (one-shot)
pnpm seed
# Para substituir apenas registros source=seed:
pnpm --filter @sost/backend seed -- --replace
```

## Desenvolvimento (terminais)

**Serverless na Vercel não impede o local.** Localmente a API sobe com `listen()` (`src/main.ts`). Na Vercel usa o handler em `backend/api/index.js`.

Docker **não** sobe API/web — só o banco.

### Opção A — um comando (API + web juntos)

```bash
pnpm run dev
```

### Opção B — terminais separados

```bash
pnpm docker:up      # terminal 1 — Mongo
pnpm run dev:api    # terminal 2 — backend
pnpm run dev:web    # terminal 3 — frontend
```

- API: http://localhost:3000
- Web: http://localhost:5173

### Credenciais padrão (`.env`)

- Usuário: `admin`
- Senha: `admin123`
- Perfil: **Administrador de tecnologia** (único; criado no bootstrap)

## Perfis de acesso

| Perfil (UI) | Código | Poderes |
| --- | --- | --- |
| Visualizador | `viewer` | Consulta dashboard, lista, filtros e detalhes. Sem criar/editar/excluir. |
| Editor de registros | `editor` | Tudo do Visualizador + CRUD de acidentes (CATs), inclusive importar planilha. |
| Administrador de tecnologia | `admin` | Tudo do Editor + usuários (inclui exclusão), pedidos de editor e histórico de atividades. |

- Cadastro público (`/register`) sempre cria **Visualizador**.
- Visualizador pode solicitar **Editor de registros** em **Perfil**; o admin aprova em **Pedidos**.
- A API **não** promove ninguém a Administrador de tecnologia; só troca Visualizador ↔ Editor de registros.
- Histórico de atividades e listagem de usuários são exclusivos do admin.

## Deploy na Vercel (grátis)

Lições, checklist e post-mortems: [`docs/README.md`](docs/README.md).

Crie **dois projetos** no mesmo repositório:

### 1) Frontend

- Root Directory: `frontend`
- Env: `VITE_API_URL` = URL do projeto da API

O `frontend/vercel.json` já define install/build com o monorepo + `shared`.

### 2) Backend (serverless)

- Root Directory: `backend`
- Framework Preset: **Other** (o `backend/vercel.json` força `"framework": null` — não use Vite nem o preset NestJS automático)
- Env:
  - `MONGODB_URI` (Atlas Free M0)
  - `JWT_SECRET`
  - `ADMIN_USERNAME` / `ADMIN_PASSWORD` (opcional)
  - `SMTP_USER`, `SMTP_PASS` (Gmail + senha de app), `MAIL_FROM` (opcional), `ADMIN_NOTIFICATION_EMAILS` (alerta de Editor; CSV)

O `backend/vercel.json` builda `shared` + Nest (`tsc`). O handler `api/index.js` (JavaScript puro) carrega `dist/serverless` para preservar metadados de decorator; `public/` é só a página estática mínima exigida pela Vercel sem framework.

Se o login no frontend falhar com **CORS / Failed to fetch**, confira primeiro os **logs da função** no projeto da API: muitas vezes a causa real é `FUNCTION_INVOCATION_FAILED` (bootstrap Nest, `@sost/shared` ausente no bundle, `MONGODB_URI`/`JWT_SECRET` inválidos, ou dual Express 4+5 com erro `'app.router' is deprecated`). Sem resposta HTTP ok do Nest no preflight, o browser reporta CORS.

O backend usa **Express 5** (alinhado ao Nest 11 / Gestão de Salas), com `overrides` no `pnpm-workspace.yaml` para não misturar majors. O build da API na Vercel também roda `vendor-shared-for-vercel.cjs` para copiar `@sost/shared` para dentro de `backend/node_modules` (o symlink pnpm aponta para fora do Root Directory). Confirme `MONGODB_URI` do Atlas (não localhost) nas env vars de Production.

### MongoDB Atlas

O database **não** precisa ser criado na UI do Atlas: ele nasce no primeiro insert quando a URI inclui o nome (`/sost-dashboard`).

**Não** faça `mongodump` do Mongo local para o Atlas — isso traria usuários e CATs de teste. Popule o cluster vazio só com os seeds:

1. Network Access no Atlas (ex.: `0.0.0.0/0` no M0 para Vercel + seed local).
2. Database User com senha forte (diferente da senha do login `admin` do app).
3. URI com database na path — preferir SRV:

```text
mongodb+srv://USER:PASS@cluster0.xxxxx.mongodb.net/sost-dashboard?retryWrites=true&w=majority
```

Se o Node retornar `querySrv ECONNREFUSED`, use a connection string **clássica** (`mongodb://` multi-host) do Atlas Connect, também com `/sost-dashboard` antes do `?`.

Seed apontando ao Atlas (PowerShell — variáveis da sessão têm prioridade sobre o `.env`; **não** commitá-las):

```powershell
$env:MONGODB_URI="mongodb+srv://USER:PASS@cluster0.xxxxx.mongodb.net/sost-dashboard?retryWrites=true&w=majority"
$env:ADMIN_USERNAME="admin"
$env:ADMIN_PASSWORD="SENHA_FORTE_DO_APP"

pnpm seed:admin
pnpm seed
```

Checklist no Data Explorer: collection `users` com 1 admin (`role=admin`); `accidents` só com dados da planilha (`source=seed`). Guarde credenciais em `.env` / `.env.atlas` (gitignored). Localmente continue com `pnpm docker:up`. Na Vercel, use a mesma `MONGODB_URI` (+ `JWT_SECRET`; `ADMIN_*` só importam se o DB ainda estiver vazio — bootstrap).

## Testes

Com o MongoDB do Docker ativo (usa o database `sost-dashboard-test`):

```bash
pnpm test
```

CI no GitHub Actions (`.github/workflows/ci.yml`) roda em **Node.js 24**, sobe MongoDB como service container, executa testes e build do frontend.

## Estrutura

```
backend/         API NestJS (local: main.ts | Vercel: api/index.js)
docs/            Lições de deploy (Vercel + Atlas)
frontend/        App React
shared/          Tipos/labels compartilhados
spreadsheet/     Planilha fonte do seed (+ fixture opcional de importação manual)
.github/         Workflows de CI
```

## Importação de planilha (UI)

Editor/Admin pode sincronizar CATs novas sem reexecutar o seed:

1. Em **Registros**, abra **Importar planilha** (`/accidents/import`).
2. Envie um `.xlsx` com a aba `Relatórios_CAT` (mesmo layout do seed).
3. Revise o preview: novos ficam selecionados; Nº da CAT já cadastrado fica bloqueado (não atualiza o existente).
4. Edite/remova linhas se precisar e confirme — os inseridos ficam com `source=import`.

Para um arquivo de teste local com linhas fictícias + uma CAT duplicada: `spreadsheet/import-teste-manual.xlsx` (gere de novo com `pnpm --filter @sost/backend exec ts-node scripts/build-import-teste-manual.ts` se precisar).

## Observações

- Siglas na interface aparecem com significado entre parênteses (ex.: `CID (Classificação Internacional de Doenças)`).
- A aba estatística lateral da planilha **não** é replicada: o dashboard calcula agregações a partir dos registros.
- No dashboard, “Como chegamos nisto” mostra a trilha de cálculo, os buckets da API e os registros brutos que compõem cada métrica.

## Licença
Software proprietário, com todos os direitos reservados. Uso, cópia, modificação, distribuição ou exploração comercial dependem de autorização por escrito do titular. Os termos completos estão em [LICENSE](LICENSE).
