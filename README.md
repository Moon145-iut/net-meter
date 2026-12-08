# NetOps ERP — ISP Management & Network Operations Platform

A full-stack Enterprise Resource Planning (ERP) platform designed to streamline Internet Service Provider (ISP) operations through centralized subscriber management, subscription billing, network authentication, support ticketing, inventory management, and operational analytics.

Built with **React, Laravel, Python, MariaDB, and FreeRADIUS**, the platform integrates business operations with network access management through modular backend services and REST APIs.

## Overview

Internet Service Providers manage several interconnected operational processes, including customer onboarding, subscription management, recurring billing, network authentication, technical support, and infrastructure monitoring.

NetOps ERP aims to centralize these workflows into a unified management platform, reducing manual operations and improving visibility into business and network activities.

## Key Features

### 1. Customer & Subscriber Management
- Centralized customer registration and profile management.
- Internet plan and subscription management.
- Subscription lifecycle tracking.
- Subscriber activation eligibility checks.

### 2. Billing & Payment Management
- Invoice generation and management.
- Payment recording and receipt management.
- Recurring billing workflows.
- Payment verification before subscriber activation.
- Outstanding and overdue invoice tracking.

### 3. FreeRADIUS Integration
- Integration with FreeRADIUS for subscriber authentication.
- Automated RADIUS credential provisioning through subscriber lifecycle workflows.
- Internet plan group assignment.
- Subscriber activation, suspension, reactivation, and cancellation workflows.
- RADIUS authentication and accounting data integration.
- Network session visibility through RADIUS accounting records.

### 4. Support Ticket Management
- Customer complaint and support ticket tracking.
- Ticket categorization and priority management.
- Staff assignment and status transitions.
- Persistent support notes and resolution history.
- Audit trail for ticket activities.

### 5. Inventory Management
- Network equipment and asset management.
- Asset assignment and tracking.
- Inventory movement records.
- Equipment status monitoring.

### 6. RevenueGuard — Python-Based Revenue Assurance
- Independent Python FastAPI service for revenue anomaly analysis.
- Revenue-related finding generation and processing.
- Persistent scan and finding history.
- Finding acknowledgement, resolution, and reopening workflows.
- Severity and status-based filtering.

### 7. Reports & Analytics
- Financial activity reporting.
- Subscriber and subscription statistics.
- Support ticket analytics.
- Inventory summaries.
- RevenueGuard monitoring statistics.
- Date-filtered reports and CSV export.

### 8. System Administration
- Authentication using Laravel Sanctum.
- Role-Based Access Control (RBAC).
- Permission-protected API endpoints.
- Company profile settings.
- System health monitoring.
- Audit log visibility.



### Architecture Components

| Component | Responsibility |
|---|---|
| React Frontend | Management dashboard and user interface |
| Laravel Backend | Business logic, REST APIs, authentication and authorization |
| ERP Database | Customer, subscription, billing and operational records |
| RADIUS Database | Authentication credentials, group policies and accounting records |
| FreeRADIUS | Network authentication and authorization |
| Python FastAPI | RevenueGuard analysis service |

## Technology Stack

| Category | Technologies |
|---|---|
| Frontend | React.js, Vite, Tailwind CSS, React Router, Lucide React |
| Backend | PHP, Laravel, REST API, Laravel Sanctum |
| Python Service | Python, FastAPI, Uvicorn |
| Database | MariaDB, SQL |
| Network Authentication | FreeRADIUS |
| API Integration | REST APIs, Axios, Swagger / OpenAPI |
| Testing | PHPUnit, Python unittest, Playwright (QA suite) |
| Development Tools | Git, GitHub, VS Code, Ubuntu / WSL |
| Deployment Architecture | Nginx, PHP-FPM, systemd |

### Network Authentication

The platform integrates Laravel business operations with FreeRADIUS SQL-backed authentication.

- Active subscribers can authenticate using provisioned credentials.
- Suspended subscribers are configured to reject new authentication attempts.
- Reactivated subscribers can regain authentication eligibility.
- Cancelled subscribers have their managed credentials removed and authentication blocked.
- Existing RADIUS accounting records can be used for session visibility.

**Note:** Immediate disconnection of an already established network session requires additional NAS-specific integration and is not included in the current implementation.

## Security & Reliability

The platform incorporates several security-oriented engineering practices:

- Token-based authentication with Laravel Sanctum.
- Backend-enforced role and permission checks.
- Validated subscription lifecycle transitions.
- Controlled access to RADIUS database operations.
- Transaction-oriented database operations across ERP and RADIUS schemas.
- Audit logging for important operational activities.
- Input validation and API request throttling.
- Protection against exposing sensitive credentials in application logs.
- Separate configuration for automated billing and RADIUS lifecycle operations.


## Local Development Setup

### Prerequisites

- PHP and Composer
- Node.js and npm
- Python 3
- MariaDB
- FreeRADIUS
- Git

### 1. Clone the Repository

```bash
git clone https://github.com/Moon145-iut/net-meter.git
cd net-meter
```

### 2. Configure Laravel Backend

```bash
cd backend

composer install

cp .env.example .env

php artisan key:generate
```

Configure your ERP and RADIUS database connections in the environment configuration.

Run migrations only after reviewing the database configuration and pending migrations.

```bash
php artisan migrate
php artisan serve
```

### 3. Start React Frontend

```bash
cd frontend

npm install
npm run dev
```

Configure the frontend API base URL to point to the Laravel backend.

### 4. Start Python Service

```bash
cd python-service

python3 -m venv .venv

source .venv/bin/activate

pip install -r requirements.txt

uvicorn app.main:app --reload --port 8001
```

The Python service exposes OpenAPI documentation when running, subject to its configured routes.

### 5. Network Integration

Install and configure FreeRADIUS with its SQL module and connect it to the RADIUS database.

Verify the authentication and accounting configuration before enabling subscriber provisioning.

**Important:** Local development instructions are provided as a starting point. Database setup, environment variables, service configuration, and deployment requirements must be adapted to your environment.

## Testing & Quality Assurance

The project includes a QA-oriented testing approach covering:

- API authentication and authorization.
- Subscriber lifecycle validation.
- Billing and payment eligibility.
- RADIUS authentication behavior.
- Database consistency.
- Support ticket state transitions.
- RevenueGuard finding persistence.
- Frontend routing and protected pages.
- Regression testing and build verification.

Planned and prepared QA assets include manual test cases, test documentation, Python unit tests, Laravel API tests, Playwright browser tests, and GitHub Actions workflows.

Actual test execution results should be documented separately with reproducible evidence.

## Current Development Status

The project has been developed incrementally across infrastructure, ERP modules, RADIUS integration, analytics, and QA preparation.

| Module | Development status |
|---|---|
| Core ERP and billing | Implemented, based on development records |
| Authentication and RBAC | Core implementation reported |
| FreeRADIUS integration | Implemented incrementally; full production verification pending |
| Support ticket management | Implementation described |
| Inventory management | Implementation described |
| RevenueGuard | Core and persistent history implementation described |
| Reports and analytics | Implementation described |
| System settings | Implementation described |
| Staff and role administration | Pending further implementation |
| Production deployment | Not yet verified |

Some operational features remain outside the current scope, including automatic overdue suspension, immediate NAS session disconnection, and production-grade scheduled billing.

## Future Improvements

- Automated subscription expiry and overdue suspension.
- NAS-specific session disconnection using Dynamic Authorization.
- Enhanced network monitoring and bandwidth analytics.
- Expanded staff and role administration.
- Automated notification and alerting workflows.
- Expanded integration and regression test coverage.
- Production deployment with monitoring, backups, and recovery procedures.


## It demonstrates practical work involving:

- Full-stack application architecture.
- REST API development and integration.
- Relational database design and transactions.
- Business workflow automation.
- Network authentication integration.
- Backend security and access control.
- Cross-service communication.
- Software testing and defect investigation.

---

**Project:** NetOps ERP — ISP Management & Network Operations Platform  
**Repository:** https://github.com/Moon145-iut/net-meter  
**Developer:** Fatema Tuz Zohora Moon
