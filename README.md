# Delivery & Waybill Reconciliation Tracker

A multi-user receiving and reconciliation workspace for matching purchase orders, supplier waybills and physical goods received.

## MVP capabilities
- PostgreSQL persistence with organization-scoped records.
- Administrator, procurement and storekeeper roles.
- Supplier directory with per-supplier variance tolerance.
- Purchase orders and line items.
- Delivery capture against a selected PO, including waybill quantity, physical count, item condition, driver and storekeeper names.
- Server-side variance and shortage-value calculations.
- Exception flagging, supplier scorecard, audit trail and CSV export.

## Stack
Next.js 15, React 19, TypeScript, Prisma 6 and PostgreSQL.

## Local setup
1. Install Node.js 20+ and PostgreSQL.
2. Copy `.env.example` to `.env` and set `DATABASE_URL`, `SESSION_SECRET`, `ADMIN_EMAIL`, and a strong `ADMIN_PASSWORD` (12+ characters).
3. Install dependencies: `npm install`.
4. Generate Prisma client: `npx prisma generate`.
5. Create the schema: `npx prisma db push`.
6. Create the first administrator: `npm run db:seed`.
7. Start the app: `npm run dev`.

## Deployment
The Render web service runs `npx prisma db push && npm run db:seed && npm start`. Configure the PostgreSQL internal connection string as `DATABASE_URL` on the web service, plus the session and initial administrator environment variables. Keep credentials in Render environment settings, never in Git.

## Reconciliation rules
- Waybill vs PO = waybill quantity minus ordered quantity.
- Physical vs waybill = physical quantity minus waybill quantity.
- Shortage value = (ordered quantity minus physical quantity) multiplied by PO unit price.
- Exception = physical/waybill variance beyond supplier tolerance, non-intact condition, or expired goods.

The initial release is deterministic and does not use AI. Photo evidence and touch-captured driver/storekeeper signatures are supported and stored in PostgreSQL. UOM conversion management, claim status management and PDF claim packs are not yet complete.
