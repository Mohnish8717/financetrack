# Personal Finance Tracker — Smart Budgeting Backend

A production-quality **Node.js/Express** backend for personal and family finance management with role-based access control, intelligent alerts, and analytics.

> **Who is it for?** Individuals, families, and roommates who want to track spending, manage budgets, split expenses, and receive smart financial alerts — all through a secure REST API.

## Problem Statement

Managing household finances across multiple people is complex. Existing tools either lack proper access control (everyone sees everything) or don't handle shared expenses well. This system solves both problems with 5-tier RBAC and built-in expense splitting, plus 7 types of intelligent alerts that proactively help users stay on budget.

## Key Features

- 🔐 **5-Role RBAC** — Owner, Adult, Limited, Viewer, Guest with 30+ granular permissions
- 💰 **Transaction Management** — Full CRUD with filtering, pagination, sorting, search, CSV import
- 📊 **Budget Tracking** — Category budgets with real-time spending calculations (ON_TRACK / AT_LIMIT / EXCEEDED)
- 🔔 **7 Smart Alert Types** — Budget thresholds, anomaly detection, recurring payment reminders, low balance warnings, and more
- 👨‍👩‍👧 **Family/Household Sharing** — Invite members, assign roles, view consolidated data
- 🤝 **Roommate Expense Splitting** — Equal, proportional, or custom splits with settlement tracking
- 📈 **Dashboard Analytics** — Overview, category breakdown, monthly trends, net worth tracking
- ✅ **78 Automated Tests** — Unit and integration tests with Jest + Supertest

## Tech Stack

| Component | Technology |
|-----------|-----------|
| Runtime | Node.js |
| Framework | Express.js |
| Database | SQLite (better-sqlite3) |
| Auth | JWT (jsonwebtoken) |
| Validation | Joi |
| Password Hashing | bcryptjs |
| Testing | Jest + Supertest |

## Quick Start

```bash
# Clone and install
git clone <repo-url>
cd "personalfinance tracking system"
npm install

# Configure environment
cp .env.example .env
# Edit .env as needed (defaults work out of the box)

# Seed demo data (optional)
npm run seed

# Start server
npm start
# → http://localhost:3000

# Run tests
npm test
```

## API Documentation

**Base URL**: `http://localhost:3000/api`
**Auth**: `Authorization: Bearer <jwt_token>`

### Authentication (Public)
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/auth/signup` | Register new user (creates family) |
| POST | `/auth/login` | Login, returns JWT |
| POST | `/auth/accept-invitation/:token` | Accept family invite |

### Transactions (Auth Required)
| Method |         Endpoint       | Description                  |
|--------|------------------------|------------------------------|
| POST   | `/transactions`        | Create transaction           |
| GET    | `/transactions`        | List with filters/pagination |
| GET    | `/transactions/:id`    | Get single transaction       |
| PUT    | `/transactions/:id`    | Update transaction           |
| DELETE | `/transactions/:id`    | Soft-delete transaction      |
| POST   | `/transactions/import` | CSV bulk import              |

**Query Parameters**: `page`, `limit`, `sortBy` (date/amount/category), `sortOrder` (ASC/DESC), `startDate`, `endDate`, `category`, `type`, `minAmount`, `maxAmount`, `merchantName`, `tag`, `search`

### Budgets (Auth Required)
| Method |         Endpoint       | Description                  |
|--------|------------------------|------------------------------|
| POST   | `/budgets`             | Create budget (OWNER only)   |
| GET    | `/budgets`             | List with spending data      |
| GET    | `/budgets/:id`         | Get budget with status       |
| PUT    | `/budgets/:id`         | Update budget (OWNER only)   |
| DELETE | `/budgets/:id`         | Deactivate budget            |

### Alerts (Auth Required)
| Method |         Endpoint       | Description                  |
|--------|------------------------|------------------------------|
| GET    | `/alerts`              | List alerts (filterable)     |
| PATCH  | `/alerts/:id/read`     | Mark as read                 |
| PATCH  | `/alerts/:id/dismiss`  | Dismiss alert                |
| GET    | `/alerts/preferences`  | Get alert preferences        |
| PUT    | `/alerts/preferences`  | Update preferences           |
| POST   | `/alerts/monthly-summary` | Generate monthly summary     |

### Dashboard (Auth Required)
| Method |         Endpoint       | Description                  |
|--------|------------------------|------------------------------|
| GET    | `/dashboard/overview`  | Period summary               |
| GET    | `/dashboard/categories`| Category breakdown           |
| GET    | `/dashboard/trends`    | Monthly income/expense trends|
| GET    | `/dashboard/net-worth` | Net worth tracking           |

### Users (Auth Required)
| Method |         Endpoint       | Description                  |
|--------|------------------------|------------------------------|
| GET    | `/users/profile`       | Get own profile              |
| PATCH  | `/users/profile`       | Update profile               |
| POST   | `/users/invite`        | Invite member (OWNER)        |
| PATCH  | `/users/:userId/role`  | Change role (OWNER)          |
| GET    | `/users/family-members`| List family members          |

### Shared Expenses (Auth Required)
| Method |         Endpoint                       | Description                  |
|--------|----------------------------------------|------------------------------|
| POST   | `/shared-expenses`                     | Create shared expense        |
| GET    | `/shared-expenses`                     | List shared expenses         |
| GET    | `/shared-expenses/settlements`         | List settlements             |
| GET    | `/shared-expenses/balances`            | Who owes whom                |
| PATCH  | `/shared-expenses/settlements/:id/pay` | Mark settled                 |

## Database Schema

```
families ──────────────────── users ──────────────────── alert_preferences
    │                          │ │
    ├── budgets                │ ├── recurring_transactions
    │                          │ │
    ├── transactions ──────────┘ ├── alerts
    │       │                    │
    │       └── shared_expenses ─┤
    │               │            │
    └── settlements ┘            └── invitations
```

**Key Tables**: families, users, transactions, budgets, alerts, alert_preferences, shared_expenses, settlements, recurring_transactions, invitations

- All monetary values use REAL with application-level 2-decimal rounding
- Transactions support soft delete (`isDeleted` flag)
- Indexes on `(familyId, date)`, `(userId)`, `(category)` for performance

## Architecture

```
Request → Route → [Auth MW] → [RBAC MW] → Controller → Validator → Service → Model → DB
                                                                       ↓
                                                                   Alert Service
                                                                   (async checks)
```

**Layers**: Routes → Controllers → Services → Models, with middleware for cross-cutting auth/RBAC/error handling.

## RBAC Permission Matrix (30+ Permissions)

| Feature | Owner | Adult | Limited | Viewer | Guest |
|---------|:-----:|:-----:|:-------:|:------:|:-----:|
| Create transaction | ✅ | ✅ | ✅ | ❌ | ❌ |
| View family transactions | ✅ | ✅ | ❌ | ❌ | ❌ |
| Create/manage budgets | ✅ | ❌ | ❌ | ❌ | ❌ |
| Invite members | ✅ | ❌ | ❌ | ❌ | ❌ |
| View shared expenses | ✅ | ✅ | ❌ | ❌ | ✅ |
| Dashboard overview | ✅ | ✅ | ✅ | ✅ | ❌ |
| Net worth tracking | ✅ | ✅ | ❌ | ❌ | ❌ |

## Alert System (7 Types)

1. **Budget Threshold** — spending reaches X% of budget limit
2. **Budget Exceeded** — spending surpasses budget limit
3. **Anomaly Detection** — transaction >1.5× category average (last 3 months)
4. **Monthly Summary** — month-end income/expense/savings recap
5. **Recurring Payment Reminder** — payment due within 2 days
6. **Low Balance** — balance falls below user threshold
7. **Payment Due** — shared expense settlement needed

## Assumptions

- SQLite chosen for zero-config local development; the data access layer can be swapped to PostgreSQL for production
- "Balance" is calculated as all-time income − expenses (no external bank account integration)
- Alert checks run synchronously after each transaction (a production system would use a job queue)
- CSV import expects columns: `amount,type,category,date,description,merchantName,tags,isShared`
- Invitation tokens expire after 7 days

## Environment Variables

| Variable                | Default            | Description                                    |
|-------------------------|------------|------------------------------------------------|
| `PORT`                  | 3000       | Server port                                    |
| `JWT_SECRET`            | dev-secret | JWT signing secret (**change in prod**)          |
| `JWT_EXPIRES_IN`        | 7d         | Token expiry                                   |
| `DB_PATH`               | ./data/finance.db | SQLite file path                               |
| `LOW_BALANCE_THRESHOLD` | 500        | Default low balance warning                    |
| `ANOMALY_MULTIPLIER`    | 1.5        | Anomaly detection multiplier                   |
