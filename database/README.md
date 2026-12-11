> Historical feature documentation. The integrated application uses async SQLAlchemy and the deployment commands in [the root README](../README.md).

# Person B — PostgreSQL Container (Phase 2)

Build the database image from the **repository root**:

```powershell
podman build -t pkg-tracking-db:local -f database/Containerfile database
```

The existing local development database can remain running (`pkg-tracking-postgres` on port 5433).
Do not delete its volume (`pkg_tracking_data`).

For an **independent manual Podman demonstration** on port 5434, use a NEW named volume and a Podman secret (never commit the password file):

```powershell
podman volume create pkg_tracking_demo_data
# Store a strong password in a local untracked file, e.g. database/pg_password.txt.
# Ensure database/pg_password.txt is ignored by Git.
podman secret create pkg_demo_pg_password database/pg_password.txt
podman run -d --name pkg-demo-postgres `
  -p 127.0.0.1:5434:5432 `
  -e POSTGRES_USER=tracking_user `
  -e POSTGRES_DB=package_tracking `
  -e POSTGRES_PASSWORD_FILE=/run/secrets/pkg_demo_pg_password `
  --secret pkg_demo_pg_password `
  -v pkg_tracking_demo_data:/var/lib/postgresql/data `
  pkg-tracking-db:local
podman exec pkg-demo-postgres pg_isready -U tracking_user -d package_tracking
```

**Important:** Do NOT pass `POSTGRES_PASSWORD` and `POSTGRES_PASSWORD_FILE` at the same time. The image's entrypoint refuses both. Do not point your new demo container at the existing live volume unless the existing PostgreSQL container is stopped safely. Never use `podman volume rm` on volumes containing project data.

For Mohamed's `compose.yaml`, the database service must:
- Build from `database/Containerfile` (or use an image built from it).
- Use `POSTGRES_USER`, `POSTGRES_DB`, and `POSTGRES_PASSWORD_FILE` with the mounted Podman secret.
- Mount a **named volume** at `/var/lib/postgresql/data`.
- Be reachable to backend containers using the database service hostname, usually `db`, on port `5432` (not localhost:5433 inside containers).
- Share the Compose network with the backend container.

For local host development, `DATABASE_URL` points to `127.0.0.1:5433`. For Compose backend, it should point to `db:5432` (with the correct DB name/credentials). There is no need to publish database port `5432` publicly for a backend container to reach it on an internal network.

The repository's Docker Hub push/tag workflow belongs to Person C and must use the team-selected repository names and account; don't invent or embed them here.
