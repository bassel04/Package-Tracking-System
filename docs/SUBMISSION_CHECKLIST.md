# University submission checklist

Reviewed on 2026-12-07 against the supplied `Phase 1 - SLB 423 - 2026.pdf` and `Phase 2 - SLB 423 - 2026.pdf` in the parent course directory.

## Scope and supplied team details

TA: Amany. Student IDs: [redacted], [redacted], [redacted], [redacted].
Group: G1 (submission name `Amany_G1_[redacted]_[redacted]_[redacted]_[redacted]`). The video link was not supplied. Docker Hub publication was subsequently completed and verified during the publishing follow-up; its earlier omission is resolved.

## Phase 2 grading requirements

| Requirement | Evidence / status |
| --- | --- |
| Backend source and Containerfile (10) | Included; image built and backend running |
| Frontend source and Containerfile (10) | Included; production Vite/Nginx image built and running |
| Database configuration and Containerfile (10) | PostgreSQL 17 image built and running |
| Inter-container integration (15) | All six live smoke checks passed for both deployments |
| Manual deployment, without Compose (15) | `python scripts/deploy_manual.py` built and started all three services using native Podman commands |
| Compose deployment (15) | `podman compose up -d` confirmed all services running, database/backend healthy |
| Push images to registry (10) | COMPLETED: all three `3miat/package-tracking-*` images published with tag `submission`; anonymous access and local image matches verified in `PUBLISHED_IMAGES.json` |
| Secrets (5) | Native Podman Secrets created and mounted in the manual deployment; Compose mounts ignored secret files |
| Persistent volumes (10) | Manual named volume verified mounted at `/var/lib/postgresql/data`; Compose uses its separate named volume |

Manual deployment uses `package-tracking-manual-{db,backend,frontend}`, network `package-tracking-manual-network`, volume `package-tracking-manual-data`, and ports 5544/8100/8180. Native secrets are `package-tracking-manual-db_password` and `package-tracking-manual-secret_key`. Secret values are excluded from source and the archive.

## Required handoff files

- `SUBMISSION.txt`: repository/backend/frontend links and the supplied TA/student details.
- `README.md`: technologies, features, architecture, database relationships, both deployment approaches, secrets, account provisioning, tests, demonstration, publishing instructions, and known limitations.
- `docs/Package-Tracking-System.postman_collection.json`: 24 requests covering all 22 OpenAPI operations, with empty credential/token variables.
- Backend, frontend, database source/configuration; all three Containerfiles; `compose.yaml`; dependency manifests/lockfile; `.env.example`; automated tests.
- Historical technical documentation is retained and marked with the current README as the authoritative deployment instructions.

## Verification for the packaged application

Backend source and backend tests are unchanged from tested integration commit `e0e33fc`. On 2026-12-07 the React frontend was redesigned as a role-based dashboard and its browser tests were extended; see the redesign section of [INTEGRATION_FINAL.md](INTEGRATION_FINAL.md). The manual (port 8180) deployment was updated to the current frontend and passed all six smoke checks. The Docker Hub frontend image still predates the frontend changes; the database and backend images are unaffected. The local tag `localhost/package-tracking-frontend:submission` is already rebuilt from the current source, so publishing only needs `podman tag localhost/package-tracking-frontend:submission docker.io/3miat/package-tracking-frontend:submission` and `podman push docker.io/3miat/package-tracking-frontend:submission` (or `python scripts/publish_images.py 3miat --tag submission`), then updating the frontend digests in `PUBLISHED_IMAGES.json`.

Fresh submission checks:

- SQLite backend suite: 71 passed, 1 PostgreSQL-only test skipped.
- Chromium end-to-end suite: 5 passed against the real Compose stack (after the simplified frontend).
- TypeScript type check and production frontend build: passed.
- Compose live smoke checks: 6 passed.
- Native/manual live smoke checks: 6 passed.
- All three manual image builds and container startup: passed.
- Postman operation coverage and empty credential checks: passed.
- Script undefined-name/unused-import checks and Git whitespace/conflict checks: passed.

Previously executed checks still correspond to the unchanged application source: PostgreSQL suite 72 passed (including concurrent acceptance), Courier suite 17 passed, npm audit zero vulnerabilities.

The browser tests cover customer registration/login, order creation, Admin login/assignment, Courier login/acceptance/pickup/transit/delivery, customer tracking/history, cancellation, decline, and expired sessions.

## Outstanding external requirements

1. Group identifier: G1 (supplied 2026-12-07).
2. Phase 1 requests TA collaborator access and a public demonstration-video link. These have not been verified/provided; the complete API collection is included.
3. Google Classroom upload is performed by the team; this task prepares the local ZIP only.

The ZIP can contain a complete, tested source project while these external grading requirements remain incomplete. Docker Engine was not separately started; all container validation used Podman. No original worktree, pre-existing application container, or database volume was removed.

## Registry verification follow-up

All three image manifests were retrieved anonymously from Docker Hub on 2026-12-07 and their config digests matched the locally tested submission images. The frontend upload initially failed during intermittent DNS resolution; a temporary VM-only DNS configuration completed the upload, and the original resolver symlink was restored. No registry token or credentials are stored in these documents.
