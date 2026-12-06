# OrderPulse — Order & Inventory Management System

A full-stack order management system for managing products, inventory, customers, orders and payments. It has a Next.js dashboard, a layered Express REST API, and a PostgreSQL database accessed through Prisma.

![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![Express](https://img.shields.io/badge/Express-4-000000?logo=express&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-5-2D3748?logo=prisma&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-green)

<!--
SCREENSHOTS: add images to a docs/ folder, then uncomment and edit:

![Dashboard](docs/dashboard.png)
![Orders](docs/orders.png)
-->

## Features

- **Order lifecycle:** place orders and move them through `PENDING → CONFIRMED → PROCESSING → SHIPPED → DELIVERED`, with `CANCELLED` allowed from any non-terminal state.
- **Inventory integrity:** stock is decremented atomically at checkout, so concurrent purchases can never push inventory below zero. Cancelling an order restores stock exactly once.
- **Server-calculated totals:** prices are read from the database and snapshotted onto each order line. Client-submitted prices are ignored. 18% GST is applied, and shipping is free at or above ₹5,000, otherwise ₹150.
- **Payments:** record payments per order by method (card, UPI, net banking, COD) with a transaction reference. No raw card data is stored.
- **Audit trail:** every status change is recorded with the previous and new status, a note, and the user who made it.
- **Role-based access:** `ADMIN`, `MANAGER`, `STAFF` and `CUSTOMER` roles. Customers can only see their own orders.
- **Operations dashboard:** revenue, order counts and pending orders, with date filtering.
- **Catalog and customers:** product CRUD with unique SKUs, soft deactivation, and a searchable, paginated customer directory.
- **Interactive API docs:** Swagger UI served at `/api/docs`.

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| Frontend | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4 |
| Backend | Node.js, Express 4, TypeScript, Zod validation |
| Database | PostgreSQL, Prisma ORM 5 |
| Security | JWT, bcrypt, Helmet, CORS allow-list, rate limiting, HttpOnly session cookie |
| Testing | Vitest, Supertest |
| DevOps | Docker, Docker Compose |

## Architecture

```mermaid
flowchart LR
    B[Browser] --> N["Next.js client<br/>pages + route handlers"]
    N -->|"/api/auth, /api/proxy<br/>JWT in HttpOnly cookie"| E[Express API]
    E --> M["Middleware<br/>request ID, rate limit,<br/>auth, Zod validation"]
    M --> C[Controllers] --> S["Services<br/>business logic,<br/>transactions"] --> P[Prisma] --> D[(PostgreSQL)]
```

The browser never sees the JWT. The login route handler stores it in an HttpOnly cookie, and a server-side proxy forwards authenticated calls to the Express API.

## Project Structure

```text
.
├── client/                  # Next.js frontend
│   └── src/
│       ├── app/             # Pages (dashboard, products, orders, customers, settings, login)
│       │   └── api/         # Route handlers: auth + backend proxy
│       ├── components/      # UI kit and layout
│       ├── context/         # Auth and toast providers
│       └── lib/             # API client and helpers
├── server/                  # Express API
│   ├── prisma/              # schema.prisma, migrations, seed script
│   ├── src/
│   │   ├── routes/          # Route definitions
│   │   ├── controllers/     # HTTP layer
│   │   ├── services/        # Business logic
│   │   ├── schemas/         # Zod request schemas
│   │   ├── middlewares/     # Auth, rate limiter, validation, logger, error handler
│   │   └── docs/            # OpenAPI (Swagger) spec
│   └── tests/               # Vitest + Supertest suites
├── docker-compose.prod.yml  # db + api + web
└── package.json             # npm workspaces and shared scripts
```

## Getting Started

### Prerequisites

- Node.js 20 or higher and npm 10 or higher
- PostgreSQL 14 or higher (local, cloud, or Docker)

### 1. Clone and install

```bash
git clone https://github.com/sagarsood01/Order-Pulse.git
cd Order-Pulse

npm install
npm --prefix server install
npm --prefix client install
```

### 2. Start PostgreSQL

Use an existing instance, or start one with Docker:

```bash
docker run -d --name oms-db \
  -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=ecommerce_oms \
  -p 5432:5432 postgres:16-alpine
```

### 3. Configure environment

```bash
cp server/.env.example server/.env
cp client/.env.example client/.env.local
```

Edit `DATABASE_URL` in `server/.env` if your database credentials differ. See [Environment Variables](#environment-variables).

### 4. Set up the database

```bash
npm run prisma:generate      # generate the Prisma client
npm run db:migrate:deploy    # apply migrations
npm run db:seed              # load demo data (safe to re-run)
```

### 5. Run the app

```bash
npm run dev
```

| Service | URL |
| :--- | :--- |
| Frontend | http://localhost:3001 |
| API | http://localhost:5001/api |
| Swagger UI | http://localhost:5001/api/docs |

### Demo accounts (local development only)

The seed script creates these accounts:

| Role | Email | Password |
| :--- | :--- | :--- |
| Admin | `admin@oms.local` | `Admin@12345` |
| Manager | `manager@oms.local` | `Admin@12345` |
| Staff | `staff@oms.local` | `Admin@12345` |

> **Warning:** these credentials are public. Never seed or use them in production. The seed script refuses to run when `NODE_ENV=production` unless `ALLOW_PROD_SEED=true` is set.

## Environment Variables

**Server** (`server/.env`)

| Variable | Description | Default |
| :--- | :--- | :--- |
| `PORT` | API port | `5001` |
| `NODE_ENV` | `development`, `production` or `test` | `development` |
| `DATABASE_URL` | PostgreSQL connection string | local Postgres |
| `TEST_DATABASE_URL` | Separate database used when `NODE_ENV=test` | none |
| `JWT_SECRET` | Token signing secret. Production requires a non-default value of at least 16 characters. | dev-only default |
| `JWT_EXPIRES_IN` | Token lifetime | `1d` |
| `CORS_ORIGIN` | Comma-separated allowed origins | `http://localhost:3000,http://localhost:3001` |
| `TRUST_PROXY` | Set to `1` behind a reverse proxy (Render, Railway, ALB, Cloudflare) | unset |

**Client** (`client/.env.local`)

| Variable | Description |
| :--- | :--- |
| `BACKEND_API_URL` | Express API URL used by the server-side route handlers |
| `NEXT_PUBLIC_API_URL` | Public API URL fallback for the browser |

Real `.env` files are git-ignored. Only the `.env.example` templates are committed.

## API Overview

Full interactive documentation is available at `/api/docs`. Responses use a consistent `{ success, data }` envelope, and every response carries an `X-Request-ID` header.

| Module | Method | Endpoint | Access |
| :--- | :--- | :--- | :--- |
| System | `GET` | `/api/health` | Public |
| Auth | `POST` | `/api/auth/login` | Public, rate limited |
| Auth | `POST` | `/api/auth/register` | Public, rate limited |
| Auth | `GET` | `/api/auth/me` | Authenticated |
| Products | `GET` | `/api/products`, `/api/products/:id` | Public |
| Products | `POST` `PATCH` | `/api/products`, `/api/products/:id` | Admin, Manager, Staff |
| Products | `PATCH` | `/api/products/:id/deactivate` | Admin, Manager, Staff |
| Customers | `GET` `POST` | `/api/customers`, `/api/customers/:id` | Staff and above, or owner |
| Orders | `POST` `GET` | `/api/orders`, `/api/orders/:id` | Authenticated, scoped to owner |
| Orders | `PATCH` | `/api/orders/:id/status` | Staff and above, or owner (cancel only) |
| Orders | `POST` | `/api/orders/:id/payments` | Authenticated |
| Metrics | `GET` | `/api/metrics/dashboard` | Admin, Manager, Staff |

## Database

Prisma models: `User`, `Product`, `Customer`, `Order`, `OrderItem`, `Payment` and `OrderStatusHistory`. The schema lives in `server/prisma/schema.prisma`.

```bash
npm --prefix server exec prisma migrate dev --name <name>   # create a migration in development
npm run db:migrate:deploy                                    # apply migrations
npm run prisma:studio                                        # browse data at http://localhost:5555
```

> **Caution:** `prisma migrate reset` drops all data. Use it only on a local development database.

## Testing

The API test suites need a migrated and seeded database. Use a separate test database so your development data is untouched.

```bash
# one-time: create and prepare the test database
createdb -h localhost -U postgres ecommerce_oms_test
export TEST_DATABASE_URL="postgresql://postgres:postgres@localhost:5432/ecommerce_oms_test?schema=public"
DATABASE_URL="$TEST_DATABASE_URL" npm run db:migrate:deploy
DATABASE_URL="$TEST_DATABASE_URL" npm run db:seed

# run tests, type-check, lint and build
npm run test:server
npm run typecheck:server
npm run lint:client
npm run build
```

Suites cover authentication, security, products, customers, orders, metrics, health, and an end-to-end order flow.

## Docker

`docker-compose.prod.yml` runs PostgreSQL, the API and the web app together.

```bash
cp .env.example .env        # then set a strong JWT_SECRET and DB_PASSWORD
docker compose -f docker-compose.prod.yml up --build -d

# apply migrations on first run
docker compose -f docker-compose.prod.yml exec api npx prisma migrate deploy
```

The web app is served at http://localhost:3000 and the API at http://localhost:5001.

## Security Notes

- Passwords are stored as bcrypt hashes. Login uses a constant-time dummy comparison for unknown emails to prevent account enumeration.
- The JWT is kept in an HttpOnly cookie and is never exposed to browser JavaScript.
- Requests are validated with Zod, protected by Helmet, a CORS allow-list and rate limiting (stricter on auth routes), and traced with a request ID.
- Server-side authorization checks role and ownership on every protected route.

## Roadmap

- [ ] Add CI to run tests and builds on every push
- [ ] Add screenshots and a live demo link
- [ ] Email notifications for order status changes
- [ ] Payment gateway integration

## License

Released under the [MIT License](LICENSE).

## Author

**Sagar Sood** — [GitHub](https://github.com/sagarsood01)
