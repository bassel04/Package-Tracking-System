> Historical feature documentation. The integrated application uses async SQLAlchemy and the deployment commands in [the root README](../README.md).

# Person B — Integration handoff

## What's delivered

- `backend/app/models/{user,order,order_status_history}.py` and `backend/app/db/{base,session,init_db}.py` are from Person B's **existing branch** (not overwritten by this add-on).
- `backend/app/services/order_service.py`: create/list/detail/cancel business logic.
- `backend/app/schemas/order.py`: request + response Pydantic schemas.
- `backend/app/routers/orders.py`: four order routes.
- `database/Containerfile`: PostgreSQL 17 database image.
- `backend/tests/test_orders.py`: API unit tests with an isolated SQLite DB; PostgreSQL integration still requires separate tests.
- `database/README.md`: container/volume/secret/Compose handoff.

## Routes

| Method | Path | Role | Response |
| --- | --- | --- | --- |
| POST | `/api/orders` | USER | 201 + OrderRead |
| GET | `/api/orders/my?limit=50&offset=0` | USER | 200 + array of OrderRead (newest first) |
| GET | `/api/orders/{order_id}` | Owner USER only | 200 + OrderRead; 404 for unknown/other user's order |
| PATCH | `/api/orders/{order_id}/cancel` | Owner USER only | 200 + OrderRead; 409 unless status is PENDING |

`OrderRead` includes `courier` as null or `{id, name, phone}`; includes `courier_id` too. There is no password hash exposure.

## REQUIRED: Bassel must register router with real JWT dependency

The project uses the router factory to avoid hardcoding an auth module that has not been merged:

```python
from app.routers.orders import build_orders_router
from app.auth.dependencies import get_current_user  # REPLACE this path with Bassel's actual module
app.include_router(build_orders_router(get_current_user))
```

`get_current_user` MUST validate JWT, reject expired/bad tokens, and return an object with `.id`. The `User` ID comes from this verified object; no API body accepts `user_id`, `courier_id` or `status` as input. Do **not** use a fake/test dependency in production.

The shared `backend/app/db/session.py` must export `get_db`, and its `DATABASE_URL` must be configured before app startup.

## Teams

- Bassel: reuse Person B's User model and register `build_orders_router(get_current_user)` in `main.py` after merging.
- Boda: reuse `Order` and the status constants: PENDING, ASSIGNED, ACCEPTED, PICKED_UP, IN_TRANSIT, DELIVERED, CANCELLED. Status changes must insert into `OrderStatusHistory` *in the same transaction*. `Order.courier` links via `orders.courier_id`.
- Mohamed: admin courier assignment changes `courier_id` and `status`, and logs transition; delete with existing history will violate FK unless explicit policy is chosen (prefer soft delete or agreed cascades). Build Compose using `database/Containerfile` and named volume.

## Tests (after integration)

From `backend/`:

```powershell
.\.venv\Scripts\python.exe -m pip install -r requirements-orders.txt
.\.venv\Scripts\python.exe -m pytest tests/test_orders.py -v
```

These tests inject a **mocked authenticated user** and in-memory SQLite; they do NOT verify JWT, PostgreSQL, or Compose networking. Separately test real JWT behavior, PostgreSQL FKs and constraints, and Podman deployment before submission.

## Git / merge

Work on `feature/orders-database`. Review `git status` and `git diff` then commit **only your Person B files**; do not accidentally commit `backend/.env`, `database/.env`, `database/pg_password.txt`, `.venv`, or teammate changes. `backend/app/db/session.py` is currently untracked locally, and must be tested/reviewed before staging. The other branches will NOT receive your files automatically on push; use a reviewed PR / coordinated merge.
