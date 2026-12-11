# Package Tracking System

FastAPI + async SQLAlchemy + PostgreSQL, with one React/Vite application for customers (`USER`), couriers (`COURIER`), and admins (`ADMIN`).

## Features and architecture

Customers register/login, create deliveries, view their own orders and history, and cancel pending orders. Couriers accept or decline assignments and advance delivery status. Admins search/filter orders, assign/reassign couriers, update statuses, and delete orders.

### Frontend

One simple React application serves all three roles. The sign-in form has a "Sign in as" choice (Customer, Admin, Courier); sign-in is refused if it does not match the account role returned by the server. After sign-in there is a header with the signed-in user, a navigation list, and plain tables and forms (white background, gray borders, one blue color, no animations). Pages use hash routes, so refresh and the back button work. Each role only sees its own pages; the backend still enforces every permission.

| Role | Navigation |
| --- | --- |
| Customer (`USER`) | Dashboard, Create Order, My Orders (filter, search, cancel pending orders), Track Order (details, progress and status history), Order History |
| Admin | Dashboard, All Orders (search and filters), Assign Courier (assign or reassign before pickup), Couriers, Order Details (assign, change status, delete, history) |
| Courier | Dashboard, Assigned Orders, Accept / Decline Orders, Update Delivery Status (Picked Up → In Transit → Delivered), Delivery History |

Source layout: `src/App.tsx` (session and role routing), `src/pages/{customer,admin,courier}`, shared pieces in `src/components` (`Layout`, `OrderView`, `ui`), API clients in `src/api`, helpers in `src/lib`, styles in `src/styles/app.css`.

React 18 / Vite 7 sends authenticated JSON requests through Nginx (or Vite in development) to FastAPI. FastAPI uses SQLAlchemy 2 async sessions and asyncpg to access PostgreSQL 17. JWT enforces roles; Argon2 hashes new passwords and bcrypt remains supported. Container runtime: Podman; production frontend: Nginx; tests: pytest and Playwright.

Database relationships: `users` has a unique email and role. Each `orders` row has one customer (`user_id`) and an optional courier (`courier_id`), both referencing `users`. Each `order_status_history` row references its order and the user who changed it, recording old/new status and time. See [database design](docs/database-design.md).

## Start with Podman Compose

Prerequisites: a running Podman machine, a Compose provider, and Python for generating local secrets. Run these commands from the integration repository root.

Windows PowerShell:

```powershell
.\deploy.ps1
```

Linux/macOS:

```bash
bash deploy.sh
```

Equivalent commands, if Podman is already on PATH:

```bash
python scripts/init_secrets.py
podman compose up -d --build
podman compose ps
python scripts/smoke_http.py
```

Open **http://localhost:8080**. API documentation: **http://localhost:8000/docs**.
PostgreSQL is available on **127.0.0.1:5434**. Ports can be changed with `DB_PORT`, `BACKEND_PORT`, and `FRONTEND_PORT` before starting Compose.

The Compose project is named `package-tracking-final`. It creates its own network and `package-tracking-final_postgres_data` volume; it does not reuse the previous development container or its volume. Do not run `down -v` against a database you need to preserve. `podman compose stop` stops this stack without deleting data.

`secrets/db_password` and `secrets/secret_key` are generated once, ignored by Git, and mounted into containers. Keep them for subsequent starts; regenerating a password does not change an existing PostgreSQL volume's password. No credentials are embedded in source code.

On this Windows installation, if `podman` is missing from PATH:

```powershell
$env:PATH = "$env:LOCALAPPDATA\Programs\Podman;$env:PATH"
```

## Manual Podman deployment (without Compose)

The second required approach uses native `podman build`, `network create`, `volume create`, `secret create`, and `run` commands. It creates three independent containers and never invokes Compose:

```bash
python scripts/deploy_manual.py
python scripts/smoke_http.py --frontend http://127.0.0.1:8180 --backend http://127.0.0.1:8100
podman secret ls
podman volume inspect package-tracking-manual-data
```

Open http://localhost:8180; Swagger is http://localhost:8100/docs. This deployment uses a separate network, native Podman Secrets, a persistent named database volume, and ports 8180/8100/5544. It preserves the Compose stack. Commands are printed during execution and are visible in `scripts/deploy_manual.py`. Use `--no-build` to reuse its images. If the manual containers already exist, resume with `podman start package-tracking-manual-db package-tracking-manual-backend package-tracking-manual-frontend`; the script refuses to replace them. For manual staff provisioning, replace `podman compose exec backend` below with `podman exec -it package-tracking-manual-backend`.

Compose uses secret files mounted through the Compose provider; the manual approach imports those values into the native Podman Secrets store. Values are never hardcoded or printed.

## Image build and Docker Hub publication

The manual script builds these three tags directly from their Containerfiles:

```bash
podman build -t localhost/package-tracking-db:submission -f database/Containerfile database
podman build -t localhost/package-tracking-backend:submission -f backend/Containerfile backend
podman build -t localhost/package-tracking-frontend:submission -f frontend/Containerfile frontend
```

The Phase 2 assignment requires registry publication. To publish to your own Docker Hub namespace, authenticate interactively, then replace `YOUR_NAMESPACE`:

```bash
podman login docker.io
python scripts/publish_images.py YOUR_NAMESPACE --tag submission
```

The script tags and pushes all three images as `docker.io/YOUR_NAMESPACE/package-tracking-{db,backend,frontend}:submission`. It stops on failure and never stores credentials in source. **All three images are published and verified on Docker Hub:**

- [PostgreSQL](https://hub.docker.com/r/3miat/package-tracking-db)
- [Backend](https://hub.docker.com/r/3miat/package-tracking-backend)
- [Frontend](https://hub.docker.com/r/3miat/package-tracking-frontend)

Use tag `submission`:

```bash
podman pull docker.io/3miat/package-tracking-db:submission
podman pull docker.io/3miat/package-tracking-backend:submission
podman pull docker.io/3miat/package-tracking-frontend:submission
```

Anonymous registry access and matching local image IDs were verified on 2026-12-07. Immutable manifest digests are recorded in [docs/PUBLISHED_IMAGES.json](docs/PUBLISHED_IMAGES.json).

## Accounts

Customers register through the application. Public registration always creates a `USER`; it cannot grant Admin or Courier privileges.

Create staff accounts explicitly. Each command prompts for a password and confirmation; passwords are not command-line arguments:

```bash
podman compose exec backend python -m app.create_user --role ADMIN --email admin@example.com --name Admin --phone 01000000001
podman compose exec backend python -m app.create_user --role COURIER --email courier@example.com --name Courier --phone 01000000002
```

All three roles sign in on the same page. Existing bcrypt password hashes remain supported; new passwords use Argon2. Login accepts JSON `{ "email": "...", "password": "..." }` and returns a JWT plus the public user record.

## Demonstration

1. Register and sign in as a customer. Create an order with a future delivery time.
2. Sign in as Admin in a separate browser profile. Find the order and assign a courier.
3. Sign in as that courier. Accept the order, then use **Mark as Picked Up**, **Start Transit**, and **Confirm Delivered**.
4. Refresh the customer's orders. Open **Details & history** to see delivery status and all six history entries.
5. Also demonstrate customer cancellation of a pending order, or courier decline followed by reassignment.

## Local development

Use **Python 3.12** (matching the backend image) and **Node 22.12+**. Start the database with Compose first:

```bash
python scripts/init_secrets.py
podman compose up -d db
```

PowerShell backend setup:

```powershell
cd backend
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
Copy-Item .env.example .env
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Do not overwrite an existing `.env`; compare it with `.env.example` instead. Stop the Compose backend before starting a local backend on the same port. On Linux/macOS, use `python3.12`, `.venv/bin/python`, and `cp` equivalents.

In another terminal:

```bash
cd frontend
npm ci
npm run dev
```

Open http://localhost:5173. Vite proxies `/api` to the local backend. Production Nginx uses `BACKEND_URL=http://backend:8000` and preserves the `/api` prefix.

## Tests

From `backend` with dependencies installed:

```powershell
.\.venv\Scripts\python.exe -m pytest -q
.\.venv\Scripts\python.exe -m pytest tests/test_courier.py -q
```

Default tests use a fresh in-memory SQLite database. For PostgreSQL, create a separate database and set `TEST_DATABASE_URL` to an asyncpg URL for it. Its name must end in `_test`; the suite recreates that database's schema. Never point it at application data.

Frontend checks:

```bash
cd frontend
npm run typecheck
npm run build
npm audit
```

Browser integration tests run against the actual Compose frontend/backend/PostgreSQL stack. First provision unique test staff accounts in the demo database (from `backend`, with the `.env.example` settings configured):

```powershell
.\.venv\Scripts\python.exe -m tests.prepare_browser
cd ..\frontend
npx playwright install chromium
npm run test:e2e
```

The three browser tests cover all three roles end to end (create, assign, accept, pick up, transit, deliver, tracking with six history entries, order/delivery history), mobile layout with cancellation, courier decline, re-assignment and the reassign option, session expiry, and role separation in both the UI and the API. These tests register customers, create real demo orders, and leave them available for inspection. Test credentials and screenshots are saved under ignored `.test-results/`; they must not be committed. Use `E2E_BASE_URL` if the frontend is on a different port.

## API and business rules

- Customer: `POST /api/orders`, `GET /api/orders/my`, `GET /api/orders/{id}`, `PATCH /api/orders/{id}/cancel`.
- Courier: `GET /api/courier/orders?status=ASSIGNED`, `GET /api/courier/orders/{id}`, and `PATCH /api/courier/orders/{id}/accept`, `/decline`, `/status`.
- Admin: `GET /api/admin/orders?status=PENDING&search=Books`, `/orders/{id}`, `/couriers`, `/users`; `PATCH /api/admin/orders/{id}/assign`, `/status`; `DELETE /api/admin/orders/{id}`.
- History: `GET /api/orders/{id}/history`, authorized for the owner, currently assigned courier, or Admin.
- Health: `/health` and `/api/health` execute a database query.

The customer role is stored as `USER`; the interface calls it Customer. Customers only see their own orders. Couriers only see assigned orders and receive 403 if they try to access another assignment. Customers receive 404 for another customer's order.

Delivery flow: `PENDING -> ASSIGNED -> ACCEPTED -> PICKED_UP -> IN_TRANSIT -> DELIVERED`. Every status change creates history in the same transaction. PostgreSQL row locks serialize concurrent changes. Declining an `ASSIGNED` order returns it to `PENDING` and clears the courier. Customers can cancel only `PENDING` orders. Admins can cancel before pickup and reassign before pickup; a new courier must accept the reassignment. Terminal orders cannot advance or be reassigned.

`app.database` owns the only Base, engine, and async session factory. `app.db` exports compatibility aliases only. Startup creates missing tables; it does not migrate an incompatible existing schema. Use the isolated Compose database for the submission demo.

Integration provenance and actual validation results are in [docs/INTEGRATION_FINAL.md](docs/INTEGRATION_FINAL.md).

## API collection and submission notes

Import [the Postman collection](docs/Package-Tracking-System.postman_collection.json), set `baseUrl` and your local account variables, and run the role-specific login requests. Tokens, courier ID and newly created order ID are captured automatically. For delivery progression, send `PICKED_UP`, then `IN_TRANSIT`, then `DELIVERED` to the Courier status request. Do not export populated passwords or tokens.

[SUBMISSION.txt](SUBMISSION.txt) contains the supplied TA/student details and repository links. [The submission checklist](docs/SUBMISSION_CHECKLIST.md) distinguishes verified deliverables from uncompleted university requirements. Existing incompatible database schemas are not migrated automatically; use a fresh isolated volume. Docker Engine was not separately tested; validation used Podman.
