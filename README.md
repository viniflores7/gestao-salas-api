# Gestão de Salas — API

API REST para gerenciamento de salas, em Node.js com Express 5, TypeScript e PostgreSQL.

## Stack

- Node.js 24 (executa TypeScript direto, sem etapa de build em desenvolvimento)
- Express 5
- PostgreSQL 16 via Docker Compose, acessado com `pg`
- Migrations em SQL versionado (`db/migrations`), aplicadas por `scripts/db.mjs`
- Vitest + Supertest para testes, oxlint e Prettier para qualidade

## Como rodar

Pré-requisitos: Node.js 24+ e Docker.

```bash
cp .env.example .env
# preencha DB_PASSWORD e ADMIN_PASSWORD no .env (ex.: openssl rand -base64 24)
npm install
docker compose up -d db
npm run db:migrate
npm run db:seed
npm run dev
```

A API sobe em `http://localhost:3001` (porta definida por `PORT` no `.env`). `GET /health` confirma que a API está de pé e conectada ao banco.

Para subir a API também em container: `docker compose up -d --build`.

## Scripts

| Script | O que faz |
|---|---|
| `npm run dev` | Sobe a API com recarga automática |
| `npm run build` / `npm start` | Compila para `dist/` e executa a versão compilada |
| `npm run db:migrate` | Aplica as migrations pendentes |
| `npm run db:seed` | Executa os seeds de `db/seeds` |
| `npm run typecheck` | Verifica os tipos |
| `npm run lint` / `npm run format` | Lint e formatação |
| `npm test` | Testes unitários (`test/**/*.spec.ts`) |
| `npm run test:e2e` | Testes contra o banco (`test/**/*.e2e-spec.ts`); exigem `db:migrate` antes |

## Estrutura

```
db/
├── migrations/   # um arquivo .sql por alteração, aplicado em ordem e uma única vez
└── seeds/        # scripts .mjs de carga inicial de dados
scripts/db.mjs    # executor de migrations e seeds
src/
├── main.ts, app.ts
├── config/       # leitura das variáveis de ambiente
├── database/     # pool de conexão com o Postgres
├── common/       # compartilhado entre módulos
│   ├── crypto/       # hash de senha
│   ├── errors/       # HttpError
│   ├── middlewares/  # rota não encontrada e tratamento de erros
│   └── validation/   # validateOrThrow
└── modules/      # um módulo por domínio
    ├── users/    # models/, repositories/
    └── rooms/    # models/, repositories/, validators/, services/, controllers/, routes/
test/
docs/api.http     # exemplos de requisição de cada endpoint
```

Fluxo de uma requisição em `rooms`: `routes` → `controllers` (valida a entrada com os `validators` e escolhe o status HTTP) → `services` (regras de negócio: sala inexistente, nome repetido) → `repositories` (SQL).

## Modelo de dados

```
users 1 ──── 0..N rooms   (rooms.created_by_id → users.id)
```

### `users`

| Coluna | Tipo | Regras |
|---|---|---|
| `id` | uuid | PK, gerado pelo banco |
| `name` | varchar(120) | obrigatório |
| `email` | varchar(255) | obrigatório, único sem diferenciar maiúsculas |
| `password_hash` | varchar(255) | obrigatório; nunca armazena a senha em texto |
| `role` | enum `user_role` (`admin`, `user`) | padrão `user` |
| `created_at`, `updated_at` | timestamptz | preenchidos pelo banco |

### `rooms`

| Coluna | Tipo | Regras |
|---|---|---|
| `id` | uuid | PK, gerado pelo banco |
| `name` | varchar(100) | obrigatório, único sem diferenciar maiúsculas |
| `capacity` | integer | obrigatório, maior que zero |
| `location` | varchar(150) | opcional |
| `description` | text | opcional |
| `active` | boolean | padrão `true` |
| `created_by_id` | uuid | FK para `users`; se o usuário for removido, vira `null` e a sala é mantida |
| `created_at`, `updated_at` | timestamptz | preenchidos pelo banco |

## Migrations

Cada alteração de banco é um novo arquivo em `db/migrations`, numerado em sequência (`0003_...sql`). Um arquivo já aplicado nunca é editado. `npm run db:migrate` registra os arquivos aplicados na tabela `schema_migrations` e executa cada um dentro de uma transação. Se um arquivo falhar, nada dele fica aplicado.

## Usuário administrador inicial

`npm run db:seed` cria o administrador a partir de `ADMIN_NAME`, `ADMIN_EMAIL` e `ADMIN_PASSWORD` do `.env`. A senha precisa ter pelo menos 8 caracteres e é gravada com hash scrypt e salt aleatório (`src/common/crypto/password.ts`), nunca em texto. Se já existir um usuário com esse e-mail, o seed não faz nada, então pode ser executado mais de uma vez. Sem `ADMIN_EMAIL` ou `ADMIN_PASSWORD`, ele falha com uma mensagem de erro.

## Endpoints

Base: `http://localhost:3001`. Exemplos prontos para executar em [`docs/api.http`](docs/api.http) (extensão REST Client do VS Code, ou copie para Postman/Insomnia).

| Método | Rota | Corpo | Sucesso | Erros |
|---|---|---|---|---|
| `GET` | `/health` | — | `200` | `503` banco fora do ar |
| `GET` | `/api/v1/rooms` | — | `200` lista ordenada por nome | — |
| `GET` | `/api/v1/rooms/:id` | — | `200` sala | `400` id inválido, `404` |
| `POST` | `/api/v1/rooms` | `name`, `capacity`, `location?`, `description?` | `201` sala + header `Location` | `400`, `409` nome já usado |
| `PATCH` | `/api/v1/rooms/:id` | ao menos um de `name`, `capacity`, `location`, `description`, `active` | `200` sala | `400`, `404`, `409` |
| `DELETE` | `/api/v1/rooms/:id` | — | `204` | `400`, `404` |

### Regras de validação de sala

| Campo | Regra |
|---|---|
| `name` | texto não vazio, até 100 caracteres, espaços nas pontas removidos, único sem diferenciar maiúsculas |
| `capacity` | número inteiro maior que zero |
| `location` | texto até 150 caracteres ou `null`; texto vazio vira `null` |
| `description` | texto até 1000 caracteres ou `null`; texto vazio vira `null` |
| `active` | booleano; só aceito no `PATCH` |

Campos fora dessa lista são rejeitados.

### Formato das respostas

Sucesso devolve o próprio recurso em JSON (ou nada, no `204`). Todo erro devolve `{ "message": "..." }`. Erros de validação trazem também a lista dos campos inválidos:

```json
{
  "message": "Invalid request data",
  "errors": [
    { "field": "capacity", "message": "must be an integer greater than zero" }
  ]
}
```

| Status | Quando |
|---|---|
| `400` | dados inválidos, id que não é UUID ou JSON malformado |
| `404` | sala ou rota inexistente |
| `409` | nome de sala já usado |
| `500` | erro inesperado; o detalhe vai só para o log do servidor, nunca na resposta |

## Acesso a dados

Cada módulo expõe um repositório criado a partir de uma conexão (`createRoomsRepository(pool)`, `createUsersRepository(pool)`). Recebem tanto o pool da API quanto o client que os seeds recebem, e devolvem os registros já em camelCase (`createdAt`, `createdById`).
