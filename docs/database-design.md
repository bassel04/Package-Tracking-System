> Historical feature documentation. The integrated application uses async SQLAlchemy and the deployment commands in [the root README](../README.md).

# Package Tracking System — Database Design

## 1. Overview

This database supports three types of users:

- USER: Creates and tracks delivery orders.
- COURIER: Handles assigned deliveries.
- ADMIN: Manages orders and courier assignments.

## 2. Entity Relationship Diagram

```mermaid
erDiagram

    users ||--o{ orders : creates
    users |o--o{ orders : delivers
    orders ||--o{ order_status_history : has
    users ||--o{ order_status_history : changes

    users {
        int id PK
        string name
        string email UK
        string phone
        string password_hash
        string role
    }

    orders {
        int id PK
        int user_id FK
        int courier_id FK
        string pickup_location
        string dropoff_location
        string package_details
        datetime delivery_time
        string status
        datetime created_at
        datetime updated_at
    }

    order_status_history {
        int id PK
        int order_id FK
        string old_status
        string new_status
        int changed_by FK
        datetime changed_at
    }
```

## 3. Relationships

### User creates Orders
- One user can create many orders.
- Each order belongs to exactly one user.
- Foreign Key: orders.user_id → users.id

### Courier delivers Orders
- One courier can be assigned many orders.
- Each order can have zero or one assigned courier.
- Foreign Key: orders.courier_id → users.id
- courier_id is nullable.

### Order has Status History
- One order can have many status history records.
- Each history record belongs to exactly one order.
- Foreign Key: order_status_history.order_id → orders.id

### User changes Order Status
- One user can perform many status changes.
- Each history record references the user who performed the change.
- Foreign Key: order_status_history.changed_by → users.id

## 4. User Roles

- USER
- COURIER
- ADMIN

## 5. Order Status Values

- PENDING
- ASSIGNED
- ACCEPTED
- PICKED_UP
- IN_TRANSIT
- DELIVERED
- CANCELLED

## 6. Important Constraints

- Every table must have a Primary Key.
- User emails must be unique.
- Passwords must be securely hashed.
- Every order must reference an existing user.
- courier_id can be NULL.
- Assigned couriers must have the COURIER role.
- Each status history record must reference an existing order.
- Status changes must follow the defined business rules.
- Timestamps should use timezone-aware values stored in UTC.

## 7. Design Notes

- Users and couriers share the same users table.
- Order ownership and courier assignment use separate foreign keys.
- The orders table stores the current order status.
- The order_status_history table records status transitions.
- Courier assignment history is not tracked separately in version 1.
- Role validation and status transition rules must be enforced by the backend.